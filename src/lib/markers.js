// Organisation markers on the map: supercluster count circles zoomed out,
// individually spread dots zoomed in — the v3-overlapping-points notebook's
// zoom policy, wired to the site's year + category signals.
//
// The behaviour and geometry values are in SETTINGS.markers (the ones that
// the team can change) and in MARKER_PARAMS below (the fixed ones). Colors,
// strokes, and hover states live in global.css (.marker, .marker-count) on
// the io- design tokens — between the two, every styling knob has one home.
//
// The overlay also draws the highlight of the map (src/lib/highlight.js): a
// veil over the basemap and the markers, and the markers of the highlight
// again in front of it (drawFront below).
import Supercluster from "supercluster";
import { h, render } from "preact";
import { effect } from "./state.js";
import { SETTINGS, settingsVersion } from "./settings.js";
import { pushApart, worldPx } from "./marker-layout.js";
import { filteredPoints, categoryKey, nameOf, CATEGORY_ORDER } from "./orgs.js";
import MarkerTip from "../components/MarkerTip";
import {
  groupByCoordinate,
  stackOffsets,
  toFeatures,
} from "../../docs/lib/io-data.js";

// The values that the team can change: SETTINGS.markers. Their saved values
// are in src/data/map-settings.json, and src/lib/settings-schema.js says what
// each one is. The tuning panel (?tune) changes them live, and the address of
// the page can set them (?clusterRadius=60&clusterByCategory=1).
//   clusterRadius: supercluster radius (512-unit tiles ≈ half that in px)
//   clusterMinRadius, clusterMaxRadius, clusterFullCount: the size of a
//     cluster circle (clusterRadiusFor below). The largest circle must fit
//     clusterRadius, or circles overlap: the index puts clusters about
//     clusterRadius / 2 px apart. About clusterRadius / 4 works.
//   clusterMinPoints: organisations needed to form a cluster
//   spreadAtZoom: below it clusters; at and above it each organisation is a dot
//   clusterByCategory: one cluster set for each category instead of one for
//     all. No cluster is ever mixed (grey).
//   collide: push apart the markers that overlap (marker-layout.js)
//   collideGap: px between two circles after the push
//   dotRadius: px radius of a single dot (selection scales via CSS)
//   jitterRadius: px spread cloud for organisations sharing one address; with
//     collide it is only where the dots start
//   tipMaxRows: hover-tip member rows before "+ N more"
//   regroupFade: ms of the cross-fade when the groups change at the end of a
//     camera move (regroupFade below); 0 = no fade
const tuned = SETTINGS.markers;

// The fixed values of the marker behaviour. The address of the page cannot
// set them: a wrong value here (clusterMaxZoom) can stop the map.
export const MARKER_PARAMS = {
  clusterMaxZoom: 19, // supercluster stops merging above this zoom
  selectDelay: 250, // ms: let the dot's scale-up play before the infobox opens
  // The radius of a cluster circle. It grows with the root of the count: from
  // clusterMinRadius for 2 organisations to clusterMaxRadius for
  // clusterFullCount organisations or more. It is always larger than a dot.
  clusterRadiusFor: (count) => {
    const { clusterMinRadius, clusterMaxRadius, clusterFullCount } = tuned;
    const grown =
      (Math.sqrt(count) - Math.SQRT2) /
      (Math.sqrt(Math.max(3, clusterFullCount)) - Math.SQRT2);
    return Math.max(
      tuned.dotRadius + 1,
      clusterMinRadius +
        (clusterMaxRadius - clusterMinRadius) * Math.min(1, Math.max(0, grown)),
    );
  },
  bboxPad: 0.2, // cluster query overscan, so markers slide in instead of popping
  // touch taps on bare map activate the nearest marker whose EDGE is within
  // this many px — a 10px dot alone is far below the 44px target that Apple
  // HIG / WCAG 2.5.5 recommend (WCAG 2.5.8 AA minimum: 24px); mouse stays
  // precise
  touchRadius: 22,
  clusterFlyMs: 750, // cluster-tap fly-in (half the factory's 1500 — 2x speed)
  longPressMs: 450, // touch: hold this long on a marker to peek at its tip
};

const markerClass = (key) => `marker marker-${key ?? "neutral"}`;

// Marker activation is detected manually on pointerup (pressed element +
// minimal travel, mirroring the zoom's clickDistance): Chrome does NOT
// synthesize a click on an element that the hover raise re-appended, so a
// click handler would never fire on first hover. Touch gets a looser travel
// tolerance — finger jitter exceeds a mouse's.
const TAP_DIST = 4;
const TOUCH_TAP_DIST = 10;
const tapDist = (event) =>
  event.pointerType === "touch" ? TOUCH_TAP_DIST : TAP_DIST;
// module-scoped: only one pointer can be mid-tap at a time (a second
// concurrent pointer voids the slot — a pinch is not a tap). Shared across
// map instances; the element + pointerId checks prevent cross-talk.
let tapStart = null;
const tapDown = (event) => {
  if (event.button !== 0) return; // primary only (touch reports 0)
  tapStart =
    tapStart == null
      ? {
          el: event.currentTarget,
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
        }
      : null;
};
const cancelTap = () => (tapStart = null);
const isTap = (event) => {
  const t = tapStart;
  tapStart = null;
  return (
    t != null &&
    t.id === event.pointerId &&
    t.el === event.currentTarget &&
    Math.hypot(event.clientX - t.x, event.clientY - t.y) <= tapDist(event)
  );
};

// Dot-tap choreography: mark the circle selected NOW (the CSS scale
// transition plays) and land the selection in the state a beat later, so
// the pop is visible before the infobox takes over.
const selectWithPop = (el, name, selected) => {
  // singleton taps land on the g.cluster group — the styled .marker is
  // its circle; spread taps land on the circle itself
  const circle = el.tagName === "g" ? el.querySelector("circle") : el;
  circle.classList.add("marker-selected");
  setTimeout(() => {
    selected.value = name;
  }, MARKER_PARAMS.selectDelay);
};

// One activation path for every tap flavor (direct or touch-assisted): the
// element's d3 datum tells cluster (fly) from singleton/spread dot (select).
const activate = (el, { map, index, selected, tip }) => {
  const datum = el.__data__;
  tip.hide();
  if (datum?.properties != null) {
    if (!datum.properties.cluster) {
      selectWithPop(el, datum.properties.uniqueName, selected);
      return;
    }
    map.flyTo(
      {
        center: datum.geometry.coordinates,
        zoom: Math.min(
          index.getClusterExpansionZoom(datum.properties.cluster_id),
          tuned.spreadAtZoom,
        ),
      },
      { duration: MARKER_PARAMS.clusterFlyMs },
    );
  } else if (datum?.d != null) {
    selectWithPop(el, datum.d.uniqueName, selected);
  }
};

// Nearest marker whose visual edge is within `radius` px of the tap point.
const nearestMarker = (svgNode, event, radius) => {
  let best = null;
  let bestDist = radius;
  for (const el of svgNode.querySelectorAll("g.cluster, circle.org")) {
    // not a copy of an old marker that fades out (regroupFade)
    if (el.closest(".layer-leaving") != null) continue;
    const r = el.getBoundingClientRect();
    const dist =
      Math.hypot(
        event.clientX - (r.x + r.width / 2),
        event.clientY - (r.y + r.height / 2),
      ) -
      Math.max(r.width, r.height) / 2;
    if (dist < bestDist) {
      bestDist = dist;
      best = el;
    }
  }
  return best;
};

// single-category clusters keep the category color; mixed ones go neutral
const clusterClass = (p) => {
  const present = CATEGORY_ORDER.filter((k) => p[k] > 0);
  return markerClass(present.length === 1 ? present[0] : "cluster");
};

// The hover tip: an HTML card over the map — d3 toggles and positions it,
// Preact renders MarkerTip (the standard Table rows) into it. Hover-only:
// touch pointers skip it (tap opens the infobox instead).
function createTip(map) {
  const el = document.createElement("div");
  el.className = "map-tip";
  el.hidden = true;
  map.node.appendChild(el);

  // clamp-and-flip positioning from client coordinates, ported from the
  // geneva-map factory's notebook tooltip
  const place = (event) => {
    const r = map.node.getBoundingClientRect();
    let x = event.clientX - r.left + 12;
    let y = event.clientY - r.top + 12;
    if (x + el.offsetWidth > r.width)
      x = Math.max(0, event.clientX - r.left - 12 - el.offsetWidth);
    if (y + el.offsetHeight > r.height)
      y = Math.max(0, event.clientY - r.top - 12 - el.offsetHeight);
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
  };

  return {
    show(event, props, force = false) {
      if (!force && event.pointerType === "touch") return;
      render(h(MarkerTip, props), el);
      el.hidden = false;
      place(event);
    },
    move(event) {
      if (!el.hidden) place(event);
    },
    hide() {
      el.hidden = true;
    },
    dispose() {
      render(null, el);
      el.remove();
    },
  };
}

// svg has no z-index: re-appending makes the element paint last (on top).
// Guarded — the re-insert resets the browser's hover chain (pointerleave
// would never fire); once the element IS last, later pointerovers no-op and
// the chain stabilizes.
const raise = (event) => {
  const el = event.currentTarget;
  if (el.parentNode.lastElementChild !== el) el.parentNode.appendChild(el);
};

const tipRow = (d) => ({
  id: d.uniqueName,
  name: nameOf(d),
  category: categoryKey(d),
});

// tip content for any marker element, from its d3 datum (cluster feature or
// spread entry) — shared by mouse hover and the touch long-press peek
const tipPropsFor = (el, index) => {
  const datum = el.__data__;
  if (datum?.properties != null) {
    const p = datum.properties;
    const members = p.cluster
      ? index.getLeaves(p.cluster_id, Infinity).map((l) => l.properties)
      : [p];
    return tipProps(members, p.cluster ? null : tipAddress(p));
  }
  if (datum?.d != null) {
    const members = [datum.d, ...datum.members.filter((m) => m !== datum.d)];
    return tipProps(members, tipAddress(datum.d));
  }
  return null;
};

// Touch long-press: hold on (or just off) a marker to peek at its tip —
// hover's stand-in. Firing consumes the gesture (the release must not
// select) and the release hides the tip. One press at a time, pointerId-
// checked so an unrelated pointer's events cannot clear or consume it.
let longPress = null; // { id, timer, x, y, fired }
const clearLongPress = () => {
  if (longPress != null) clearTimeout(longPress.timer);
  longPress = null;
};
const armLongPress = (event, ctx, el = event.currentTarget) => {
  clearLongPress(); // also flushes stale state before the type check
  if (event.pointerType !== "touch") return;
  const { clientX, clientY } = event;
  const state = {
    id: event.pointerId,
    x: clientX,
    y: clientY,
    fired: false,
    timer: 0,
  };
  state.timer = setTimeout(() => {
    // the marker join may have removed the element mid-hold (year scrub on
    // a second pointer) — a tip for it could never be dismissed by hover
    if (!el.isConnected) {
      clearLongPress();
      return;
    }
    state.fired = true;
    const props = tipPropsFor(el, ctx.index);
    if (props != null)
      ctx.tip.show({ pointerType: "touch", clientX, clientY }, props, true);
  }, MARKER_PARAMS.longPressMs);
  longPress = state;
};
// shared release handling: true when this pointer's long-press consumed the
// gesture (peek shown — hide it, spend the tap slot, activate nothing)
const consumeLongPress = (event, tip) => {
  if (longPress == null || longPress.id !== event.pointerId) return false;
  const { fired } = longPress;
  clearLongPress();
  if (!fired) return false;
  tip.hide();
  if (tapStart?.id === event.pointerId) cancelTap();
  return true;
};
const tipAddress = (d) => d.addressInfoboxDisplay || d.addressOSM || null;

// hovered/leading org first, member cap, overflow count. A lone org is just
// a one-row table — the address line only earns its place when it is the
// SHARED address of several members.
function tipProps(members, address) {
  const items = members.slice(0, tuned.tipMaxRows).map(tipRow);
  return {
    items,
    address: members.length > 1 ? address : null,
    more: Math.max(0, members.length - items.length),
  };
}

// tuned.clusterByCategory: one supercluster index for each category behind
// the three calls the overlay uses, so no cluster mixes categories. Cluster ids are made unique across the indexes by folding the
// index number into them.
function perCategoryIndex(points, options) {
  const groups = new Map();
  for (const d of points) {
    const k = categoryKey(d);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(d);
  }
  const parts = [...groups.values()].map((members) =>
    new Supercluster(options).load(toFeatures(members)),
  );
  const n = parts.length;
  return {
    getClusters: (bbox, zoom) =>
      parts.flatMap((part, i) =>
        part.getClusters(bbox, zoom).map((c) =>
          c.properties.cluster
            ? {
                ...c,
                properties: {
                  ...c.properties,
                  cluster_id: c.properties.cluster_id * n + i,
                },
              }
            : c,
        ),
      ),
    getLeaves: (id, ...rest) =>
      parts[id % n].getLeaves(Math.floor(id / n), ...rest),
    getClusterExpansionZoom: (id) =>
      parts[id % n].getClusterExpansionZoom(Math.floor(id / n)),
  };
}

// Subscribes the marker overlay to the signals; returns the dispose function.
// Rebuilds the cluster index when year/categories change — the overlay then
// redraws from it on every camera move.
// `highlight`: the highlight that the map shows ({ source, ids } or null,
// src/lib/highlight.js). `visibleRect`: a function that gives the part of the
// canvas that the interface does not cover, as [x0, y0, x1, y1] in px, or
// null when it covers all; without the function the whole canvas counts.
// `visibleChanged`: a signal that changes when that part can be another one
// with no move of the camera (a sheet over the map came to rest).
export function attachMarkers(
  map,
  {
    year,
    categories,
    query,
    selected,
    hovered,
    pinned,
    highlight,
    visibleRect,
    visibleChanged,
  },
) {
  let currentCtx = null; // the live effect's draw context, for the assist path
  let assistedAt = 0; // an assisted tap's synthesized click must not clear

  // clicking the map anywhere but a marker dismisses the selection (marker
  // taps run on pointerup and usually produce no synthesized click at all —
  // see the raise note above — so clicks landing on markers are ignored;
  // cluster taps fly WITHOUT clearing: the containing-cluster ring keeps a
  // retained selection coherent at clustered zooms)
  map.svg.on("click.select", (event) => {
    if (performance.now() - assistedAt < 500) {
      assistedAt = 0; // one-shot: only the assisted tap's own click
      return;
    }
    if (event.target.closest("g.cluster, circle.org")) return;
    selected.value = null;
  });

  // touch tap assist: a touch tap on bare map activates the nearest marker
  // within MARKER_PARAMS.touchRadius (see the param note on HIG/WCAG sizes).
  // One slot, pointerId-checked: a second concurrent touch voids it (pinch).
  let assistStart = null;
  map.svg.on("pointerdown.assist", (event) => {
    if (event.pointerType !== "touch") return;
    assistStart =
      assistStart == null
        ? { id: event.pointerId, x: event.clientX, y: event.clientY }
        : null;
    // near-miss long-press: holding just OFF a dot (inside the assist
    // radius) peeks the same tip a hold ON it would — direct hits already
    // armed in the marker's own pointerdown before this bubbled here
    if (currentCtx != null && !event.target.closest("g.cluster, circle.org")) {
      const el = nearestMarker(
        map.svg.node(),
        event,
        MARKER_PARAMS.touchRadius,
      );
      if (el != null) armLongPress(event, currentCtx, el);
    }
  });
  // finger travel past the tap tolerance cancels a pending press — one
  // svg-level check covers marker and near-miss presses alike (bubbling)
  map.svg.on("pointermove.assist", (event) => {
    if (
      longPress != null &&
      longPress.id === event.pointerId &&
      !longPress.fired &&
      Math.hypot(event.clientX - longPress.x, event.clientY - longPress.y) >
        TOUCH_TAP_DIST
    )
      clearLongPress();
  });
  map.svg.on("pointercancel.assist", () => {
    assistStart = null;
    cancelTap();
    clearLongPress();
    tip.hide(); // a fired peek would otherwise strand on screen
  });
  map.svg.on("pointerup.assist", (event) => {
    // a fired peek consumes the release even when the pressed marker left
    // the DOM mid-hold (the release then lands on bare svg and would
    // otherwise fall through to the assist activation below)
    if (consumeLongPress(event, tip)) {
      assistStart = null;
      return;
    }
    const start = assistStart;
    assistStart = null;
    if (event.pointerType !== "touch" || start == null) return;
    if (start.id !== event.pointerId) return;
    if (
      Math.hypot(event.clientX - start.x, event.clientY - start.y) >
      TOUCH_TAP_DIST
    )
      return;
    if (event.target.closest("g.cluster, circle.org")) return; // direct hit
    if (currentCtx == null) return;
    const el = nearestMarker(map.svg.node(), event, MARKER_PARAMS.touchRadius);
    if (el == null) return;
    assistedAt = performance.now();
    activate(el, currentCtx);
  });

  const tip = createTip(map);
  // safety net for the raise-on-hover chain resets: any hover that lands on
  // bare map (not a marker) dismisses the tip
  map.svg.on("pointerover.tip", (event) => {
    if (!event.target.closest("g.cluster, circle.org")) tip.hide();
  });
  // The cluster index, the dots and the layout depend on the points and on
  // the settings, not on the selection. They are kept while those stay the
  // same: a selection runs the effect again, and must not build them again.
  let data = null;
  const dispose = effect(() => {
    const sel = selected.value;
    tip.hide(); // the hovered marker may not survive the data change
    const pins = pinned?.value ?? [];
    const key = JSON.stringify([
      year.value,
      categories.value,
      query.value,
      pins,
      settingsVersion.value, // the tuning panel (?tune) changed a value
    ]);
    if (data?.key !== key)
      data = {
        key,
        ...markerData(
          filteredPoints(year.value, categories.value, query.value, pins),
          pins,
        ),
      };

    // one context object per effect run: draw() runs per camera frame and
    // caches the selected org's containing cluster per integer zoom in it
    const ctx = {
      ...data,
      map,
      sel,
      selected,
      hovered,
      highlight,
      visibleRect,
      tip,
      selClusterByZ: new Map(),
      hintCache: { name: null, byZ: new Map() },
      frontCache: { key: null, byZ: new Map() },
    };
    currentCtx = ctx;
    map.setOverlay((g, helpers) => draw(g, helpers, ctx));
  });
  // A change of the row under the pointer, of the highlight or of the part
  // of the map that shows draws only the front layer and the veil again, at
  // once (the camera is usually still). The markers below stay as they are:
  // a hover must not touch them all. drawFront() itself only peek()s the
  // signals.
  const disposeFront = effect(() => {
    void hovered?.value;
    void highlight?.value;
    void visibleChanged?.value;
    if (currentCtx == null) return;
    // the same groups as the markers below: during a camera move of the
    // code they are the groups of its start (groupZoom)
    const camera = {
      zoomLevel: map.zoomLevel(),
      bbox: map.bbox(),
      project: map.project,
      flight: map.flight(),
    };
    drawFront(map.overlay, viewOf(camera, currentCtx), currentCtx);
  });
  // ?tune in the address: the tuning panel. The page loads it (and its
  // library) only then.
  let panel = null;
  let disposed = false;
  if (new URLSearchParams(location.search).has("tune"))
    import("./tuning-panel.js").then(({ openTuningPanel }) => {
      // the file can arrive after the map is gone
      if (!disposed) panel = openTuningPanel();
    });

  return () => {
    disposed = true;
    dispose();
    disposeFront();
    panel?.destroy();
    clearLongPress();
    tip.dispose();
    map.setOverlay(() => {});
    map.svg.on("click.select", null);
    map.svg.on("pointerover.tip", null);
    map.svg.on("pointerdown.assist", null);
    map.svg.on("pointermove.assist", null);
    map.svg.on("pointerup.assist", null);
    map.svg.on("pointercancel.assist", null);
  };
}

// What the overlay draws for one set of points: the cluster index, the dots
// of the spread mode, the dots of the pinned organisations, and the layout
// of each zoom level (levelLayout fills it).
//
// A pinned organisation never goes into a cluster: in the first view almost
// all organisations are in clusters, and a pin would be lost there. It is
// left out of the cluster index and is its own dot at every zoom level.
function markerData(points, pins = []) {
  // same-address stacks spread apart with deterministic jitter (spread
  // mode); members ride along for the hover tip's shared-address list
  const spread = [];
  for (const members of groupByCoordinate(points).values()) {
    const offsets = stackOffsets(members.length, tuned.jitterRadius);
    members.forEach((d, i) => spread.push({ d, members, off: offsets[i] }));
  }
  const pinSet = new Set(pins);
  // below spreadAtZoom: the pinned organisations alone, each at its true
  // place (the layout moves the clusters away from it)
  const pinnedDots = points
    .filter((d) => pinSet.has(d.uniqueName))
    .map((d) => ({ d, members: [d], off: [0, 0] }));
  const clusterPoints =
    pinSet.size > 0 ? points.filter((d) => !pinSet.has(d.uniqueName)) : points;

  // per-category counts ride up into the clusters for the color rule
  const options = {
    radius: tuned.clusterRadius,
    maxZoom: MARKER_PARAMS.clusterMaxZoom,
    minPoints: tuned.clusterMinPoints,
    map: (p) => {
      const k = categoryKey(p);
      return Object.fromEntries(
        CATEGORY_ORDER.map((c) => [c, k === c ? 1 : 0]),
      );
    },
    reduce: (acc, p) => {
      for (const c of CATEGORY_ORDER) acc[c] += p[c];
    },
  };
  const index = tuned.clusterByCategory
    ? perCategoryIndex(clusterPoints, options)
    : new Supercluster(options).load(toFeatures(clusterPoints));

  return { index, spread, pinnedDots, pinSet, layoutByZ: new Map() };
}

// The cluster (if any) holding `name` at this integer zoom — it inherits
// the org's marker treatment while the org itself is invisible inside.
function containingClusterId(index, name, z) {
  for (const c of index.getClusters([-180, -85, 180, 85], z)) {
    if (!c.properties.cluster) continue; // singletons mark themselves
    if (
      index
        .getLeaves(c.properties.cluster_id, Infinity)
        .some((l) => l.properties.uniqueName === name)
    )
      return c.properties.cluster_id;
  }
  return null;
}

function selClusterId(ctx, z) {
  const { index, sel, selClusterByZ } = ctx;
  if (!selClusterByZ.has(z))
    selClusterByZ.set(z, containingClusterId(index, sel, z));
  return selClusterByZ.get(z);
}

// same lookup for the table-hover echo; cached per name until it changes
function hintClusterId(ctx, name, z) {
  if (ctx.hintCache.name !== name) ctx.hintCache = { name, byZ: new Map() };
  if (!ctx.hintCache.byZ.has(z))
    ctx.hintCache.byZ.set(z, containingClusterId(ctx.index, name, z));
  return ctx.hintCache.byZ.get(z);
}

// the key of a marker in the layout: a cluster, or one organisation
const clusterKey = (id) => `c${id}`;
const orgKey = (name) => `s${name}`;
const markerKey = (c) =>
  c.properties.cluster
    ? clusterKey(c.properties.cluster_id)
    : orgKey(c.properties.uniqueName);

// A pinned dot keeps its true place in the layout: with this weight, the
// markers around it move, and it does not.
const PINNED_WEIGHT = 1e6;

// The markers of one whole zoom level for the layout (marker-layout.js):
// below spreadAtZoom the clusters and the organisations outside a cluster, at
// their true place, and the dots of the pinned organisations...
const clusterBodies = (ctx, z) => [
  ...ctx.pinnedDots.map(({ d }) => {
    const [x, y] = worldPx([d.long, d.lat], z);
    return {
      id: orgKey(d.uniqueName),
      x,
      y,
      r: tuned.dotRadius,
      weight: PINNED_WEIGHT,
      kind: categoryKey(d) ?? "neutral",
    };
  }),
  ...ctx.index.getClusters([-180, -85, 180, 85], z).map((c) => {
    const [x, y] = worldPx(c.geometry.coordinates, z);
    const p = c.properties;
    const kinds = p.cluster ? CATEGORY_ORDER.filter((k) => p[k] > 0) : [];
    return {
      id: markerKey(c),
      x,
      y,
      r: p.cluster
        ? MARKER_PARAMS.clusterRadiusFor(p.point_count)
        : tuned.dotRadius,
      weight: p.cluster ? p.point_count : 1,
      kind: p.cluster
        ? kinds.length === 1
          ? kinds[0]
          : "cluster"
        : (categoryKey(p) ?? "neutral"),
    };
  }),
];
// ...and from spreadAtZoom each organisation as a dot. The dots of one
// address start in their jitter cloud, so the push has a direction for them.
const dotBodies = (ctx, z) =>
  ctx.spread.map(({ d, off }) => {
    const [x, y] = worldPx([d.long, d.lat], z);
    return {
      id: orgKey(d.uniqueName),
      x,
      y,
      dx: off[0],
      dy: off[1],
      r: tuned.dotRadius,
      weight: 1,
      kind: categoryKey(d) ?? "neutral",
    };
  });

// The layout of one whole zoom level: the offset of each marker from its true
// place, so that no two circles overlap (tuned.collide, marker-layout.js),
// and `reach`, the largest of these offsets in px. It is computed for ALL
// markers of the level, not for the view, so a pan does not move a marker
// against the map. Between two whole levels the offsets of the lower level
// stay, in px. Cached for each level with the marker data.
const NO_LAYOUT = { offsets: new Map(), reach: 0 };
function levelLayout(ctx, z) {
  if (!tuned.collide) return NO_LAYOUT;
  if (!ctx.layoutByZ.has(z)) {
    const bodies =
      z < tuned.spreadAtZoom ? clusterBodies(ctx, z) : dotBodies(ctx, z);
    const offsets = pushApart(bodies, { gap: tuned.collideGap });
    let reach = 0;
    for (const [dx, dy] of offsets.values())
      reach = Math.max(reach, Math.hypot(dx, dy));
    ctx.layoutByZ.set(z, { offsets, reach });
  }
  return ctx.layoutByZ.get(z);
}

// The overlay has layers, because svg paints in the order of the document.
// The clusters, then the dots: a dot is always above a cluster, and a new
// cluster circle would else cover a pinned dot that was there before it.
// Then the veil of the highlight, and the markers in front of it
// (drawFront). A layer is made one time, at its first use, so the order of
// the first uses is the order of the layers.
const layer = (g, name) =>
  g
    .selectAll(`g.layer-${name}`)
    .data([null])
    .join((enter) => enter.append("g").attr("class", `layer-${name}`));

// The zoom level that the groups follow. The groups belong to whole levels:
// level 12 has other clusters than level 11.
//
// During a camera move of the code (camera.flight: "Zoom to results", a zoom
// button, a click on a cluster, the centre on an organisation) the groups
// stay as they are at the start of the move. The markers only move. The
// groups are made again one time, when the camera is at rest (the map draws
// one last time with no flight). Without this rule the groups change at each
// whole level that a move crosses, in the middle of the movement.
//
// The user moves the camera with the wheel or with the fingers: there is no
// flight, and the groups follow the zoom at once.
//
// LEVEL_EPS: a camera at a whole level can be a hair below it after the
// arithmetic of a move (11.999999999). That is still the level 12.
const LEVEL_EPS = 1e-9;
const groupZoom = (camera) =>
  (camera.flight != null ? camera.flight.from : camera.zoomLevel) + LEVEL_EPS;

// What a draw needs from the camera: the zoom level and its layout, the
// clusters in the view, the dots of the level, and the place of each marker
// on the canvas.
function viewOf(camera, ctx) {
  const { bbox, project } = camera;
  const zoom = groupZoom(camera);
  const clustered = zoom < tuned.spreadAtZoom;
  const z = Math.max(0, Math.floor(zoom));
  const { offsets, reach } = levelLayout(ctx, z);
  // The clusters to draw: the ones in the view, with a margin. A marker is
  // drawn at its true place plus its offset, so the margin also holds the
  // largest offset of the level: else a marker near an edge shows and goes
  // inside the view.
  const [w, s, e, n] = bbox;
  const [x0, y0] = project([w, n]);
  const [x1, y1] = project([e, s]);
  const padX = MARKER_PARAMS.bboxPad + reach / Math.max(1, x1 - x0);
  const padY = MARKER_PARAMS.bboxPad + reach / Math.max(1, y1 - y0);
  const clusters = clustered
    ? ctx.index.getClusters(
        [
          w - (e - w) * padX,
          s - (n - s) * padY,
          e + (e - w) * padX,
          n + (n - s) * padY,
        ],
        z,
      )
    : [];
  return {
    clustered,
    z,
    clusters,
    // the dots: all organisations from spreadAtZoom, and below it only the
    // pinned ones
    dots: clustered ? ctx.pinnedDots : ctx.spread,
    clusterAt: (c) => {
      const [x, y] = project(c.geometry.coordinates);
      const [dx, dy] = offsets.get(markerKey(c)) ?? [0, 0];
      return [x + dx, y + dy];
    },
    // a dot without a layout (collide off) keeps its jitter offset
    dotAt: (o) => {
      const [x, y] = project([o.d.long, o.d.lat]);
      const [dx, dy] = offsets.get(orgKey(o.d.uniqueName)) ?? o.off;
      return [x + dx, y + dy];
    },
  };
}

// The pointer events of a marker: the hover card, the tap and the long
// press. The markers of the front layer get the same ones.
const withEvents = (markers, ctx) =>
  markers
    .on("pointerover", (event) => {
      raise(event); // svg paints in document order — hovered marker on top
      ctx.tip.show(event, tipPropsFor(event.currentTarget, ctx.index));
    })
    .on("pointermove", (event) => ctx.tip.move(event))
    .on("pointerleave", () => ctx.tip.hide())
    .on("pointerdown", (event) => {
      tapDown(event);
      armLongPress(event, ctx);
    })
    .on("pointerup", (event) => {
      if (consumeLongPress(event, ctx.tip)) return;
      if (!isTap(event)) return;
      activate(event.currentTarget, ctx);
    });

// The cluster circles in one layer (the index gives an organisation outside
// a cluster as a feature too: it is a circle here as well). `mark` gives the
// state class of a marker: "marker-selected", "marker-hint" or "".
function joinClusters(parent, data, view, ctx, mark) {
  const groups = parent
    .selectAll("g.cluster")
    .data(data, markerKey)
    .join((enter) => {
      const gc = enter.append("g").attr("class", "cluster");
      gc.append("circle");
      gc.append("text")
        .attr("class", "marker-count")
        .attr("text-anchor", "middle")
        .attr("dy", "0.35em");
      return gc;
    })
    .call((groups) => {
      groups
        .select("circle")
        .attr(
          "class",
          (c) =>
            `${
              c.properties.cluster
                ? clusterClass(c.properties)
                : markerClass(categoryKey(c.properties))
            } cursor-pointer ${mark(c)}`,
        )
        .attr("r", (c) =>
          c.properties.cluster
            ? MARKER_PARAMS.clusterRadiusFor(c.properties.point_count)
            : tuned.dotRadius,
        );
      groups
        .select("text")
        .text((c) => (c.properties.cluster ? c.properties.point_count : ""));
    })
    .attr("transform", (c) => `translate(${view.clusterAt(c)})`);
  return withEvents(groups, ctx);
}

// The dots of single organisations in one layer. `mark`: as joinClusters.
function joinDots(parent, data, view, ctx, mark) {
  const dots = parent
    .selectAll("circle.org")
    .data(data, (o) => o.d.uniqueName)
    .join("circle")
    .attr(
      "class",
      (o) =>
        `org ${markerClass(categoryKey(o.d))} cursor-pointer ${
          ctx.pinSet.has(o.d.uniqueName) ? "marker-pinned" : ""
        } ${mark(o)}`,
    )
    .attr("r", tuned.dotRadius)
    .attr("cx", (o) => view.dotAt(o)[0])
    .attr("cy", (o) => view.dotAt(o)[1]);
  return withEvents(dots, ctx);
}

// is this marker the selected organisation, or the cluster that holds it?
const selectedTest = (ctx, view) => {
  const ringed =
    ctx.sel != null && view.clustered ? selClusterId(ctx, view.z) : null;
  return {
    cluster: (c) =>
      c.properties.cluster
        ? c.properties.cluster_id === ringed
        : c.properties.uniqueName === ctx.sel,
    dot: (o) => o.d.uniqueName === ctx.sel,
  };
};

// The groups change while the camera is at rest: this is the end of a camera
// move of the code (see groupZoom). The old markers and the new ones then
// cross-fade: copies of the old markers fade out, and the new markers fade
// in. The change is thus one calm step, not a jump.
// - A marker that is the same before and after (an organisation outside a
//   cluster, a pinned dot) does not fade: it would flicker.
// - The copies take no pointer and are not in the layers of the markers, so
//   no other code finds them.
// - The time is a setting (regroupFade; 0: no fade). Reduced motion: no fade.
// - While the user moves the camera, the groups change at once: a copy would
//   stay behind the map.
// Call it before the markers are drawn again. It gives null (no fade), or the
// function to call after they are drawn.
const SVG_NS = "http://www.w3.org/2000/svg";
const calm =
  typeof matchMedia !== "undefined"
    ? matchMedia("(prefers-reduced-motion: reduce)")
    : null;
const LIVE_MARKERS =
  ":scope > g.layer-clusters > g.cluster, :scope > g.layer-dots > circle.org";
// one name for a marker of the two layers: the same marker has the same name
const liveKey = (el) => {
  const datum = el.__data__;
  if (datum == null) return null;
  return datum.properties != null
    ? `group ${markerKey(datum)}`
    : `dot ${datum.d.uniqueName}`;
};
function regroupFade(g, view, camera, ctx) {
  // the dots of all levels from spreadAtZoom are one state: no group changes
  const level = view.clustered ? `clusters ${view.z}` : "dots";
  const before = ctx.groupLevel;
  ctx.groupLevel = level;
  if (before == null || before === level) return null;
  const ms = tuned.regroupFade;
  if (camera.moving || !(ms > 0) || calm?.matches) return null;
  const root = g.node();
  if (typeof root.animate !== "function") return null;
  // the old markers, as they are now
  const old = new Map();
  for (const el of root.querySelectorAll(LIVE_MARKERS))
    old.set(liveKey(el), el.cloneNode(true));
  return () => {
    for (const rest of root.querySelectorAll(":scope > g.layer-leaving"))
      rest.remove();
    const timing = { duration: ms, easing: "ease-out" };
    const now = new Set();
    for (const el of root.querySelectorAll(LIVE_MARKERS)) {
      const key = liveKey(el);
      now.add(key);
      // a new marker fades in
      if (!old.has(key)) el.animate([{ opacity: 0 }, { opacity: 1 }], timing);
    }
    const leaving = document.createElementNS(SVG_NS, "g");
    leaving.setAttribute("class", "layer-leaving");
    leaving.setAttribute("pointer-events", "none");
    leaving.setAttribute("aria-hidden", "true");
    for (const [key, copy] of old) if (!now.has(key)) leaving.append(copy);
    if (leaving.childNodes.length === 0) return;
    // above the live markers, below the veil and the markers in front
    root.insertBefore(leaving, root.querySelector(":scope > g.layer-veil"));
    const gone = () => leaving.remove();
    leaving
      .animate([{ opacity: 1 }, { opacity: 0 }], {
        ...timing,
        fill: "forwards",
      })
      .finished.then(gone, gone);
  };
}

function draw(g, camera, ctx) {
  const view = viewOf(camera, ctx);
  const fade = regroupFade(g, view, camera, ctx);
  const isSelected = selectedTest(ctx, view);
  joinClusters(layer(g, "clusters"), view.clusters, view, ctx, (c) =>
    isSelected.cluster(c) ? "marker-selected" : "",
  );
  joinDots(layer(g, "dots"), view.dots, view, ctx, (o) =>
    isSelected.dot(o) ? "marker-selected" : "",
  );
  fade?.();
  // the camera moved: the veil and the markers in front follow
  drawFront(g, view, ctx);
}

// The clusters of one zoom level that hold one or more of these
// organisations. One pass over the clusters of the level, kept until the
// organisations change.
const NO_CLUSTERS = new Set();
function clustersHolding(ctx, ids, z) {
  const key = ids.join("\n");
  if (ctx.frontCache.key !== key) ctx.frontCache = { key, byZ: new Map() };
  if (!ctx.frontCache.byZ.has(z)) {
    const wanted = new Set(ids);
    const holding = new Set();
    for (const c of ctx.index.getClusters([-180, -85, 180, 85], z)) {
      if (!c.properties.cluster) continue; // an organisation outside a cluster
      if (
        ctx.index
          .getLeaves(c.properties.cluster_id, Infinity)
          .some((l) => wanted.has(l.properties.uniqueName))
      )
        holding.add(c.properties.cluster_id);
    }
    ctx.frontCache.byZ.set(z, holding);
  }
  return ctx.frontCache.byZ.get(z);
}

// The colour of the veil: the ground tone of the basemap (the setting
// backgroundTone), as the veil of the print export.
const veilFill = () => {
  const tone = Math.round(SETTINGS.basemap.backgroundTone * 255);
  return `rgb(${tone}, ${tone}, ${tone})`;
};

// The front of the overlay: the veil, and above it a second drawing of the
// markers that must stand out. The markers below are not changed, so a new
// row under the pointer costs one small join, not a new drawing of all
// markers. A marker in front lies exactly on its marker below, and it takes
// the pointer as that marker does.
//
// Two things put a marker in front:
// - the row under the pointer in a list (ctx.hovered): its marker gets the
//   mark "marker-hint". This is the echo of a list row. It shows with and
//   without a veil;
// - the highlight (ctx.highlight, src/lib/highlight.js): its markers show in
//   front of the veil.
// An organisation that is inside a cluster at this zoom level has no marker
// of its own: its cluster shows in front in its place.
// While the veil shows, the selected organisation (the open information box)
// is in front too: it is the place that the reader comes from, for example
// when the pointer is on a row of "Nearest organisations".
//
// The veil shows only when the highlight has a marker in the part of the map
// that the reader can see. A veil with nothing in front of it would only
// make the map dark.
function drawFront(g, view, ctx) {
  // the layers below must come first in the document
  layer(g, "clusters");
  layer(g, "dots");
  const hovered = ctx.hovered != null ? ctx.hovered.peek() : null;
  // the selected organisation keeps its own mark
  const hint = hovered !== ctx.sel ? hovered : null;
  const shown = ctx.highlight != null ? ctx.highlight.peek() : null;
  const ids = new Set(shown?.ids ?? []);

  const holding =
    shown != null && view.clustered
      ? clustersHolding(ctx, shown.ids, view.z)
      : NO_CLUSTERS;
  const hintCluster =
    hint != null && view.clustered ? hintClusterId(ctx, hint, view.z) : null;
  const inHighlight = {
    cluster: (c) =>
      c.properties.cluster
        ? holding.has(c.properties.cluster_id)
        : ids.has(c.properties.uniqueName),
    dot: (o) => ids.has(o.d.uniqueName),
  };
  const isHint = {
    cluster: (c) =>
      c.properties.cluster
        ? c.properties.cluster_id === hintCluster
        : hint != null && c.properties.uniqueName === hint,
    dot: (o) => hint != null && o.d.uniqueName === hint,
  };
  const isSelected = selectedTest(ctx, view);

  // Is a marker of the highlight in the part of the map that shows? A
  // function that gives no area says that the interface covers the map.
  const { width, height } = ctx.map.svg.node().viewBox.baseVal;
  let veiled = false;
  if (shown != null) {
    const area =
      ctx.visibleRect != null ? ctx.visibleRect() : [0, 0, width, height];
    if (area != null) {
      const [x0, y0, x1, y1] = area;
      const visible = ([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
      veiled =
        view.clusters.some(
          (c) => inHighlight.cluster(c) && visible(view.clusterAt(c)),
        ) ||
        view.dots.some((o) => inHighlight.dot(o) && visible(view.dotAt(o)));
    }
  }
  layer(g, "veil")
    .selectAll("rect")
    .data([null])
    .join("rect")
    .attr("class", "map-veil")
    .attr("width", width)
    .attr("height", height)
    .attr("fill", veilFill())
    // The stylesheet shows the veil while the attribute is there: the
    // strength, the fade and the delay are in .map-veil (global.css).
    .attr("data-on", veiled ? "" : null);

  // in front: the highlight, the row under the pointer and, with a veil,
  // the selected organisation
  const inFront = {
    cluster: (c) =>
      inHighlight.cluster(c) ||
      isHint.cluster(c) ||
      (veiled && isSelected.cluster(c)),
    dot: (o) =>
      inHighlight.dot(o) || isHint.dot(o) || (veiled && isSelected.dot(o)),
  };
  const front = layer(g, "front");
  joinClusters(front, view.clusters.filter(inFront.cluster), view, ctx, (c) =>
    isSelected.cluster(c)
      ? "marker-selected"
      : isHint.cluster(c)
        ? "marker-hint"
        : "",
  );
  joinDots(front, view.dots.filter(inFront.dot), view, ctx, (o) =>
    isSelected.dot(o) ? "marker-selected" : isHint.dot(o) ? "marker-hint" : "",
  );
}
