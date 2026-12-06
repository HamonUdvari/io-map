// The images of the site that are not content of a page (issue #89): the icon
// of the browser tab, the icons of a phone home screen, and the image of a
// shared link. They are files in public/meta/, each with a fixed name and a
// fixed size. The team replaces a file in the CMS (Assets, "Site images")
// with a new one of the same name and size.
//
// This file runs only when the site is built (it reads the files from the
// disk): the pages and the web manifest use it, not the code of the browser.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

// the folder in public/, and so the folder of the addresses: /io-map/meta/…
export const SITE_IMAGES_FOLDER = "meta";

/** @typedef {{file: string, width: number, height: number, use: string}} SiteImage */
/** @type {Record<string, SiteImage>} */
export const SITE_IMAGES = {
  favicon: { file: "favicon.ico", width: 32, height: 32, use: "browser tab" },
  touchIcon: {
    file: "apple-touch-icon.png",
    width: 180,
    height: 180,
    use: "home screen of an iPhone or iPad",
  },
  icon192: {
    file: "icon-192.png",
    width: 192,
    height: 192,
    use: "home screen of an Android phone",
  },
  icon512: {
    file: "icon-512.png",
    width: 512,
    height: 512,
    use: "home screen of an Android phone, large",
  },
  share: {
    file: "share-image.png",
    width: 1200,
    height: 630,
    use: "preview of a shared link",
  },
};

const base = import.meta.env.BASE_URL.replace(/\/$/, "");

/**
 * The address of an image, from the root of the server.
 * @param {keyof typeof SITE_IMAGES} name
 */
export const siteImageUrl = (name) =>
  `${base}/${SITE_IMAGES_FOLDER}/${SITE_IMAGES[name].file}`;

// The size of a picture file in pixels, from its first bytes: a PNG file has
// the width and the height at the bytes 16 to 23; an icon file (.ico) has
// them at the bytes 6 and 7 (0 is 256). null: not such a file.
function pixelSize(bytes) {
  const isPng = bytes.length > 24 && bytes.readUInt32BE(0) === 0x89504e47;
  if (isPng)
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  const isIcon =
    bytes.length > 8 &&
    bytes.readUInt16LE(0) === 0 &&
    bytes.readUInt16LE(2) === 1;
  if (isIcon) return { width: bytes[6] || 256, height: bytes[7] || 256 };
  return null;
}

// The check of the files, once for each build. A file that is not there
// stops the build: the pages would link to nothing. A file with another size
// gives a warning: the page still works, but the image can look wrong.
const folder = join(process.cwd(), "public", SITE_IMAGES_FOLDER);
for (const image of Object.values(SITE_IMAGES)) {
  const path = join(folder, image.file);
  if (!existsSync(path))
    throw new Error(
      `public/${SITE_IMAGES_FOLDER}/${image.file} is not there. The site needs this image (${image.use}, ${image.width} × ${image.height}).`,
    );
  const size = pixelSize(readFileSync(path));
  if (
    size == null ||
    size.width !== image.width ||
    size.height !== image.height
  )
    console.warn(
      `public/${SITE_IMAGES_FOLDER}/${image.file}: the image must be ${image.width} × ${image.height} (${image.use}). It is ${size == null ? "not a PNG or icon file" : `${size.width} × ${size.height}`}.`,
    );
}
