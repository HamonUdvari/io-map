// How far the map can zoom out, where it can scroll, and where it opens.
// All three come from one square: the bounding box of every geocoded address
// of the dataset (all years), with the same centre and the side of its longer
// edge.
//
// - Zoom-out stop ("block the zoom at the city level"). It has two parts:
//   - The regular stop: the first whole zoom level at or above the limit
//     level. The limit level is the level where the square with a margin of
//     `stopPad` fits the visible part of the map, and where the visible part
//     is not larger than the map. A whole level draws the tiles at their own
//     size, so the map is sharp. At the regular stop, the visible part can
//     thus show less than the square.
//   - The stop of a year (issue #99): the regular stop, if all organisations
//     of the year that have a place on the map are in view there (each one
//     `seenMargin` inside the visible part). If they are not, the stop is the
//     level at which they fit, with `fitMargin` around them. That level is
//     below the regular stop.
//   - How far the stop of a year can go (issue #48). The limit level has
//     three limits: the stop square, the width of the map, and the height of
//     the scroll area. The stop of a year can go below the limit of the
//     width. It does so when the organisations of the year are not all in
//     view at the limit level. The visible part is then wider than the map:
//     the map is in its middle, and a strip shows on each side. This occurs
//     when the visible part is much wider than high (from about 2 to 1): an
//     ultra-wide screen, or a wide window that is not high. The stop goes
//     at most one level below the limit of the width, so the map fills at
//     least one half of the width. The stop of a year does not go below the
//     two other limits. In a year that needs more than all this, the view at
//     the stop does not show all organisations.
//   - The test and the result use two margins (`seenMargin`, `fitMargin`).
//     A year that is just in view keeps the higher stop, and a year that is
//     not gets the stop with the larger margin: the stop has a step there.
// - Scroll area: the square with a margin of `scrollPad`. It stops at
//   `mapEdge`. The visible part of the map cannot leave it. A visible part
//   that is wider than the area keeps the area in its middle. The strips at
//   its sides are outside the area: the base level (`baseZoom`) does not
//   cover them. They show the tiles of the layer of the year. From 1956 on
//   these tiles are empty there. Before 1956 the old map can have content
//   there, which shows when its tiles arrive.
// - Start view: `startZoom` levels above the stop, on the points that the map
//   shows first.
import { geoRows, pointsIn, YEAR_FIRST, YEAR_LAST } from "./orgs.js";

// The tuning knobs.
export const BOUNDS_PARAMS = {
  // lon/lat bbox [w, s, e, n] around the canton of Geneva. It keeps a wrongly
  // geocoded address far away out of the square.
  canton: [5.94, 46.12, 6.32, 46.37],
  stopPad: 0.25, // as a share of the square's side
  scrollPad: 0.5, // as a share of the square's side
  startZoom: 0, // whole numbers keep the first view sharp
  // The stop of a year, in px from the edges of the visible part:
  // - seenMargin: an organisation is in view when its place is this far
  //   inside. Its dot (5 px of radius, with its line) is then complete;
  // - fitMargin: the space around the organisations at a stop that is not
  //   the regular stop. A small group (10 px of radius, with its line) at an
  //   edge is then complete too, with a small space.
  seenMargin: 6,
  fitMargin: 16,
  // From 1956 on, the national map 1:25,000 has no content past its sheet
  // edges (about 5.885° E, 46.134° N, 6.336° E): the tiles there are empty.
  // The scroll area stops at these values. The north has no such edge.
  mapEdge: { west: 5.89, south: 46.136, east: 6.33 },
  // The whole scroll area stays loaded at this coarse level under the live
  // tiles (about 20 tiles for each basemap edition). Zoom-out and "Show all"
  // thus never open onto an empty area.
  baseZoom: 12,
};

const TILE = 256; // px: the size of a map tile at its own zoom level

// Web Mercator on the unit square, y to the north. The map draws in this
// projection, so a square here is a square on the screen.
const mercX = (lon) => lon / 360;
const mercY = (lat) =>
  Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI);
const lonOf = (x) => x * 360;
const latOf = (y) =>
  (Math.atan(Math.exp(2 * Math.PI * y)) * 360) / Math.PI - 90;

// The bounding box, in Mercator units, of the rows with an address inside
// `canton`. null without such a row.
function boxOf(rows) {
  const [cw, cs, ce, cn] = BOUNDS_PARAMS.canton;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const d of rows) {
    if (d.lat == null || d.long == null) continue;
    if (d.long < cw || d.long > ce || d.lat < cs || d.lat > cn) continue;
    x0 = Math.min(x0, mercX(d.long));
    x1 = Math.max(x1, mercX(d.long));
    y0 = Math.min(y0, mercY(d.lat));
    y1 = Math.max(y1, mercY(d.lat));
  }
  return x0 === Infinity ? null : { x0, y0, x1, y1 };
}

const centreOf = (box) => ({
  x: (box.x0 + box.x1) / 2,
  y: (box.y0 + box.y1) / 2,
});

// The bounding square of all addresses: its centre and its side. The canton
// stands in when the dataset has no address, or one address only.
function addressSquare() {
  const [cw, cs, ce, cn] = BOUNDS_PARAMS.canton;
  let box = boxOf(geoRows);
  if (!box || (box.x0 === box.x1 && box.y0 === box.y1))
    box = { x0: mercX(cw), y0: mercY(cs), x1: mercX(ce), y1: mercY(cn) };
  return {
    ...centreOf(box),
    side: Math.max(box.x1 - box.x0, box.y1 - box.y0),
  };
}

const SQUARE = addressSquare();

// The map edges and the scroll area, in Mercator units.
const EDGE = {
  west: mercX(BOUNDS_PARAMS.mapEdge.west),
  south: mercY(BOUNDS_PARAMS.mapEdge.south),
  east: mercX(BOUNDS_PARAMS.mapEdge.east),
};
const SCROLL_HALF = SQUARE.side * (0.5 + BOUNDS_PARAMS.scrollPad);
const SCROLL = {
  x0: Math.max(SQUARE.x - SCROLL_HALF, EDGE.west),
  y0: Math.max(SQUARE.y - SCROLL_HALF, EDGE.south),
  x1: Math.min(SQUARE.x + SCROLL_HALF, EDGE.east),
  y1: SQUARE.y + SCROLL_HALF,
};

// The bounding box of the organisations of each year, in Mercator units.
const yearBoxes = new Map();
function yearBox(year) {
  if (!yearBoxes.has(year)) yearBoxes.set(year, boxOf(pointsIn(year)));
  return yearBoxes.get(year);
}

// The zoom level at which `box` fits a visible part of width x height px,
// with `margin` px on each side. Infinity for one place, and for no place.
function fitZoom(box, width, height, margin) {
  if (!box) return Infinity;
  const scale = Math.min(
    Math.max(width - 2 * margin, 1) / (box.x1 - box.x0),
    Math.max(height - 2 * margin, 1) / (box.y1 - box.y0),
  );
  return Math.log2(scale / TILE);
}

// The limits for a visible map part of width x height px, in `year`:
// - minZoom: the zoom-out stop of the year. Without a year: the regular stop;
// - wholeZoom: the regular stop, a whole zoom level;
// - extent: the scroll area, as a lon/lat bbox [w, s, e, n]. It is the same
//   in all years.
// `fit` ([width, height] in px): the part that the organisations of a year
// must fit. Default: the visible part. On a phone it is the part above the
// sheet at its half detent, and width x height is the part with the sheet
// closed.
/**
 * @param {number} width
 * @param {number} height
 * @param {number | null} [year]
 * @param {number[] | null} [fit]
 */
export function viewLimitsFor(width, height, year = null, fit = null) {
  const [fitWidth, fitHeight] = fit ?? [width, height];
  // px for each Mercator unit at the three limits of the visible part:
  // the stop square fits its short side,
  const squareScale =
    Math.min(width, height) / (SQUARE.side * (1 + 2 * BOUNDS_PARAMS.stopPad));
  // it is not wider than the map,
  const widthScale = width / (EDGE.east - EDGE.west);
  // and it is not higher than the scroll area.
  const heightScale = height / (SCROLL.y1 - SCROLL.y0);
  // the limit level: the largest of the three scales
  const limitZoom = Math.log2(
    Math.max(squareScale, widthScale, heightScale) / TILE,
  );
  const wholeZoom = Math.ceil(limitZoom);
  // The limit level without the limit of the width (issue #48), and not more
  // than one level below that limit: the map then fills at least one half of
  // the width of the visible part.
  const openZoom = Math.log2(
    Math.max(squareScale, heightScale, widthScale / 2) / TILE,
  );
  const { seenMargin, fitMargin } = BOUNDS_PARAMS;
  const stopOf = (box) => {
    const seen = fitZoom(box, fitWidth, fitHeight, seenMargin);
    if (seen >= wholeZoom) return wholeZoom;
    // All organisations are in view at the limit level: the stop is not
    // below it, and the visible part stays inside the map. If they are not,
    // the stop can go below the limit of the width, as far as they need: the
    // visible part is then wider than the map.
    return Math.max(
      seen >= limitZoom ? limitZoom : openZoom,
      fitZoom(box, fitWidth, fitHeight, fitMargin),
    );
  };
  // A visible part can be wider than the scroll area at the stop (a very wide
  // window). The area then grows to that width around its centre, and moves
  // to stay on the map. The width is the one at the lowest stop of all years:
  // the area thus does not change with the year.
  // The area does not grow past the width of the map. At a stop below the
  // limit of the width, the visible part is wider than the area: the map
  // then keeps the area in the middle of the visible part (the scroll limit
  // of d3-zoom), with a strip on each side. A view that is not wider than
  // the map cannot show these strips.
  let lowest = wholeZoom;
  for (let y = YEAR_FIRST; y <= YEAR_LAST; y++)
    lowest = Math.min(lowest, stopOf(yearBox(y)));
  const span = Math.min(
    Math.max(SCROLL.x1 - SCROLL.x0, width / (TILE * 2 ** lowest)),
    EDGE.east - EDGE.west,
  );
  const x0 = Math.min(
    Math.max((SCROLL.x0 + SCROLL.x1 - span) / 2, EDGE.west),
    EDGE.east - span,
  );
  return {
    minZoom: year == null ? wholeZoom : stopOf(yearBox(year)),
    wholeZoom,
    extent: [lonOf(x0), latOf(SCROLL.y0), lonOf(x0 + span), latOf(SCROLL.y1)],
  };
}

// The view the map opens on, for the stop `minZoom`. Its centre is the centre
// of the bounding box of `points`, so the space around them is the same on
// opposite sides. Without points: the centre of the square. With the stop of
// a year and the points of that year, the view shows all of them.
export function startView(minZoom, points) {
  const box = boxOf(points);
  const { x, y } = box ? centreOf(box) : SQUARE;
  return {
    center: [lonOf(x), latOf(y)],
    zoom: minZoom + BOUNDS_PARAMS.startZoom,
  };
}
