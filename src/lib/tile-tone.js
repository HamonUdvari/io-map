// The map tone, baked into each tile ONCE at load with canvas pixel math:
// zero per-frame filtering cost in every browser and identical rendering
// everywhere. This exists because WebKit does not apply CSS filters to SVG
// elements (bugs.webkit.org/show_bug.cgi?id=246106) — both filter-based
// approaches (see the retired variants in global.css) were no-ops on iOS.
//
// The math replicates the original #map-tone SVG filter exactly, in sRGB:
// grayscale via Rec.709 luma, then the linear remap out = intercept + slope·gray
// (ink 0 -> light gray 0.62, paper 1 -> the dark background 0.27). The two
// tones are settings: lineTone and backgroundTone (group "basemap" in
// src/data/map-settings.json). A baked tile keeps its tone: when the tuning
// panel changes a tone, retone() below bakes the tiles on the map again.
import { effect } from "@preact/signals";
import { SETTINGS, settingsVersion } from "./settings.js";

// processed tiles kept alive; evictions revoke blobs. The preload reads it:
// its bakes must leave room for the tiles that the map shows.
export const CACHE_MAX = 400;
const cache = new Map(); // url -> Promise<blobURL>
const sources = new Map(); // blobURL -> url, to bake a tile again (retone)

const XLINK = "http://www.w3.org/1999/xlink";
const imagesShowing = (blobUrl) =>
  [...document.querySelectorAll("image")].filter(
    (el) => el.href?.baseVal === blobUrl,
  );
// never revoke a blob a live tile still displays (blank squares)
const release = (blobUrl) => {
  if (imagesShowing(blobUrl).length > 0) return;
  sources.delete(blobUrl);
  URL.revokeObjectURL(blobUrl);
};

export function tonedTileHref(url) {
  if (cache.has(url)) {
    const hit = cache.get(url);
    cache.delete(url); // re-insert -> insertion order doubles as LRU
    cache.set(url, hit);
    return hit;
  }
  const promise = bake(url);
  cache.set(url, promise);
  // a rejected bake must not be cached: one transient network blip would
  // otherwise show the raw colored fallback tile for the whole session
  promise.catch(() => {
    if (cache.get(url) === promise) cache.delete(url);
  });
  if (cache.size > CACHE_MAX) {
    const [oldUrl, oldPromise] = cache.entries().next().value;
    cache.delete(oldUrl);
    oldPromise.then(release, () => {});
  }
  return promise;
}

// The tone changed: every baked tile is stale. Forget them all. Then bake
// again each tile that the map shows, and put the new tile in the place of
// the old one, so the view stays as it is.
function retone() {
  const stale = [...cache.values()];
  cache.clear();
  const again = (blobUrl) => {
    const url = sources.get(blobUrl);
    const images = imagesShowing(blobUrl);
    if (url == null || images.length === 0) return release(blobUrl);
    tonedTileHref(url).then(
      (href) => {
        for (const el of images)
          if (el.href.baseVal === blobUrl)
            el.setAttributeNS(XLINK, "xlink:href", href);
        release(blobUrl);
      },
      () => {},
    );
  };
  // the tiles on the map now (also the ones that left the cache)
  for (const el of document.querySelectorAll("image"))
    if (sources.has(el.href?.baseVal)) again(el.href.baseVal);
  // the rest of the cache. A tile that was in the bake during the change can
  // still reach the map with the old tone: it gets its turn when its bake ends.
  for (const promise of stale)
    promise.then(
      (blobUrl) => {
        if (sources.has(blobUrl)) again(blobUrl);
      },
      () => {},
    );
}

// The tuning panel changes the tone while the page is open. Wait until the
// value stays the same for a moment: a slider gives many values in a row.
const toneNow = () => JSON.stringify(SETTINGS.basemap);
let bakedTone = toneNow();
let retoneTimer = 0;
effect(() => {
  void settingsVersion.value;
  if (toneNow() === bakedTone) return;
  clearTimeout(retoneTimer);
  retoneTimer = setTimeout(() => {
    bakedTone = toneNow();
    retone();
  }, 150);
});

async function bake(url) {
  const response = await fetch(url); // hits the HTTP cache the preloader warms
  if (!response.ok) throw new Error(`tile ${response.status}`);
  const bitmap = await createImageBitmap(await response.blob());
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  // A transparent area of a tile is a place with no map sheet (the Siegfried
  // map around its sheets). It is empty paper: white under the tile, so the
  // tone below gives it the ground tone, as the empty paper of a sheet.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = image.data;
  const { lineTone, backgroundTone } = SETTINGS.basemap;
  const intercept = lineTone;
  const slope = backgroundTone - lineTone;
  for (let i = 0; i < px.length; i += 4) {
    const gray = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
    const v = Math.max(0, Math.min(255, intercept * 255 + slope * gray));
    px[i] = px[i + 1] = px[i + 2] = v;
  }
  ctx.putImageData(image, 0, 0);
  const blob = await new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("toBlob failed"))),
      "image/png", // lossless — keeps parity with the reference tight
    ),
  );
  const blobUrl = URL.createObjectURL(blob);
  sources.set(blobUrl, url);
  return blobUrl;
}
