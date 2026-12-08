// v3 map system: swisstopo WMTS basemaps on a d3-tile + d3-zoom SVG map with a retained
// tile pyramid (Leaflet-style), so zooming, panning and basemap/year changes crossfade
// instead of flashing. Ported from noge7's createMap.js and extended with time-keyed
// levels: a level is one (basemap time, integer zoom) pair, and the same retention/prune
// rules that smooth a zoom also smooth a year change.
import * as d3 from "npm:d3";
import {tile as d3tile, tileWrap} from "npm:d3-tile";

const TILE_FADE = 250; // ms fade-in per tile once its image has loaded
const MAX_LEVELS = 8;  // safety valve on retained (time|z) levels while scrubbing fast

export const GENEVA = [6.1432, 46.2044];
export const PALAIS_DES_NATIONS = [6.1408064, 46.2257055];

// Unit Web-Mercator projection: screen px = transform.apply(unit(lonlat)).
const unit = d3.geoMercator().scale(1 / (2 * Math.PI)).translate([0, 0]);

// `rect` is the part of the canvas that frames the target, as [x0, y0, x1, y1] in
// canvas px (e.g. the area that a side panel leaves free). Default: the whole canvas.
export function centerTransform({center, zoom, width = 928, height = 500, rect = [0, 0, width, height]}) {
  const k = 256 * 2 ** zoom;
  const [ux, uy] = unit(center);
  return d3.zoomIdentity.translate((rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2).scale(k).translate(-ux, -uy);
}

// `wholeLevel` rounds the zoom down to a whole level. The tiles draw at their own
// size there, so the map is sharp, and the bbox still fits.
export function bboxTransform({bbox: [w, s, e, n], pad = 0.85, width = 928, height = 500, rect = [0, 0, width, height], wholeLevel = false}) {
  const [x0, y0] = unit([w, n]);
  const [x1, y1] = unit([e, s]);
  let k = pad * Math.min((rect[2] - rect[0]) / (x1 - x0), (rect[3] - rect[1]) / (y1 - y0));
  if (wholeLevel) k = 256 * 2 ** Math.floor(Math.log2(k / 256));
  return d3.zoomIdentity.translate((rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
}

// A lon/lat bbox as a d3.zoom translateExtent in unit-projection coordinates,
// to clamp panning to a region (e.g. greater Geneva).
export function unitTranslateExtent([w, s, e, n]) {
  const [x0, y0] = unit([w, n]);
  const [x1, y1] = unit([e, s]);
  return [[x0, y0], [x1, y1]];
}

export const GENEVA_BBOX = [5.9, 46.05, 6.4, 46.42]; // greater Geneva, within swisstopo coverage

// The v3 basemap rule: the Siegfried map (the detailed sheets 1:25,000 of their time)
// before the national map 1:25,000 has Geneva coverage (1956), the national map from
// then on. Notebooks load the two JSON files via FileAttachment and pass them in (lib
// modules can't use FileAttachment). `editions` are the edition years of the Siegfried
// map around Geneva (docs/data/siegfried-editions.json).
//
// Why not the swisstopo mosaic of all map series (ch.swisstopo.zeitreihen, issue #97): it
// changes the series with the tile level. Up to level 13 it fills the places that have
// no detailed sheet with a coarser map 1:100,000, and at level 14 it returns only that
// coarser map. The Siegfried layer has one map at all its levels. Where no sheet exists,
// its tile is transparent: an area of empty paper (the site paints it in the ground
// tone, see tile-tone.js). Its last time value is 1949, so the years 1950 to 1955 show
// the last edition. Its tile levels end at 17.
export function basemapForYear(year, {editions, layersData}) {
  const pk25 = layersData["ch.swisstopo.pixelkarte-farbe-pk25.noscale"];
  if (year < pk25.times[0]) {
    const shownYear = editions.findLast(t => t <= year) ?? editions[0];
    return wmtsLayer({label: "Siegfried map", id: "ch.swisstopo.hiks-siegfried",
                      ext: "png", time: `${shownYear}`, shownYear, times: editions, maxZoom: 17});
  }
  const shownYear = pk25.times.findLast(t => t <= year);
  return wmtsLayer({label: "National map 1:25,000", id: "ch.swisstopo.pixelkarte-farbe-pk25.noscale",
                    ext: pk25.ext, time: `${shownYear}`, shownYear, times: pk25.times});
}

// `maxZoom`: the last tile level of the layer. A view past it shows the tiles of that
// level, enlarged.
function wmtsLayer({label, id, ext, time, shownYear, times, maxZoom = 18}) {
  return {
    label, id, ext, time, shownYear, times, maxZoom,
    timeKey: `${id}/${time}`,
    url: (x, y, z) => `https://wmts.geo.admin.ch/1.0.0/${id}/default/${time}/3857/${z}/${x}/${y}.${ext}`
  };
}

// The tile level for a view of scale `k` (the level that d3-tile takes).
const tileLevel = (k) => Math.round(Math.max(Math.log2(k / 256), 0));

// A path for a camera move whose zoom stays between the zoom of its two ends.
// The zoom curve of d3 (van Wijk and Nuij) zooms out in the middle of a move
// and in again, to show the way. A move between two places at one zoom level
// thus goes below that level for its whole time. In a small area the dip is
// too small to see (0.006 of a level for 300px), but it is a lower level: an
// overlay that groups its markers by whole levels shows other groups during
// the move, and the camera is below a zoom-out stop for that time.
// Here the place follows the curve of d3 and the zoom does not leave the
// range of the two ends: a move at one level is a pan, and no move goes
// lower than its lower end.
function directZoom(a, b) {
  const curve = d3.interpolateZoom(a, b);
  const lo = Math.min(a[2], b[2]);
  const hi = Math.max(a[2], b[2]);
  const direct = t => {
    const view = curve(t);
    view[2] = Math.max(lo, Math.min(hi, view[2]));
    return view;
  };
  direct.duration = curve.duration;
  return direct;
}

/** @param {{width?: number, height?: number, center?: number[], zoom?: number,
 *  minZoom?: number, maxZoom?: number, bw?: boolean, extent?: number[] | null,
 *  transform?: any, tileHref?: ((url: string) => Promise<string>) | null,
 *  tileFade?: number, baseZoom?: number | null, directFlights?: boolean,
 *  sharpBelow?: number | null}} [options] */
export function createGenevaMap({
  width = 928,
  height = 500,
  center = GENEVA,   // lon, lat
  zoom = 15,         // initial zoom level (k = 256 · 2^zoom)
  minZoom = 7,
  maxZoom = 18,      // the swisstopo layers' tile matrices end at 18
  bw = false,
  extent = null,     // optional lon/lat bbox clamping panning (e.g. GENEVA_BBOX)
  transform = null,  // optional initial transform (pass a zoomState holder's value)
  tileHref = null,   // optional async url -> displayed href (e.g. tone baked into tiles)
  tileFade = TILE_FADE, // ms fade-in per tile; 0 = paint the instant a tile is ready
  baseZoom = null,   // optional (needs `extent`): keep the whole extent loaded at this coarse
                     // zoom under everything, so a view that grows (zoom-out, fly-to) never
                     // shows an empty area while its own tiles load
  directFlights = false, // optional: a camera move (flyTo, zoomBy, a double click) keeps its zoom
                     // between the zoom of its two ends (directZoom above). Default: the zoom
                     // curve of d3, which zooms out in the middle of a move
  sharpBelow = null  // optional: a view below this zoom level takes the tiles of the level
                     // above it and draws them smaller, so the map is sharp there (more tiles:
                     // up to 4 times). Default: the nearest level, as d3-tile. The site gives
                     // its regular zoom-out stop: a view can rest below it (the stop of a year)
} = {}) {
  const node = document.createElement("div");
  node.style.position = "relative";

  const svg = d3.create("svg")
      .attr("viewBox", [0, 0, width, height])
      .style("width", "100%")
      .style("height", "auto")
      .style("display", "block");
  node.appendChild(svg.node());

  const gTiles = svg.append("g")
      .attr("pointer-events", "none")
      .style("filter", bw ? "grayscale(1)" : null);
  const gBase = gTiles.append("g"); // first child: the base level paints under every level
  const overlay = svg.append("g");

  const tip = document.createElement("div");
  tip.style.cssText = "position:absolute;pointer-events:none;display:none;"
    + "background:white;border:1px solid #ccc;border-radius:4px;padding:6px 8px;"
    + "font:12px/1.45 var(--sans-serif,sans-serif);color:#1b1e23;max-width:280px;"
    + "box-shadow:0 1px 4px rgba(0,0,0,0.2);z-index:1;";
  node.appendChild(tip);

  const tooltip = {
    show(html, event) {
      tip.innerHTML = html;
      tip.style.display = "block";
      // Position from client coordinates: the svg viewBox is scaled by CSS, so d3.pointer
      // would give viewBox units while this div lives in CSS px.
      const r = node.getBoundingClientRect();
      let x = event.clientX - r.left + 12;
      let y = event.clientY - r.top + 12;
      if (x + tip.offsetWidth > r.width) x = Math.max(0, event.clientX - r.left - 12 - tip.offsetWidth);
      if (y + tip.offsetHeight > r.height) y = Math.max(0, event.clientY - r.top - 12 - tip.offsetHeight);
      tip.style.left = `${x}px`;
      tip.style.top = `${y}px`;
    },
    hide() {
      tip.style.display = "none";
    }
  };

  const tile = d3tile()
      .extent([[0, 0], [width, height]])
      .tileSize(256)
      .clampX(false);

  let current = transform ?? centerTransform({center, zoom, width, height});
  let layer = null;      // {url, timeKey, ...} — nothing renders until the first setLayer
  let layerSeq = 0;      // bumped per effective layer change; paint order = (seq, z)
  let currentKey = null; // the level the live view targets — the only one allowed to prune
  let zooming = false;   // true during a gesture or flyTo — pruning is deferred
  // A camera move that the code started (flyTo, zoomBy, setViewRect), while it
  // runs: the zoom levels of its two ends, {from, to}. null: the camera is at
  // rest, or the user moves it. The overlay gets it (helpers().flight): it can
  // keep its groups during the move and make them again one time at the end.
  let flight = null;
  let nextFlight = null; // the move that the next transition makes
  let overlayDraw = null;
  let renderCb = null;
  let layerReadyCb = null;
  let lastReadyKey = null; // fire layerReadyCb once per level becoming ready

  const tileLevels = new Map(); // `${timeKey}|${z}` -> {key, timeKey, z, seq, g, url, loaded, errored, need}

  // The tile level that the map takes for a view of scale `k`: the nearest level, or the
  // level above the view when the view is below `sharpBelow`. LEVEL_EPS: a view at a
  // whole level can be a hair above or below it after the arithmetic of a move.
  const LEVEL_EPS = 1e-9;
  const tileLevelAt = k => {
    const z = Math.max(Math.log2(k / 256), 0);
    return sharpBelow != null && z < sharpBelow - LEVEL_EPS ? Math.ceil(z - LEVEL_EPS) : tileLevel(k);
  };

  const tileSizeAt = (z, k) => k / 2 ** z;

  // Any tile [x,y,z] is positioned straight from the live transform, so every retained
  // level stays aligned and scales together while the camera moves.
  function placeTiles(sel, t) {
    sel.attr("x", d => d[0] * tileSizeAt(d[2], t.k) + t.x - t.k / 2)
       .attr("y", d => d[1] * tileSizeAt(d[2], t.k) + t.y - t.k / 2)
       .attr("width", d => tileSizeAt(d[2], t.k) + 1)  // +1px overlap hides seams
       .attr("height", d => tileSizeAt(d[2], t.k) + 1);
  }

  function sortLevels() {
    // Older layers stay under everything of the current layer; within a layer,
    // finer zooms paint on top.
    for (const lv of [...tileLevels.values()].sort((a, b) => a.seq - b.seq || a.z - b.z)) {
      gTiles.node().appendChild(lv.g.node());
    }
  }

  function levelFor(timeKey, z) {
    const key = `${timeKey}|${z}`;
    let lv = tileLevels.get(key);
    if (!lv) {
      lv = {key, timeKey, z, seq: layerSeq, g: gTiles.append("g"), url: layer.url,
            loaded: new Set(), errored: new Set(), need: null};
      tileLevels.set(key, lv);
      // evict unpainted levels first — a painted level is the visual
      // fallback while newer levels load (a fast year scrub must not
      // white-out the map by discarding the only drawn imagery)
      for (const old of [...tileLevels.values()].sort((a, b) =>
          (a.loaded.size > 0) - (b.loaded.size > 0) || a.seq - b.seq || a.z - b.z)) {
        if (tileLevels.size <= MAX_LEVELS) break;
        if (old.key === key) continue;
        tileLevels.delete(old.key);
        old.g.remove();
      }
    }
    lv.seq = layerSeq; // re-claim a retained level when scrubbing back to its time
    sortLevels();
    return lv;
  }

  function pruneLevels(keepKey) {
    if (zooming) return; // keep every level (a coarse base covers intermediate frames) until the camera settles
    if (keepKey !== currentKey) return; // a stale level finishing its loads must not prune the newer one away
    const keep = tileLevels.get(keepKey);
    if (!keep || !keep.need) return;
    const settled = d => keep.loaded.has(String(d)) || keep.errored.has(String(d));
    if (!keep.need.every(settled)) return;
    if (keep.need.every(d => keep.errored.has(String(d)))) return; // nothing renderable — keep the fallbacks
    for (const [key, lv] of tileLevels) {
      if (key === keepKey) continue;
      tileLevels.delete(key);
      lv.g.transition().delay(tileFade).remove(); // wait out the keep-level's fade-in
    }
    if (keepKey !== lastReadyKey) {
      lastReadyKey = keepKey;
      if (layerReadyCb) layerReadyCb(keep.timeKey);
    }
  }

  // Create/refresh the level for transform `t` and request its tiles. Also used to
  // PREFETCH a flyTo destination, so the wide coarse tiles are already loading before
  // the view expands.
  function ensureTiles(t) {
    if (!layer) return null;
    // past the last level of the layer: its tiles, enlarged (a request for a
    // level that the layer does not have would fail)
    tile.zoomDelta(Math.min(tileLevelAt(t.k), layer.maxZoom ?? Infinity) - tileLevel(t.k));
    const tiles = tile.scale(t.k).translate([t.x, t.y])();
    const z = tiles.length ? tiles[0][2] : 0;
    const lv = levelFor(layer.timeKey, z);
    lv.need = tiles;
    lv.g.selectAll("image").data(tiles, d => d).join(
      enter => enter.append("image")
          .style("opacity", 0)
          .on("load", function() {
            lv.loaded.add(String(d3.select(this).datum()));
            d3.select(this).interrupt().transition().duration(tileFade).style("opacity", 1);
            pruneLevels(lv.key);
          })
          .on("error", function() {
            // 404 (outside coverage / past max zoom): stay invisible so lower levels show
            // through, but count as settled so pruning still converges.
            lv.errored.add(String(d3.select(this).datum()));
            pruneLevels(lv.key);
          })
          .each(function(d) {
            // tileHref may transform the tile asynchronously (the site bakes
            // its tone in); the raw URL is the fallback so a failed
            // transform still renders (and 404s keep settling pruning).
            // Deferred one frame: levels created and destroyed by a fast
            // year scrub never start their fetch+bake at all.
            const url = lv.url(...tileWrap(d));
            if (!tileHref) { d3.select(this).attr("xlink:href", url); return; }
            requestAnimationFrame(() => {
              if (!this.isConnected) return;
              tileHref(url).then(
                href => { if (this.isConnected) d3.select(this).attr("xlink:href", href); },
                () => { if (this.isConnected) d3.select(this).attr("xlink:href", url); }
              );
            });
          })
          .call(s => placeTiles(s, current)), // prefetched tiles must not draw at [0,0]
      update => update,
      exit => exit.each(d => { lv.loaded.delete(String(d)); lv.errored.delete(String(d)); }).remove()
    );
    return lv;
  }

  // The base level: every tile of `extent` at `baseZoom`, for each basemap time shown.
  // A new time's base fades in over the older ones; they go once it has settled.
  const bases = []; // oldest first: {timeKey, g, pending}
  function ensureBase() {
    if (baseZoom == null || !extent || !layer) return;
    if (bases.at(-1)?.timeKey === layer.timeKey) return;
    const [[x0, y0], [x1, y1]] = unitTranslateExtent(extent);
    const n = 2 ** baseZoom;
    const tiles = [];
    for (let x = Math.floor((x0 + 0.5) * n); x <= Math.floor((x1 + 0.5) * n); x++) {
      for (let y = Math.floor((y0 + 0.5) * n); y <= Math.floor((y1 + 0.5) * n); y++) tiles.push([x, y, baseZoom]);
    }
    const base = {timeKey: layer.timeKey, g: gBase.append("g"), pending: tiles.length};
    bases.push(base);
    const url = layer.url;
    const settled = () => {
      if (--base.pending > 0) return;
      // complete: every older base is covered now
      while (bases.length && bases[0] !== base) bases.shift().g.transition().delay(tileFade).remove();
    };
    base.g.selectAll("image").data(tiles, d => d).join("image")
        .style("opacity", 0)
        .on("load", function() {
          d3.select(this).transition().duration(tileFade).style("opacity", 1);
          settled();
        })
        .on("error", settled) // outside coverage: stays invisible
        .each(function(d) {
          const href = url(...tileWrap(d));
          if (!tileHref) { d3.select(this).attr("xlink:href", href); return; }
          requestAnimationFrame(() => {
            if (!this.isConnected) return;
            tileHref(href).then(
              baked => { if (this.isConnected) d3.select(this).attr("xlink:href", baked); },
              () => { if (this.isConnected) d3.select(this).attr("xlink:href", href); }
            );
          });
        })
        .call(sel => placeTiles(sel, current));
  }

  const invert = p => unit.invert([(p[0] - current.x) / current.k, (p[1] - current.y) / current.k]);

  function helpers() {
    const [w, n] = invert([0, 0]);
    const [e, s] = invert([width, height]);
    return {
      transform: current,
      zoomLevel: Math.log2(current.k / 256),
      project: ll => current.apply(unit(ll)),
      invert,
      bbox: [w, s, e, n],
      tooltip,
      moving: zooming,
      flight
    };
  }

  function render(t) {
    current = t;
    const lv = ensureTiles(t); // (flyTo prefetches via ensureTiles directly, so only render moves currentKey)
    if (lv) currentKey = lv.key;
    for (const l of tileLevels.values()) placeTiles(l.g.selectAll("image"), t);
    for (const b of bases) placeTiles(b.g.selectAll("image"), t);
    if (lv) pruneLevels(lv.key);
    if (overlayDraw) overlayDraw(overlay, helpers());
    if (renderCb) renderCb(helpers());
  }

  // The viewport of the zoom behavior: the part of the canvas that `extent`
  // limits, and the centre of a button zoom. resize() can set it (`viewRect`,
  // [x0, y0, x1, y1] in canvas px). Without it: the whole canvas.
  let viewRect = null;
  const viewExtent = () => viewRect
    ? [[viewRect[0], viewRect[1]], [viewRect[2], viewRect[3]]]
    : [[0, 0], [width, height]];

  // The zoom-out stop (`minZoom`), and a view that is farther out than it. The stop can
  // go in while the view stays (setMinZoom). The stop does not push that view: the view
  // can stay where it is and go in, and it cannot go out. `heldK` is its scale. When the
  // view is in past the stop, the stop applies again.
  let heldK = null;
  const stopK = () => 256 * 2 ** minZoom;
  function trackStop(t) {
    if (t.k >= stopK() * (1 - LEVEL_EPS)) heldK = null;
    else if (heldK == null || t.k < heldK) heldK = t.k;
    zoomBehavior.scaleExtent([Math.min(heldK ?? Infinity, stopK()), 256 * 2 ** maxZoom]);
  }

  const zoomBehavior = d3.zoom()
      .clickDistance(4) // hand drift on a click must not suppress overlay click handlers
      .scaleExtent([256 * 2 ** minZoom, 256 * 2 ** maxZoom])
      .extent(viewExtent())
      // a transition of the code has no source event; a gesture of the user has one,
      // and it stops a move that did not start yet
      .on("start", ({sourceEvent}) => { zooming = true; flight = sourceEvent == null ? nextFlight : null; nextFlight = null; })
      .on("zoom", ({transform: t}) => { trackStop(t); render(t); })
      .on("end", () => { zooming = false; flight = null; render(current); }); // settle: the covered level prunes the stack
  if (extent) zoomBehavior.translateExtent(unitTranslateExtent(extent));
  if (directFlights) zoomBehavior.interpolate(directZoom);
  const levelOf = k => Math.log2(k / 256);

  // d3 applies the scale/translate extents to gestures only. Programmatic
  // transforms (flyTo, resize, the initial view) go through this, so they obey
  // the same limits: scale clamped around the viewport centre, then panned back in.
  // `k0`: the lowest scale. Default: the stop, or the scale of a view that the stop
  // does not push (trackStop).
  function clamp(t, k0 = zoomBehavior.scaleExtent()[0]) {
    const k1 = zoomBehavior.scaleExtent()[1];
    const k = Math.max(k0, Math.min(k1, t.k));
    const view = viewExtent();
    if (k !== t.k) {
      const px = (view[0][0] + view[1][0]) / 2;
      const py = (view[0][1] + view[1][1]) / 2;
      const cx = (px - t.x) / t.k;
      const cy = (py - t.y) / t.k;
      t = d3.zoomIdentity.translate(px - cx * k, py - cy * k).scale(k);
    }
    return zoomBehavior.constrain()(t, view, zoomBehavior.translateExtent());
  }

  svg.call(zoomBehavior).call(zoomBehavior.transform, clamp(current));

  // The camera that a target of flyTo gives, with the limits applied: the view
  // at the end of the move. A fitted view is not farther out than the stop, also
  // from a view that is (trackStop). A move to a centre keeps such a view at its
  // level.
  function targetTransform(target) {
    const rect = target.rect ?? [0, 0, width, height];
    return target.bbox
      ? clamp(bboxTransform({bbox: target.bbox, pad: target.pad ?? 0.85, width, height, rect, wholeLevel: target.wholeLevel}), stopK())
      : clamp(centerTransform({center: target.center, zoom: target.zoom ?? Math.log2(current.k / 256), width, height, rect}));
  }

  return {
    node,
    svg,
    overlay,
    tooltip,
    setLayer(next) {
      if (layer && layer.timeKey === next.timeKey) { layer = next; return; } // e.g. a bw toggle re-ran the apply cell
      layerSeq++;
      layer = next;
      ensureBase();
      render(current); // the new time's level fades in above the old stack, which prunes once covered
    },
    setBW(on) {
      gTiles.style("filter", on ? "grayscale(1)" : null);
    },
    // Retarget the canvas to a new pixel size (e.g. a fullscreen host on window
    // resize): the viewBox and the tile/zoom extents follow, the geographic
    // center stays centered, and the render refetches tiles for the new extent.
    // `limits` (optional) sets, in the same step, the limits that follow the
    // canvas size:
    // - `viewRect`: see viewExtent. The point at its centre stays at its centre.
    // - `minZoom`, `extent`, `sharpBelow`: new values for the three options. A new
    //   `minZoom` pushes the view in to the stop (setMinZoom does not).
    // - `view` ({center, zoom, rect}): the camera moves there, centred in `rect`
    //   (default: the view rect).
    /** @param {number} w @param {number} h
     *  @param {{viewRect?: number[] | null, minZoom?: number, extent?: number[],
     *    sharpBelow?: number | null,
     *    view?: {center: number[], zoom: number, rect?: number[]} | null} | null} [limits] */
    resize(w, h, limits = null) {
      const [[ax0, ay0], [ax1, ay1]] = viewExtent();
      width = w;
      height = h;
      viewRect = limits?.viewRect ?? null;
      if (limits?.minZoom != null && limits.minZoom !== minZoom) heldK = null;
      minZoom = limits?.minZoom ?? minZoom;
      if (limits?.sharpBelow !== undefined) sharpBelow = limits.sharpBelow;
      if (limits?.extent) {
        extent = limits.extent;
        zoomBehavior.translateExtent(unitTranslateExtent(extent));
      }
      const [[bx0, by0], [bx1, by1]] = viewExtent();
      svg.attr("viewBox", [0, 0, width, height]);
      tile.extent([[0, 0], [width, height]]);
      zoomBehavior.extent(viewExtent()).scaleExtent([Math.min(heldK ?? Infinity, stopK()), 256 * 2 ** maxZoom]);
      const t = limits?.view
        ? centerTransform({rect: viewRect ?? undefined, ...limits.view, width, height})
        : d3.zoomIdentity
            .translate(current.x + (bx0 + bx1 - ax0 - ax1) / 2, current.y + (by0 + by1 - ay0 - ay1) / 2)
            .scale(current.k);
      svg.call(zoomBehavior.transform, clamp(t));
    },
    // The visible part changed and the canvas did not (a panel or a sheet over
    // the map moved). The map stays where it is. It moves only as far as the
    // limits need for the new part, in `duration` ms.
    /** @param {number[] | null} rect @param {{duration?: number}} [options] */
    setViewRect(rect, {duration = 0} = {}) {
      viewRect = rect ?? null;
      zoomBehavior.extent(viewExtent());
      const t = clamp(current);
      if (t.x === current.x && t.y === current.y && t.k === current.k) return;
      if (duration > 0) {
        nextFlight = {from: levelOf(current.k), to: levelOf(t.k)};
        svg.transition().duration(duration).call(zoomBehavior.transform, t);
      } else svg.call(zoomBehavior.transform, t);
    },
    // The zoom-out stop changed and the camera must not move (on the site, the stop
    // follows the data of the year). A view that is farther out than the new stop
    // stays, and its level is the lowest level until it is in past the stop: see
    // trackStop.
    /** @param {number} level */
    setMinZoom(level) {
      minZoom = level;
      heldK = null;
      trackStop(current);
    },
    setOverlay(drawFn) {
      overlayDraw = drawFn;
      overlayDraw(overlay, helpers());
    },
    onRender(cb) {
      renderCb = cb;
      renderCb(helpers());
    },
    // cb(timeKey) fires once whenever the live level has every tile settled
    // — the "layer is ready" signal a time scrubber swaps editions on.
    onLayerReady(cb) {
      layerReadyCb = cb;
    },
    // Relative zoom around the viewport center (2 = one level in, 0.5 = one
    // level out); goes through the zoom behavior, so scale/translate extents
    // apply and render() runs per frame.
    zoomBy(factor, {duration = 250} = {}) {
      const [k0, k1] = zoomBehavior.scaleExtent();
      nextFlight = {from: levelOf(current.k), to: levelOf(Math.max(k0, Math.min(k1, current.k * factor)))};
      svg.transition().duration(duration).call(zoomBehavior.scaleBy, factor);
    },
    flyTo(target, {duration = 1500} = {}) {
      const t = targetTransform(target);
      ensureTiles(t); // prefetch: the destination's tiles cover every frame of the fly
      nextFlight = {from: levelOf(current.k), to: levelOf(t.k)};
      svg.transition().duration(duration).call(zoomBehavior.transform, t);
    },
    // Where flyTo(target) ends, as a transform. A caller compares it with
    // transform() to know if the move changes the view.
    viewFor: targetTransform,
    // the camera move of the code that runs now ({from, to} zoom levels), or null
    flight: () => flight,
    project: ll => current.apply(unit(ll)),
    invert,
    zoomLevel: () => Math.log2(current.k / 256),
    // the zoom limits that the zoom behavior uses now, as zoom levels. The lowest
    // one is the stop, or the level of a view that the stop does not push (trackStop)
    minZoomLevel: () => Math.log2(zoomBehavior.scaleExtent()[0] / 256),
    maxZoomLevel: () => Math.log2(zoomBehavior.scaleExtent()[1] / 256),
    // the tile level that the map takes for a view of scale `k` (before the limit of
    // the last level of a layer)
    tileLevelAt,
    bbox: () => helpers().bbox,
    transform: () => current,
    levels: () => [...tileLevels.values()].map(lv => ({
      timeKey: lv.timeKey, z: lv.z, seq: lv.seq,
      needed: lv.need?.length ?? 0, loaded: lv.loaded.size, errored: lv.errored.size
    }))
  };
}
