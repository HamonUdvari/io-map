// The web manifest (issue #89): the name and the icons that a phone uses when
// a person puts the site on the home screen. The page head links it
// (src/components/Head.astro). The texts are the ones of the default
// language, and the icons are the files of src/lib/site-images.js.
import { savedText } from "../lib/settings-saved.js";
import { DEFAULT_LOCALE } from "../lib/locale.js";
import { pageUrl } from "../lib/page-url.js";
import { SITE_IMAGES, siteImageUrl } from "../lib/site-images.js";

export function GET() {
  const title = savedText(DEFAULT_LOCALE, "siteTitle");
  const icon = (name) => ({
    src: siteImageUrl(name),
    sizes: `${SITE_IMAGES[name].width}x${SITE_IMAGES[name].height}`,
    type: "image/png",
  });
  const manifest = {
    name: title,
    short_name: title,
    description: savedText(DEFAULT_LOCALE, "metaDescription"),
    lang: DEFAULT_LOCALE,
    start_url: pageUrl(DEFAULT_LOCALE),
    scope: pageUrl(DEFAULT_LOCALE),
    // the site opens in the browser, as a page: it is not an app
    display: "browser",
    icons: [icon("icon192"), icon("icon512")],
  };
  return new Response(JSON.stringify(manifest, null, 2), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8" },
  });
}
