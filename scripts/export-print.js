#!/usr/bin/env node
// Exports the print images of the map into one folder:
//   linked-geneva-FRAME-ring-YEAR.svg   the Institute as a larger dot with a ring
//   linked-geneva-FRAME-veil-YEAR.svg   the Institute in front of a veil
//   basemap/geneva-FRAME-YEAR-basemap-dark.png   the basemap that the two
//                                                linked files of a frame and
//                                                year link
//   composite-geneva-FRAME-ring-YEAR.svg   the same two images, each as ONE
//   composite-geneva-FRAME-veil-YEAR.svg   file with the basemap inside
// All SVG files are side by side in one folder. A name starts with the type
// of the file, so the two types are apart in a list: "linked" (a small text
// file that links its basemap) or "composite". Then the names put the files
// of one frame together, then the three years of one form. Only the basemaps
// are in a subfolder: keep the folder basemap/ beside the linked files. The
// colours of an image are in the style block at the start of its file.
//
// The composite files are for a program that does not load the linked
// basemap, or for a person who gets only one file. Each one needs no other
// file, and it is large (50 to 130 MB): it has the basemap picture as text.
//
// It drives the /print/ page of a running dev server in a headless browser.
// Usage: npm run dev   (in another terminal), then
//        node scripts/export-print.js [--years 1927,1975,2025] [--frames wide,city]
//                                     [--out print-export] [--base http://localhost:4321/io-map/]
//                                     [--level 17] [--size 7200]
//                                     [--original] [--previews] [--no-composite]
//    or: node scripts/export-print.js --composite-only [--out print-export]
//        (no browser and no dev server: it makes the composite files from the
//        SVG files and the basemaps that are in the folder)
// The browser: BROWSER=/path/to/chromium-based-browser (default: Brave on macOS).
import {mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync, statSync} from "node:fs";
import {join, dirname, basename} from "node:path";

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
// The start of a file name: the type of the file. The print page gives the
// linked files their names (src/components/PrintExport.tsx).
const LINKED = "linked-";
const COMPOSITE = "composite-";
const megabytes = (bytes) => `${Math.round(bytes / 1e6)} MB`;

// An SVG file with a linked basemap as one file: the picture goes into the
// file as text (a data URL), in place of the link. The rest of the file is
// the same, so the layers and the style block are those of the linked file.
// The attribute is xlink:href, the name that all vector programs read; it is
// there once, because the picture is most of the file.
function writeComposite(svgPath) {
  const svg = readFileSync(svgPath, "utf8");
  const image = svg.match(/<image\b[^>]*\/>/);
  const link = image?.[0].match(/\bhref="([^"]+)"/)?.[1];
  if (image == null || link == null) throw new Error(`${svgPath}: no picture of a basemap in the file`);
  if (link.startsWith("data:")) throw new Error(`${svgPath}: the basemap is in the file already`);
  const picture = join(dirname(svgPath), link);
  if (!existsSync(picture)) throw new Error(`${svgPath} links ${link}, and that file is not there`);
  const attributes = image[0]
    .replace(/\s+(xlink:)?href="[^"]*"/g, "")
    .replace(/^<image\s*/, "")
    .replace(/\s*\/>$/, "");
  const data = readFileSync(picture).toString("base64");
  // the name xlink: needs its declaration on the first element
  const start = svg.slice(0, image.index).replace(/<svg\b(?![^>]*xmlns:xlink)/, '<svg xmlns:xlink="http://www.w3.org/1999/xlink"');
  // beside the linked file, with the other type at the start of its name
  const target = join(dirname(svgPath), COMPOSITE + basename(svgPath).slice(LINKED.length));
  writeFileSync(target, [start, `<image ${attributes} xlink:href="data:image/png;base64,`, data, `"/>`, svg.slice(image.index + image[0].length)].join(""));
  return target;
}

if (flag("composite-only")) {
  const files = readdirSync(out).filter((name) => name.startsWith(LINKED) && name.endsWith(".svg"));
  if (files.length === 0) throw new Error(`${out}/ has no linked SVG files of an export (${LINKED}….svg). Run the export first.`);
  let total = 0;
  for (const name of files) {
    const target = writeComposite(join(out, name));
    total += statSync(target).size;
    console.log(`${target} (${megabytes(statSync(target).size)})`);
  }
  console.log(`export-print: ${files.length} composite files in ${out}/, ${megabytes(total)}`);
  process.exit(0);
}

// More files, only on request:
// --original  basemap/…-basemap-original.png: the basemap in the colours of
//             swisstopo (100 to 220 MB each)
// --previews  preview/: a small picture of each image, and the counts
// Fewer files:
// --no-composite  no files composite-….svg (the files with the basemap inside)
// [the link of the page, the folder of its file below <out>]
const downloads = [
  ["download-svg-ring", ""],
  ["download-svg-veil", ""],
  ["download-basemap-dark", "basemap"],
  ...(flag("original") ? [["download-basemap-original", "basemap"]] : [])
];
const executablePath = process.env.BROWSER ?? "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser";
const {chromium} = await import("playwright-core");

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
    // The page shows its default year for a year that the dataset does not
    // have. A file with the name of the year that was asked would then hold
    // another year.
    if (stats.year !== year) throw new Error(`The print page shows ${stats.year}, not ${year}: the dataset has no such year.`);
    const saved = [];
    for (const [id, folder] of downloads) {
      const [download] = await Promise.all([page.waitForEvent("download"), page.click(`#${id}`)]);
      const path = join(out, folder, download.suggestedFilename());
      await download.saveAs(path);
      saved.push(path);
    }
    // the two SVG files again, each as one file with its basemap inside
    if (!flag("no-composite")) for (const path of saved.filter((path) => basename(path).startsWith(LINKED))) writeComposite(path);
    if (flag("previews")) {
      // the rendered image at 1200 px, for mails and a quick look. The page
      // shows the form with the ring; the form with the veil goes into the
      // same picture element.
      await page.locator("#print-preview").evaluate((img) => img.decode());
      await page.setViewportSize({width: 1232, height: 1500});
      await page.locator("#print-preview").screenshot({path: join(out, "preview", `geneva-${frame}-ring-${year}-preview.png`)});
      const veil = await page.locator("#download-svg-veil-composite").getAttribute("href");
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
console.log(`export-print: ${summary.length} images in ${out}/${flag("no-composite") ? "" : ", each also as one file (composite-….svg)"}`);
