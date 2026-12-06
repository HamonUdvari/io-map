#!/usr/bin/env node
// Exports the print images of the map into one folder:
//   geneva-FRAME-ring-YEAR.svg   the Institute as a larger dot with a ring
//   geneva-FRAME-veil-YEAR.svg   the Institute in front of a veil
//   basemap/geneva-FRAME-YEAR-basemap-dark.png   the basemap that the two SVG
//                                                files of a frame and year link
// All SVG files are side by side: the names put the files of one frame
// together, then the three years of one form. The SVG files are small text
// files, with their colours in the style block at their start. Only the
// basemaps are in a subfolder: keep the folder basemap/ beside the SVG files.
// It drives the /print/ page of a running dev server in a headless browser.
// Usage: npm run dev   (in another terminal), then
//        node scripts/export-print.js [--years 1927,1975,2025] [--frames wide,city]
//                                     [--out print-export] [--base http://localhost:4321/io-map/]
//                                     [--level 17] [--size 7200]
//                                     [--original] [--previews] [--embedded]
// The browser: BROWSER=/path/to/chromium-based-browser (default: Brave on macOS).
import {mkdirSync, writeFileSync} from "node:fs";
import {join} from "node:path";
import {chromium} from "playwright-core";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const flag = (name) => process.argv.includes(`--${name}`);
const years = arg("years", "1927,1975,2025").split(",").map(Number);
const frames = arg("frames", "wide,city").split(",");
const out = arg("out", "print-export");
const base = arg("base", "http://localhost:4321/io-map/");
// --level 17: the image at exactly that tile level of the basemap, with no
// resampling (the sharpest basemap; the size follows from the level).
// --size 7200: another size in px. Without the two: the size of PRINT_PARAMS.
const level = arg("level", null);
const size = arg("size", null);
const quality = (level != null ? `&level=${Number(level)}` : "") + (size != null ? `&size=${Number(size)}` : "");
// More files, only on request:
// --original  basemap/…-basemap-original.png: the basemap in the colours of
//             swisstopo (100 to 220 MB each)
// --previews  preview/: a small picture of each image, and the counts
// --embedded  embedded/: the SVG files with the basemap inside (large files)
// [the link of the page, the folder of its file below <out>]
const downloads = [
  ["download-svg-ring", ""],
  ["download-svg-veil", ""],
  ["download-basemap-dark", "basemap"],
  ...(flag("original") ? [["download-basemap-original", "basemap"]] : []),
  ...(flag("embedded") ? [["download-svg-ring-embedded", "embedded"], ["download-svg-veil-embedded", "embedded"]] : [])
];
const executablePath = process.env.BROWSER ?? "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser";

for (const folder of new Set([...downloads.map(([, folder]) => folder), ...(flag("previews") ? ["preview"] : [])])) mkdirSync(join(out, folder), {recursive: true});
const browser = await chromium.launch({executablePath, headless: true});
const context = await browser.newContext({viewport: {width: 1300, height: 1500}, acceptDownloads: true});
const summary = [];

for (const year of years) {
  for (const frame of frames) {
    const page = await context.newPage();
    await page.goto(`${base}print/?year=${year}&frame=${frame}${quality}`, {waitUntil: "domcontentloaded"});
    // a large image has some thousand tiles
    await page.waitForSelector("[data-print-ready]", {timeout: 1200000});
    const stats = JSON.parse(await page.locator("#print-stats").getAttribute("data-stats"));
    for (const [id, folder] of downloads) {
      const [download] = await Promise.all([page.waitForEvent("download"), page.click(`#${id}`)]);
      await download.saveAs(join(out, folder, download.suggestedFilename()));
    }
    if (flag("previews")) {
      // the rendered image at 1200 px, for mails and a quick look. The page
      // shows the form with the ring; the form with the veil goes into the
      // same picture element.
      await page.locator("#print-preview").evaluate((img) => img.decode());
      await page.setViewportSize({width: 1232, height: 1500});
      await page.locator("#print-preview").screenshot({path: join(out, "preview", `geneva-${frame}-ring-${year}-preview.png`)});
      const veil = await page.locator("#download-svg-veil-embedded").getAttribute("href");
      await page.locator("#print-preview").evaluate((img, href) => ((img.src = href), img.decode()), veil);
      await page.locator("#print-preview").screenshot({path: join(out, "preview", `geneva-${frame}-veil-${year}-preview.png`)});
    }
    console.log(`${year} ${frame}: ${stats.total} dots ${JSON.stringify(stats.counts)}, ${stats.outside} outside the frame, ${stats.withoutAddress} without address, ${stats.missingTiles} missing tiles, ${stats.basemapLabel} (tile level ${stats.tileZoom})`);
    summary.push(stats);
    await page.close();
  }
}

// one file for each frame: the frames are exported one after the other
if (flag("previews")) writeFileSync(join(out, "preview", `summary-${frames.join("-")}.json`), JSON.stringify(summary, null, 2) + "\n");
await browser.close();
console.log(`export-print: ${summary.length} images in ${out}/`);
