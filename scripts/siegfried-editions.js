#!/usr/bin/env node
// Detects the years in which swisstopo's Siegfried map layer changed around Geneva.
// The WMTS accepts every year 1870-1949 as TIME, but the map sheets were revised on
// their own cycles, so many years serve an unchanged map. There is no metadata API for
// this; we hash sample tiles for all years and record the years where the content of a
// tile changes.
// Two samples, because the tile levels do not change in the same years: the levels up
// to 13 change less often than the detailed levels.
// - the scroll area of the site (src/lib/map-bounds.js) at level 12;
// - the city and the international quarter at level 14. Outside this box, a change that
//   only the detailed levels have shows on the map from the next edition year on.
// The list starts with the first year in which the centre of Geneva has a sheet. Before
// that year the tile of the centre is empty, so the map would show no city.
// Output: docs/data/siegfried-editions.json (ascending list of edition years).
// Usage: node scripts/siegfried-editions.js  (~5300 requests against the tile CDN, about ten minutes)
import {writeFileSync} from "node:fs";
import {createHash} from "node:crypto";

const OUT_PATH = "docs/data/siegfried-editions.json";
const LAYER = "ch.swisstopo.hiks-siegfried";
const YEARS = Array.from({length: 1949 - 1870 + 1}, (_, i) => 1870 + i);
const SAMPLES = [ // lon/lat [w, s, e, n]
  {zoom: 12, area: [5.89, 46.136, 6.33, 46.37]},
  {zoom: 14, area: [6.09, 46.17, 6.2, 46.25]}
];
const CENTRE = [14, 8471, 5815]; // the centre of Geneva (a tile of the second sample)
const BLANK_BYTES = 1000; // a tile with no sheet is some hundred bytes
const CONCURRENCY = 8;
const TRIES = 3;

const tileX = (lon, z) => Math.floor(((lon + 180) / 360) * 2 ** z);
const tileY = (lat, z) =>
  Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z);
const TILES = [];
for (const {zoom, area: [w, s, e, n]} of SAMPLES) {
  for (let x = tileX(w, zoom); x <= tileX(e, zoom); x++) {
    for (let y = tileY(n, zoom); y <= tileY(s, zoom); y++) TILES.push([zoom, x, y]);
  }
}

// the hash of a tile, and its size in bytes
async function tileHash(year, [z, x, y]) {
  const url = `https://wmts.geo.admin.ch/1.0.0/${LAYER}/default/${year}/3857/${z}/${x}/${y}.png`;
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
      const body = Buffer.from(await response.arrayBuffer());
      return {hash: createHash("md5").update(body).digest("hex"), bytes: body.length};
    } catch (error) {
      if (attempt === TRIES) throw error;
    }
  }
}

// year -> concatenated hash of all sample tiles
const signatures = new Map();
const withCentre = new Set(); // the years in which the tile of the centre has content
const jobs = YEARS.flatMap((year) => TILES.map((tile, i) => ({year, tile, i})));
let next = 0;
await Promise.all(Array.from({length: CONCURRENCY}, async () => {
  while (next < jobs.length) {
    const {year, tile, i} = jobs[next++];
    const {hash, bytes} = await tileHash(year, tile);
    if (String(tile) === String(CENTRE) && bytes > BLANK_BYTES) withCentre.add(year);
    const parts = signatures.get(year) ?? [];
    parts[i] = hash;
    signatures.set(year, parts);
  }
}));

const first = YEARS.find((year) => withCentre.has(year));
if (first == null) throw new Error("no year has a sheet at the centre of Geneva");
const editions = YEARS.filter((year) => {
  if (year <= first) return year === first;
  return signatures.get(year).join() !== signatures.get(year - 1).join();
});

writeFileSync(OUT_PATH, JSON.stringify(editions) + "\n");
console.log(`siegfried-editions: ${editions.length} edition years out of ${YEARS.length} (${TILES.length} tiles for each year) -> ${OUT_PATH}`);
