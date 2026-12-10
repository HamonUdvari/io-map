import { useEffect, useRef } from "preact/hooks";
import {
  effect,
  signal,
  type ReadonlySignal,
  type Signal,
} from "@preact/signals-core";
import clsx from "clsx";
import {
  year as globalYear,
  categories as globalCategories,
  query as globalQuery,
  mapBbox as globalMapBbox,
  selectedOrg as globalSelectedOrg,
  hoveredOrg as globalHoveredOrg,
  pinnedOrgs,
  zoomCommand,
  cameraCan,
} from "../lib/state.js";
import { filteredPoints, pointsIn } from "../lib/orgs.js";
import {
  highlight as globalHighlight,
  type Highlight,
} from "../lib/highlight.js";
import {
  preloadBasemaps,
  abortPreload,
  PRELOAD_PARAMS,
} from "../lib/basemap-preload.js";
import { tonedTileHref } from "../lib/tile-tone.js";
import { createGenevaMap, basemapForYear } from "../../docs/lib/geneva-map.js";
import { attachMarkers } from "../lib/markers.js";
import { BOUNDS_PARAMS, viewLimitsFor, startView } from "../lib/map-bounds.js";
import {
  DRAWER_PANEL_QUERY,
  DRAWER_REST_EVENT,
  sheetRestHeight,
} from "./Drawer";
import editions from "../../docs/data/siegfried-editions.json";
import layersData from "../../docs/data/swisstopo-layers.json";

// Less free map than this, in px, counts as covered by the interface.
const MIN_FREE = 40;
// ms: the detent transition of the sheet (duration-300 on .drawer in global.css)
const SHEET_MS = 300;
// Zoom levels: a camera that is nearer than this to a zoom limit is at the limit.
const AT_LIMIT = 0.001;
// px: two views that differ by less than this are the same view.
const SAME_VIEW = 0.5;

// The single d3 seam: mounts the imperative map factory once and never lets Preact
// touch anything below map.node. State flows in through the signals only —
// pass local ones (stories) or let them default to the site's global signals.
export default function MapCanvas({
  year = globalYear,
  categories = globalCategories,
  query = globalQuery,
  bbox = globalMapBbox,
  selected = globalSelectedOrg,
  hovered = globalHoveredOrg,
  highlight = globalHighlight,
  class: className,
}: {
  year?: Signal<number>;
  categories?: Signal<string[]>;
  query?: Signal<string>;
  /** written by the map: the current viewport as a lon/lat bbox */
  bbox?: Signal<number[] | null>;
  /** read AND written: dot click selects, background click clears */
  selected?: Signal<string | null>;
  /** table-row hover: the org's marker (or containing cluster) highlights */
  hovered?: Signal<string | null>;
  /** the highlight of the map: these organisations show in front of a veil
      (src/lib/highlight.js); null = no veil */
  highlight?: ReadonlySignal<Highlight | null>;
  class?: string;
}) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const hostEl = host.current!;
    // 1:1 rendering: the viewBox matches the host's pixel size, so raster
    // tiles are fetched for the true extent (no CSS upscaling blur) and the
    // marker/text sizes mean real screen px, like in the notebooks.
    const hostSize = () => {
      const r = hostEl.getBoundingClientRect();
      return {
        width: Math.round(r.width) || 928,
        height: Math.round(r.height) || 500,
      };
    };
    // The map area that the interface does not cover, as [x0, y0, x1, y1] in
    // canvas px. It is below the nav rows. On desktop it is right of the
    // drawer panel. On mobile it is above the sheet, and `sheet` says where
    // the sheet counts:
    // - "live": where it is now (camera targets, the count of visible points);
    // - "rest": at the detent it is at, from fixed sizes. This area changes
    //   when the sheet comes to rest at another detent. It does not change
    //   while the sheet moves, or when its header grows;
    // - "closed": at the closed detent. This is the largest area;
    // - "half": at the half detent. The page opens with the sheet there.
    // null when less than MIN_FREE px stay free.
    const freeRect = (
      sheet: "live" | "rest" | "closed" | "half" = "live",
    ): number[] | null => {
      const r = hostEl.getBoundingClientRect();
      let { left, top, right, bottom } = r;
      const nav = document.querySelector(".nav");
      if (nav) {
        top = Math.max(top, nav.getBoundingClientRect().bottom);
        // desktop: the chips can hang below the navigation box, when they
        // are under the timeline: the category chips, and under them the
        // chips that remove the name filter and the pins. The free area then
        // starts below the lowest of them (with the bottom padding of the
        // navigation, as below the box)
        const pad = parseFloat(getComputedStyle(nav).paddingBottom) || 0;
        for (const chips of nav.querySelectorAll(".nav-filters, .nav-dismiss"))
          top = Math.max(top, chips.getBoundingClientRect().bottom + pad);
      }
      const drawerEl = document.querySelector<HTMLElement>(".drawer");
      if (drawerEl) {
        const d = drawerEl.getBoundingClientRect();
        if (matchMedia(DRAWER_PANEL_QUERY).matches)
          left = Math.max(left, d.right);
        else if (sheet === "live") bottom = Math.min(bottom, d.top);
        else {
          // the sheet stands on the bottom edge of its layout box (its
          // translate moves it down from there)
          const box = drawerEl.offsetParent?.getBoundingClientRect();
          const layoutBottom =
            (box?.top ?? 0) + drawerEl.offsetTop + drawerEl.offsetHeight;
          const shown = sheetRestHeight(
            drawerEl,
            sheet === "rest" ? undefined : sheet,
          );
          bottom = Math.min(bottom, layoutBottom - shown);
        }
      }
      if (right - left < MIN_FREE || bottom - top < MIN_FREE) return null;
      return [left - r.left, top - r.top, right - r.left, bottom - r.top];
    };
    // +1 each time the free area can be another one: the camera came to
    // rest, or the sheet came to rest at another place (publishVisibleBbox
    // below). The veil of the highlight follows it: it shows only for a
    // marker in the free area (markers.js, drawFront).
    const freeAreaVersion = signal(0);
    // the tone bakes into each tile at load (tile-tone.js) — CSS/SVG filters
    // on SVG elements are no-ops in WebKit, see the notes in global.css
    const map = createGenevaMap({
      ...hostSize(),
      tileHref: tonedTileHref,
      baseZoom: BOUNDS_PARAMS.baseZoom,
      // a camera move stays between the zoom levels of its two ends: "Zoom
      // to results" at one level is a pan, and no move goes below the
      // zoom-out stop (the zoom curve of d3 zooms out in the middle)
      directFlights: true,
    });
    hostEl.append(map.node);
    map.node.style.height = "100%"; // factory wrapper div must fill .map so the svg's 100% resolves
    map.svg
      .attr("preserveAspectRatio", "xMidYMid slice") // inert at 1:1; covers sub-px rounding
      .style("height", "100%");
    // The view limits and the start view (map-bounds.js). The limits apply to
    // the visible part of the map. On mobile that is the part above the sheet
    // at rest: the limits do not follow the sheet while it moves.
    // - The zoom-out stop and the scroll area come from the largest visible
    //   part (the sheet closed). They thus do not change with the sheet.
    // - The scroll area must cover the part above the sheet at its detent.
    //   With the sheet half open, each point can thus come above the sheet.
    // - The zoom-out stop follows the year: when the organisations of the
    //   year do not all fit at the regular stop, the stop goes out until they
    //   fit (map-bounds.js). They must fit the part above the sheet at its
    //   half detent: the page opens with the sheet there. The scroll area
    //   does not change with the year.
    // The nav and the drawer mount after the map and change the visible part.
    // Until the first input, each change thus sets the start view again. The
    // start view centres on the points of the year, above the sheet. It is
    // the view of the year at the load: a change of the year does not move
    // the camera, so a later change of the layout must give the same view.
    let touched = false;
    const firstYear = year.peek();
    const firstPoints = pointsIn(firstYear);
    // What the last call applied: the canvas with the parts that the limits
    // come from, and the visible part at the detent of the sheet. They are
    // two keys, because followSheet applies only the second one: a change of
    // the first one that waits for applyLimits must not get lost.
    let applied = "";
    let appliedView = "";
    // called after each change of the limits or of the visible part: the
    // state of the zoom buttons follows it (cameraCanSoon below)
    let limitsApplied = () => {};
    // the regular stop (a whole level) of the visible part
    let wholeStop = Infinity;
    // The sizes that the limits come from: the largest visible part, and the
    // part that the organisations of a year must fit. On desktop the two are
    // the same part.
    let stopSize = [0, 0];
    let fitSize = [0, 0];
    const limitsIn = (y: number) =>
      viewLimitsFor(stopSize[0], stopSize[1], y, fitSize);
    const sizeOf = (rect: number[]) => [rect[2] - rect[0], rect[3] - rect[1]];
    const visibleParts = () => {
      const { width, height } = hostSize();
      const stopRect = freeRect("closed") ?? [0, 0, width, height];
      const fitRect = freeRect("half") ?? stopRect;
      const viewRect = freeRect("rest") ?? stopRect;
      const key = [width, height, ...stopRect, ...fitRect]
        .map(Math.round)
        .join();
      const viewKey = viewRect.map(Math.round).join();
      return { width, height, stopRect, fitRect, viewRect, key, viewKey };
    };
    const applyLimits = () => {
      const { width, height, stopRect, fitRect, viewRect, key, viewKey } =
        visibleParts();
      if (key === applied && viewKey === appliedView) return;
      applied = key;
      appliedView = viewKey;
      const [stopWidth, stopHeight] = sizeOf(stopRect);
      const sameStopPart =
        stopWidth === stopSize[0] && stopHeight === stopSize[1];
      stopSize = [stopWidth, stopHeight];
      fitSize = sizeOf(fitRect);
      const { minZoom, wholeZoom, extent } = limitsIn(year.peek());
      wholeStop = wholeZoom;
      const view = touched
        ? null
        : startView(limitsIn(firstYear).minZoom, firstPoints);
      // A new stop pushes the view in (resize), as a larger window must. The
      // largest visible part did not change (the sheet moved, or its half
      // detent has another height): the stop then does not push the view.
      if (sameStopPart && view == null) map.setMinZoom(minZoom);
      // below the regular stop, the map takes the tiles of the level above
      // the view and draws them smaller: the view at the stop of a year is
      // sharp
      map.resize(width, height, {
        minZoom,
        extent,
        sharpBelow: wholeZoom,
        viewRect,
        view,
      });
      limitsApplied();
    };
    applyLimits();
    // The year changed: the stop follows it, and the camera does not move. A
    // view that is farther out than the new stop stays (setMinZoom).
    const disposeStop = effect(() => {
      map.setMinZoom(limitsIn(year.value).minZoom);
    });
    // The sheet came to rest at another detent: the visible part changed, the
    // canvas did not. The map stays where it is. It moves only when the new
    // part shows past the scroll area (the sheet closes while the map is at
    // its south limit). It then follows the sheet, at the pace of the sheet.
    const followSheet = () => {
      const { viewRect, viewKey } = visibleParts();
      if (viewKey === appliedView) return;
      appliedView = viewKey;
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      map.setViewRect(viewRect, { duration: still ? 0 : SHEET_MS });
      limitsApplied();
    };
    const onPointer = () => {
      touched = true;
    };
    // The zoom ignores a pinch or Ctrl + wheel step that it cannot do (at the
    // stop). The browser would then zoom the whole page.
    const onWheel = (event: WheelEvent) => {
      touched = true;
      if (event.ctrlKey) event.preventDefault();
    };
    hostEl.addEventListener("pointerdown", onPointer, { capture: true });
    hostEl.addEventListener("wheel", onWheel, {
      capture: true,
      passive: false,
    });
    // Follow the host size (window, dvh changes, orientation), the nav and
    // the drawer. Before the first input, the limits apply at once, before
    // the paint, so the start view does not jump. After it, they wait for the
    // end of the gesture, so a live drag-resize does not refetch tiles on
    // each frame.
    let pending: ReturnType<typeof setTimeout>;
    const limitsSoon = () => {
      clearTimeout(pending);
      if (touched) pending = setTimeout(applyLimits, 150);
      else applyLimits();
    };
    const ro = new ResizeObserver(limitsSoon);
    ro.observe(hostEl);
    // The drawer also says when the height of its half detent changes: that
    // changes the visible part of the map, but no size that the observer sees.
    let watchedDrawer: Element | null = null;
    const watchDrawer = () => {
      const drawerEl = document.querySelector(".drawer");
      if (drawerEl) {
        ro.observe(drawerEl);
        drawerEl.addEventListener(DRAWER_REST_EVENT, limitsSoon);
        watchedDrawer = drawerEl;
      }
      return drawerEl != null;
    };
    const drawerWait = new MutationObserver(
      () => watchDrawer() && drawerWait.disconnect(),
    );
    const navEl = document.querySelector(".nav");
    if (navEl) {
      ro.observe(navEl);
      if (!watchDrawer())
        drawerWait.observe(navEl.parentElement!, {
          childList: true,
          subtree: true,
        });
    }
    // Edition stepper — the time-scrub pattern Leaflet.TimeDimension and the
    // Esri time slider use: swap only when the incoming step is READY, hold
    // the last complete edition meanwhile, and drop intermediate steps like
    // a video scrubber. A fast year scrub therefore steps through as many
    // editions as the pipeline can paint — never a white gap, never a level
    // per crossed edition. The timeout advances past editions that cannot
    // settle (offline, coverage gaps).
    const STEP_TIMEOUT = 1200;
    let shownKey: string | null = null;
    let pendingLayer: any = null;
    let stepping = false;
    let stepTimer: ReturnType<typeof setTimeout>;
    const step = (layer: any) => {
      stepping = true;
      shownKey = layer.timeKey;
      clearTimeout(stepTimer);
      stepTimer = setTimeout(advance, STEP_TIMEOUT);
      map.setLayer(layer); // may fire onLayerReady synchronously (warm level)
    };
    const advance = () => {
      stepping = false;
      const next = pendingLayer;
      pendingLayer = null;
      if (next != null && next.timeKey !== shownKey) step(next);
      else clearTimeout(stepTimer);
    };
    map.onLayerReady(advance);
    const dispose = effect(() => {
      const layer = basemapForYear(year.value, { editions, layersData });
      if (layer.timeKey === shownKey) {
        pendingLayer = null; // scrubbed back onto the shown edition
        return;
      }
      if (stepping) {
        pendingLayer = layer; // latest wins; intermediates drop
        return;
      }
      step(layer);
    });
    const disposeMarkers = attachMarkers(map, {
      year,
      categories,
      query,
      selected,
      hovered,
      pinned: pinnedOrgs,
      highlight,
      // the veil shows only for a marker that the interface does not cover
      visibleRect: () => freeRect(),
      visibleChanged: freeAreaVersion,
    });
    // The area for the camera commands ("Zoom to results", the centre on an
    // organisation) and for the list of the organisations in view: the free
    // area. On a phone, a sheet that is fully open covers the map, and no
    // area is free. The area is then the one above the sheet at its half
    // position. The limits of the map use the same rule: the open detent
    // counts as half (sheetRestHeight in Drawer.tsx). "Zoom to results" thus
    // brings rows back while the sheet is open (issue #106): the map moves
    // below the sheet, and the list follows. An organisation that a tap on
    // a row centres is in the same area, so it stays in the list.
    const shownRect = () => freeRect() ?? freeRect("rest");
    // The camera target of "Zoom to results" (the command "fit"): the
    // organisations that the filters let through. null when they let none
    // through. The command and the state of its button (cameraCan) share it.
    const fitTarget = () => {
      // peek(): a caller that is an effect must not run again for the filters
      const points = filteredPoints(
        year.peek(),
        categories.peek(),
        query.peek(),
        pinnedOrgs.peek(),
      );
      if (points.length === 0) return null;
      // camera targets are framed in the map area the UI leaves free, so a
      // fitted set never lands under the drawer
      const rect = shownRect() ?? undefined;
      const w = Math.min(...points.map((d: any) => d.long));
      const e = Math.max(...points.map((d: any) => d.long));
      const s = Math.min(...points.map((d: any) => d.lat));
      const n = Math.max(...points.map((d: any) => d.lat));
      // degenerate span (single point / one shared address): center instead
      // of a division-by-zero transform
      if (e - w < 5e-4 && n - s < 5e-4)
        return { center: [(w + e) / 2, (s + n) / 2], zoom: 17, rect };
      // a whole zoom level, so the fitted view is sharp
      return { bbox: [w, s, e, n], rect, wholeLevel: true };
    };
    // zoom commands from the state (zoomIn/zoomOut/zoomToFit: the zoom
    // buttons, the button of an empty list). Consumed on execution so a
    // remount cannot replay the last one; peek() keeps this effect from
    // re-running on data-signal changes.
    const disposeZoom = effect(() => {
      const cmd = zoomCommand.value;
      if (cmd == null) return;
      zoomCommand.value = null;
      touched = true;
      if (cmd.action === "in") {
        // Below the regular stop (at the stop of a year), the view is between
        // two whole levels. The button then goes one level in, to the nearest
        // whole level: the map shows its tiles at their own size again, and
        // the next steps stay at whole levels.
        const level = map.zoomLevel();
        const below = level < wholeStop - 1e-9;
        map.zoomBy(below ? 2 ** (Math.round(level + 1) - level) : 2);
      }
      if (cmd.action === "out") map.zoomBy(0.5);
      if (cmd.action === "center") {
        // the target is framed in the map area the UI leaves free, so a
        // centred organisation never lands under the drawer.
        // 2x the fit/show-all pace: centering is a small hop, not a journey
        map.flyTo(
          {
            center: cmd.center,
            zoom: map.zoomLevel(),
            rect: shownRect() ?? undefined,
          },
          { duration: 400 },
        );
      }
      if (cmd.action === "fit") {
        const target = fitTarget();
        if (target != null) map.flyTo(target, { duration: 800 });
      }
    });
    // What the camera commands can do now (cameraCan in state.js): a zoom
    // button is not active when its command cannot change the view.
    // - "in" and "out" compare the camera with the zoom limits that the map
    //   uses at this moment. They are thus right for each stop, also for one
    //   that is not a whole level or that changes. They follow each frame.
    // - "fit" compares the camera with the target of "Zoom to results". The
    //   target needs the results of the filters and the free area of the
    //   page (a read of the layout). So "fit" does not follow each frame: it
    //   is calculated one time for each turn of the page, and only while the
    //   camera is at rest. During a move the value stays.
    // The signal gets a new value only when one of the three changes.
    let mounted = true;
    let cameraMoving = false;
    const publishCameraCan = (fit = cameraCan.peek().fit) => {
      const now = cameraCan.peek();
      const level = map.zoomLevel();
      const next = {
        in: level < map.maxZoomLevel() - AT_LIMIT,
        out: level > map.minZoomLevel() + AT_LIMIT,
        fit,
      };
      if (next.in !== now.in || next.out !== now.out || next.fit !== now.fit)
        cameraCan.value = next;
    };
    // true when "Zoom to results" changes the view of this moment
    const fitMoves = () => {
      const target = fitTarget();
      if (target == null) return false;
      const to = map.viewFor(target);
      const at = map.transform();
      return (
        Math.abs(to.x - at.x) > SAME_VIEW ||
        Math.abs(to.y - at.y) > SAME_VIEW ||
        Math.abs(Math.log2(to.k / at.k)) > AT_LIMIT
      );
    };
    // The three values, after the work of this turn: a frame at rest, a
    // filter and a change of the limits in the same turn give one
    // calculation. It reads the map as the effects of the turn leave it.
    let canPending = false;
    const cameraCanSoon = () => {
      if (canPending) return;
      canPending = true;
      queueMicrotask(() => {
        canPending = false;
        if (!mounted) return;
        if (cameraMoving) publishCameraCan();
        else publishCameraCan(fitMoves());
      });
    };
    // a change of the limits or of the sheet can draw no frame
    limitsApplied = cameraCanSoon;
    // The filters decide the results, and thus the target of "Zoom to
    // results".
    const disposeCameraCan = effect(() => {
      void year.value;
      void categories.value;
      void query.value;
      void pinnedOrgs.value;
      cameraCanSoon();
    });
    // publish the viewport bbox (debounced past the camera motion) so the
    // org table can mirror what the map shows. The bbox is CLIPPED to the
    // map area the UI does not cover — nav rows above, the drawer panel
    // (desktop, left) or sheet (mobile, bottom) — so "visible" counts mean
    // actually visible, not hidden under the UI.
    let bboxPending: ReturnType<typeof setTimeout>;
    const publishVisibleBbox = () => {
      freeAreaVersion.value += 1;
      // the free area can be another one: so can the target of "Zoom to results"
      cameraCanSoon();
      const rect = shownRect();
      if (rect == null) return; // fully covered
      const [w, n] = map.invert([rect[0], rect[1]]);
      const [e, s] = map.invert([rect[2], rect[3]]);
      bbox.value = [w, s, e, n];
    };
    const queueBboxPublish = () => {
      clearTimeout(bboxPending);
      bboxPending = setTimeout(publishVisibleBbox, 150);
    };
    map.onRender(({ moving }: { moving: boolean }) => {
      cameraMoving = moving;
      queueBboxPublish();
      publishCameraCan();
      if (!moving) cameraCanSoon();
    });
    // detent changes move the occluder without any camera motion: watch the
    // drawer's data-state and republish once the 300ms detent transition is
    // over. A fixed delay, not transitionend — motion-reduce:transition-none
    // means the event never fires for reduced-motion users.
    let detentPending: ReturnType<typeof setTimeout>;
    const drawerObserver = new MutationObserver((records) => {
      if (!records.some((m) => (m.target as Element).matches(".drawer")))
        return;
      followSheet();
      clearTimeout(detentPending);
      detentPending = setTimeout(publishVisibleBbox, 400);
    });
    drawerObserver.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ["data-state"],
    });
    // idle warming: when the camera (bbox settles after motion) and the year
    // go quiet, trickle-fetch nearby tiles (basemap-preload.js). Activity
    // aborts a running queue immediately — the next idle re-queues from the
    // new viewport/year.
    let preloadPending: ReturnType<typeof setTimeout>;
    const disposePreload = effect(() => {
      void bbox.value; // idle signal — re-arms after every camera settle
      const y = year.value;
      abortPreload();
      clearTimeout(preloadPending);
      preloadPending = setTimeout(
        () => preloadBasemaps(map, y, { editions, layersData }),
        PRELOAD_PARAMS.idleDelay,
      );
    });
    return () => {
      ro.disconnect();
      drawerWait.disconnect();
      watchedDrawer?.removeEventListener(DRAWER_REST_EVENT, limitsSoon);
      hostEl.removeEventListener("pointerdown", onPointer, { capture: true });
      hostEl.removeEventListener("wheel", onWheel, { capture: true });
      drawerObserver.disconnect();
      clearTimeout(pending);
      clearTimeout(stepTimer);
      clearTimeout(detentPending);
      clearTimeout(bboxPending);
      clearTimeout(preloadPending);
      abortPreload();
      dispose();
      disposeStop();
      disposeZoom();
      mounted = false;
      disposeCameraCan();
      // no map: the commands do nothing
      cameraCan.value = { in: false, out: false, fit: false };
      disposePreload();
      disposeMarkers();
      map.node.remove();
    };
  }, [year, categories, query, bbox, selected, hovered, highlight]);

  return (
    <>
      <div id="map" class={clsx("map", className)} ref={host}></div>
      {/* #map-tone: the original SVG-filter tone — black & white, then a
          linear remap inverting the tones: ink (0) → light gray, paper (1) →
          the dark background; sRGB so the numbers read like CSS lightness
          values. Tune: intercept = ink lightness, intercept + slope = paper
          lightness (0.62 − 0.35 = 0.27 ≈ hsl(30deg 0% 27%)).
          RETIRED: the tone now bakes into each tile at load
          (src/lib/tile-tone.js) — WebKit neither applies CSS filters to SVG
          elements nor runs SVG filter graphs on the GPU. Kept for reference:
      <svg width="0" height="0" aria-hidden="true">
        <filter id="map-tone" color-interpolation-filters="sRGB">
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncR type="linear" slope="-0.35" intercept="0.62" />
            <feFuncG type="linear" slope="-0.35" intercept="0.62" />
            <feFuncB type="linear" slope="-0.35" intercept="0.62" />
          </feComponentTransfer>
        </filter>
      </svg> */}
    </>
  );
}
