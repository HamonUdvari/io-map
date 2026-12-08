// Print export: one still image of the map for a year, as a layered SVG — an
// embedded basemap raster, then one group of dots for each category, then the
// Graduate Institute on top. No UI, no labels, no clusters: every organisation
// is one dot, and organisations at one address spread into a small cloud.
// Runs in the browser (it needs canvas for the basemap); /print/ is its page and
// scripts/export-print.js drives it headless.
import { presentIn } from "./orgs.js";
import { SETTINGS } from "./settings.js";
import { basemapForYear } from "../../docs/lib/geneva-map.js";
import { groupByCoordinate, stackOffsets } from "../../docs/lib/io-data.js";
import editions from "../../docs/data/siegfried-editions.json";
import layersData from "../../docs/data/swisstopo-layers.json";

// Every knob of the export. Sizes are in output px (3600 px = 12 in at 300 dpi).
// The export gives three frames and two forms of the Institute: the partners
// and their design team choose. The colours are the category colours of the
// site (the saved settings, group "colors"). They are also in the style block
// of each SVG, where the design team can change them.
export const PRINT_PARAMS = {
  size: 3600,
  inches: 12,
  // square frames: centre [lon, lat] and side length. One frame serves the three
  // years, so the images compare.
  frames: {
    wide: { center: [6.14, 46.212], sideKm: 11.9 }, // all organisations of 1927, 1975, 2025 but one
    city: { center: [6.14, 46.212], sideKm: 8 }, // 99 % of them, more detail
    // The dots in the middle of the image: the centre of the box that holds
    // the organisations of 1927, 1975 and 2025 (9.6 km by 8.6 km). They are
    // inside with a small margin, but for one of 2025 that is far away (it is
    // outside the wide frame, too).
    centred: { center: [6.1416, 46.2154], sideKm: 10 },
  },
  dotRadius: 14,
  dotStroke: 2.5,
  jitterRadius: 30, // spread of organisations that share one address
  // the form "ring": the Institute as a larger dot with a ring
  institute: { radius: 30, stroke: 6, ringRadius: 48, ringStroke: 5 },
  // the form "veil": a layer over the basemap and the other dots, and the
  // Institute in front of it at the size of the other dots. `fill: null` is
  // the background tone of the basemap.
  veil: { fill: null, opacity: 0.6 },
  // draw order = paint order: the most numerous category first, the Institute last
  groups: [
    {
      id: "non-governmental-organisations",
      category: "Non-governmental Organisation",
      fill: SETTINGS.colors.colorNgo,
    },
    {
      id: "permanent-representations",
      category: "Permanent Representation",
      fill: SETTINGS.colors.colorPr,
    },
    {
      id: "international-organisations",
      category: "International Organisation",
      fill: SETTINGS.colors.colorIo,
    },
  ],
  instituteGroup: {
    id: "graduate-institute",
    category: "Special Category",
    fill: SETTINGS.colors.colorSpecial,
  },
  stroke: "#f8f8f8",
  concurrency: 8, // parallel tile requests
};

// Web-Mercator position in world px at zoom z (256 px tiles).
function worldPx([lon, lat], z) {
  const n = 256 * 2 ** z;
  const s = Math.sin((lat * Math.PI) / 180);
  return [
    ((lon + 180) / 360) * n,
    (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n,
  ];
}

// The zoom at which `sideKm` on the ground spans `size` px, and the frame's
// top-left corner in world px at that zoom.
//
// With `level` (a tile level of the basemap), the frame is at exactly that
// level and on whole pixels. The tiles then go into the image as they are,
// with no resampling: this is the sharpest basemap. The size of the image
// follows from the level (the scans have real detail up to level 17; level 18
// is level 17 made larger).
function frameGeometry({ center, sideKm }, size, level = null) {
  const metersPerPxAt = (z) =>
    (156543.03392 * Math.cos((center[1] * Math.PI) / 180)) / 2 ** z;
  if (level != null) {
    const exact = Math.round((sideKm * 1000) / metersPerPxAt(level));
    const [cx, cy] = worldPx(center, level);
    return {
      zoom: level,
      size: exact,
      left: Math.round(cx - exact / 2),
      top: Math.round(cy - exact / 2),
      exact: true,
    };
  }
  const zoom = Math.log2(metersPerPxAt(0) / ((sideKm * 1000) / size));
  const [cx, cy] = worldPx(center, zoom);
  return {
    zoom,
    size,
    left: cx - size / 2,
    top: cy - size / 2,
    exact: false,
  };
}

const escapeXml = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );

const toBlob = (canvas) =>
  new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("toBlob failed"))),
      "image/png",
    ),
  );

const toDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

// The basemap of the frame, stitched from swisstopo tiles: once in the original
// colours and once in the site's dark tone (tile-tone.js, same math).
async function renderBasemap(year, geometry, size, onProgress) {
  const layer = basemapForYear(year, { editions, layersData });
  // the next finer tile level, scaled down; a frame within 1 % of a level uses it as is.
  // Not past the last level of the layer: its tiles are then enlarged.
  const tileZoom = Math.min(
    layer.maxZoom,
    geometry.exact ? geometry.zoom : Math.ceil(geometry.zoom - 0.01),
  );
  const exact = geometry.exact && tileZoom === geometry.zoom;
  const scale = 2 ** (geometry.zoom - tileZoom);
  const tilePx = 256 * scale;
  const x0 = Math.floor(geometry.left / tilePx);
  const x1 = Math.floor((geometry.left + size) / tilePx);
  const y0 = Math.floor(geometry.top / tilePx);
  const y1 = Math.floor((geometry.top + size) / tilePx);

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high";
  // The Siegfried map has transparent tiles where no sheet exists. Such an
  // area is empty paper: white in the original colours, the ground tone in
  // the dark picture (as on the site, tile-tone.js).
  if (layer.ext === "png") {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, size, size);
  }

  const tiles = [];
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++) tiles.push([x, y]);
  let done = 0;
  let missing = 0;
  const worker = async () => {
    for (let t = tiles.pop(); t != null; t = tiles.pop()) {
      const [x, y] = t;
      try {
        const response = await fetch(layer.url(x, y, tileZoom));
        if (!response.ok) throw new Error(`tile ${response.status}`);
        const bitmap = await createImageBitmap(await response.blob());
        // at an exact level: pixel for pixel, on whole pixels
        if (exact)
          ctx.drawImage(
            bitmap,
            x * 256 - geometry.left,
            y * 256 - geometry.top,
          );
        // +0.5 px overlap hides the seams of scaled tiles
        else
          ctx.drawImage(
            bitmap,
            x * tilePx - geometry.left,
            y * tilePx - geometry.top,
            tilePx + 0.5,
            tilePx + 0.5,
          );
        bitmap.close();
      } catch {
        // a tile that did not load: transparent in the national map, empty
        // paper in the Siegfried map. The count goes to the result.
        missing++;
      }
      onProgress?.(++done, (x1 - x0 + 1) * (y1 - y0 + 1));
    }
  };
  await Promise.all(
    Array.from({ length: PRINT_PARAMS.concurrency }, () => worker()),
  );

  const original = await toBlob(canvas);
  const image = ctx.getImageData(0, 0, size, size);
  const px = image.data;
  // the tone of the site, from the same two settings as the tiles of the map
  // (tile-tone.js): the lines go to lineTone, the paper to backgroundTone
  const { lineTone, backgroundTone } = SETTINGS.basemap;
  const intercept = lineTone;
  const slope = backgroundTone - lineTone;
  for (let i = 0; i < px.length; i += 4) {
    const gray = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
    const v = Math.max(0, Math.min(255, intercept * 255 + slope * gray));
    px[i] = px[i + 1] = px[i + 2] = v;
  }
  ctx.putImageData(image, 0, 0);
  const dark = await toBlob(canvas);
  return { layer, tileZoom, original, dark, missing };
}

// The dots of the year in frame px, grouped by category. Organisations at one
// coordinate spread deterministically (same input, same layout).
function placeDots(year, geometry, size) {
  const points = presentIn(year).filter((d) => d.lat != null && d.long != null);
  const dots = [];
  let outside = 0;
  for (const members of groupByCoordinate(points).values()) {
    const offsets = stackOffsets(members.length, PRINT_PARAMS.jitterRadius);
    members.forEach((d, i) => {
      const [wx, wy] = worldPx([d.long, d.lat], geometry.zoom);
      const x = wx - geometry.left + offsets[i][0];
      const y = wy - geometry.top + offsets[i][1];
      if (x < 0 || y < 0 || x > size || y > size) outside++;
      else dots.push({ d, x, y });
    });
  }
  return {
    dots,
    outside,
    withoutAddress: presentIn(year).length - points.length,
  };
}

const circle = (dot, r) =>
  `<circle cx="${dot.x.toFixed(1)}" cy="${dot.y.toFixed(1)}" r="${r}"><title>${escapeXml(dot.d.nameEN)}</title></circle>`;

/**
 * `level`: a tile level of the basemap (16 or 17). The image then has the
 * size that this level gives, and `size` is not used.
 * @param {{year: number, frame?: string, size?: number, level?: number | null, onProgress?: (done: number, total: number) => void}} options
 */
export async function buildPrint({
  year,
  frame = "wide",
  size: wantedSize = PRINT_PARAMS.size,
  level = null,
  onProgress,
}) {
  const P = PRINT_PARAMS;
  const geometry = frameGeometry(P.frames[frame], wantedSize, level);
  const size = geometry.size;
  const k = size / P.size; // every px size follows a non-default output size
  const basemap = await renderBasemap(year, geometry, size, onProgress);
  const { dots, outside, withoutAddress } = placeDots(year, geometry, size);

  // a size in output px, with two decimals at most: a vector program shows
  // the number as it is
  const px = (value) => +(value * k).toFixed(2);

  const counts = {};
  const groups = P.groups.map((group) => {
    const members = dots.filter((o) => o.d.filterCategory === group.category);
    counts[group.id] = members.length;
    return (
      `  <g id="${group.id}" class="dots ${group.id}" stroke-width="${px(P.dotStroke)}">\n` +
      members.map((o) => `    ${circle(o, px(P.dotRadius))}`).join("\n") +
      `\n  </g>`
    );
  });

  const institute = dots.filter(
    (o) => o.d.filterCategory === P.instituteGroup.category,
  );
  const id = P.instituteGroup.id;
  counts[id] = institute.length;
  const I = P.institute;
  // The Institute has two forms, and each one is a file:
  // "ring": a larger dot with a ring, on top of the other dots;
  // "veil": a dot of the same size as the others, in front of a veil that
  //         covers the basemap and the other dots.
  const instituteLayers = {
    ring:
      `  <g id="${id}">\n` +
      institute
        .map(
          (o) =>
            `    <g>\n` +
            `      <circle class="${id}-ring" cx="${o.x.toFixed(1)}" cy="${o.y.toFixed(1)}" r="${px(I.ringRadius)}" stroke-width="${px(I.ringStroke)}"/>\n` +
            `      <circle class="dots ${id}" cx="${o.x.toFixed(1)}" cy="${o.y.toFixed(1)}" r="${px(I.radius)}" stroke-width="${px(I.stroke)}"><title>${escapeXml(o.d.nameEN)}</title></circle>\n` +
            `    </g>`,
        )
        .join("\n") +
      `\n  </g>`,
    veil:
      `  <g id="veil">\n    <rect class="veil" width="${size}" height="${size}"/>\n  </g>\n` +
      `  <g id="${id}" class="dots ${id}" stroke-width="${px(P.dotStroke)}">\n` +
      institute.map((o) => `    ${circle(o, px(P.dotRadius))}`).join("\n") +
      `\n  </g>`,
  };

  // All colours of the image are in one place: the style block at the start
  // of the file. A change there changes all dots of a layer. (Plain classes,
  // no CSS variables: the vector programs do not read variables.)
  const tone = Math.round(SETTINGS.basemap.backgroundTone * 255);
  const veilFill = P.veil.fill ?? `rgb(${tone}, ${tone}, ${tone})`;
  const style = (form) =>
    `  <style type="text/css">\n` +
    `    /* The colours of the image. Change them here. */\n` +
    P.groups.map((g) => `    .${g.id} { fill: ${g.fill}; }\n`).join("") +
    `    .${id} { fill: ${P.instituteGroup.fill}; }\n` +
    (form === "ring"
      ? `    .${id}-ring { fill: none; stroke: ${P.instituteGroup.fill}; }\n`
      : "") +
    `    .dots { stroke: ${P.stroke}; }\n` +
    (form === "veil"
      ? `    /* the veil between the Institute and all the rest */\n` +
        `    .veil { fill: ${veilFill}; fill-opacity: ${P.veil.opacity}; }\n`
      : "") +
    `  </style>\n`;

  const total = dots.length;
  const description =
    `Organisations of multilateral Geneva in ${year}: ${total} dots. ` +
    `Basemap: ${basemap.layer.label}, edition ${basemap.layer.shownYear}, © swisstopo. ` +
    `Frame: ${P.frames[frame].sideKm} km square, centre ${P.frames[frame].center.join(", ")}.`;

  // The picture of the basemap. Its address is in the attribute
  // xlink:href, the older name of href: Adobe Illustrator and other vector
  // programs read only that name, and show no basemap without it. A file
  // with a link has the two names (a browser takes href). A file with the
  // picture inside has the older name only: the picture is most of the file,
  // and it must be in the file once.
  const image = (href, inside) =>
    `<image width="${size}" height="${size}" ` +
    (inside ? "" : `href="${href}" `) +
    `xlink:href="${href}"/>`;
  const svg = (href, form, inside = false) =>
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${P.inches}in" height="${P.inches}in" viewBox="0 0 ${size} ${size}">\n` +
    `  <title>Mapping Multilateral Geneva — ${year}</title>\n` +
    `  <desc>${escapeXml(description)}</desc>\n` +
    style(form) +
    `  <g id="basemap">\n    ${image(href, inside)}\n  </g>\n` +
    `${groups.join("\n")}\n${instituteLayers[form]}\n</svg>\n`;

  const embedded = await toDataUrl(basemap.dark);
  // the picture of the linked files is in the folder basemap/ beside the SVG
  // (the same name as the file that the print page offers)
  const linked = `basemap/geneva-${frame}-${year}-basemap-dark.png`;
  return {
    year,
    frame,
    size,
    counts,
    total,
    outside, // dots that fall out of the frame
    withoutAddress, // present organisations without a position
    missingTiles: basemap.missing,
    basemapLabel: `${basemap.layer.label} ${basemap.layer.shownYear}`,
    tileZoom: basemap.tileZoom,
    exactLevel: geometry.exact, // the tiles are in the image as they are
    // self-contained (basemap embedded) and linked (basemap as a file beside
    // it), for each form of the Institute
    svgEmbedded: svg(embedded, "ring", true),
    svgLinked: svg(linked, "ring"),
    svgVeilEmbedded: svg(embedded, "veil", true),
    svgVeilLinked: svg(linked, "veil"),
    basemapDark: basemap.dark,
    basemapOriginal: basemap.original,
  };
}
