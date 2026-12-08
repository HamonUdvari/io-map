#!/usr/bin/env node
// Makes the images of the site that are not content of a page (public/meta/,
// the list is in src/lib/site-images.js):
//   favicon.ico            a round map marker in the colour of the Graduate
//                          Institute, on no ground (the browser tab)
//   apple-touch-icon.png   the colour of the Graduate Institute as the
//   icon-192.png           ground, and in the middle the title of the site
//   icon-512.png           as the title button of the page (a light pill
//   share-image.png        with dark bold text)
// The colour is the setting "colorSpecial" (src/data/map-settings.json), the
// title is the text "siteTitle" of the default language
// (src/data/text.en.json), and the font is the font of the site. Run it
// again when one of them changes. The team can also replace each file in the
// CMS (Assets, "Site images").
//
// It draws each image in a headless browser. No dev server is necessary.
// Usage: node scripts/site-images.js [--out public/meta]
// The browser: BROWSER=/path/to/chromium-based-browser (default: Brave on macOS).
import {mkdirSync, readFileSync, writeFileSync} from "node:fs";
import {join} from "node:path";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const out = arg("out", "public/meta");

const settings = JSON.parse(readFileSync("src/data/map-settings.json", "utf8"));
const texts = JSON.parse(readFileSync("src/data/text.en.json", "utf8"));
const colour = settings.colors.colorSpecial;
const title = texts.meta.siteTitle;
const font = readFileSync("src/assets/fonts/OTAlphaUnlicensedTrial-Bold.woff2").toString("base64");

// The values of the page (src/styles/global.css): the light and the dark
// neutral, and the title button (.button with .button-title, desktop): text
// of 16px, 40px high, 16px of space beside the text.
const LIGHT = "#f8f8f8";
const DARK = "#101010";
const BUTTON = {text: 16, height: 40, inset: 16};

const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"})[c]);

const page = (width, height, body, ground) => `<!doctype html><html><head><meta charset="utf-8"><style>
  @font-face { font-family: "OT Alpha"; src: url(data:font/woff2;base64,${font}) format("woff2"); font-weight: 700; }
  html, body { margin: 0; width: ${width}px; height: ${height}px; background: ${ground}; }
  body { display: grid; place-items: center; overflow: hidden; }
</style></head><body>${body}</body></html>`;

// The marker of the map: a circle in the colour, with the light line around
// it. The line is inside the picture, so the circle is not cut at the edge.
const marker = (size) => {
  const line = size / 16;
  return page(size, size, `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - line / 2 - size / 32}" fill="${colour}" stroke="${LIGHT}" stroke-width="${line}"/>
  </svg>`, "transparent");
};

// The title button of the page, larger: `share` is the part of the width of
// the image that the button takes. The browser measures the button at its
// real size first, so the text decides the scale.
// The button has its place from the middle of the image, not from the layout:
// at its real size it can be wider than a small icon.
const titleButton = (width, height, share) => page(width, height, `<div id="button" style="
    font: 700 ${BUTTON.text}px 'OT Alpha', sans-serif; color: ${DARK}; background: ${LIGHT};
    height: ${BUTTON.height}px; padding: 0 ${BUTTON.inset}px; border-radius: ${BUTTON.height / 2}px;
    display: flex; align-items: center; white-space: nowrap;
    position: absolute; left: 50%; top: 50%; transform-origin: center;">${escapeHtml(title)}</div>
  <script>
    document.fonts.ready.then(() => {
      const button = document.getElementById("button");
      const scale = (${width} * ${share}) / button.offsetWidth;
      button.style.transform = "translate(-50%, -50%) scale(" + scale + ")";
      document.body.dataset.ready = "";
    });
  </script>`, colour);

// An icon file (.ico) with one picture: a header, one entry, and the PNG
// file as it is.
const ico = (png, size) => {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // an icon
  header.writeUInt16LE(1, 4); // one picture
  header.writeUInt8(size, 6); // width
  header.writeUInt8(size, 7); // height
  header.writeUInt16LE(1, 10); // colour planes
  header.writeUInt16LE(32, 12); // bits for each pixel
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(22, 18); // the place of the PNG file
  return Buffer.concat([header, png]);
};

const executablePath = process.env.BROWSER ?? "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser";
const {chromium} = await import("playwright-core");
const browser = await chromium.launch({executablePath, headless: true});
const draw = async (width, height, html, {clear = false, ready = false} = {}) => {
  const tab = await browser.newPage({viewport: {width, height}, deviceScaleFactor: 1});
  await tab.setContent(html, {waitUntil: "load"});
  if (ready) await tab.waitForSelector("body[data-ready]");
  const png = await tab.screenshot({omitBackground: clear});
  await tab.close();
  return png;
};

mkdirSync(out, {recursive: true});
const save = (file, bytes) => {
  writeFileSync(join(out, file), bytes);
  console.log(`${join(out, file)} (${bytes.length} bytes)`);
};
save("favicon.ico", ico(await draw(32, 32, marker(32), {clear: true}), 32));
// The home screen of a phone can cut the corners of an icon, or make it a
// circle: the button stays in the middle part.
for (const [file, size] of [["apple-touch-icon.png", 180], ["icon-192.png", 192], ["icon-512.png", 512]])
  save(file, await draw(size, size, titleButton(size, size, 0.8), {ready: true}));
save("share-image.png", await draw(1200, 630, titleButton(1200, 630, 0.7), {ready: true}));
await browser.close();
console.log(`site-images: colour ${colour}, title "${title}"`);
