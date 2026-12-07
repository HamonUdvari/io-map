// The addresses of the pages in each language (issue #76), for the Astro
// pages and components. English, the default language, is at the root of the
// site: /io-map/ and /io-map/about/. French is under /fr/: /io-map/fr/ and
// /io-map/fr/about/.
import { LOCALES, DEFAULT_LOCALE } from "./locale.js";

const base = import.meta.env.BASE_URL.replace(/\/$/, "");

/**
 * The address of a page in a language, from the root of the server.
 * @param {string} language
 * @param {string} [path] the page in the site, with a slash at the end:
 *   "" is the map, "about/" is the About page
 */
export const pageUrl = (language, path = "") =>
  `${base}/${language === DEFAULT_LOCALE ? "" : `${language}/`}${path}`;

/**
 * What a page file gives to Astro, so that Astro makes the page once for
 * each language: no parameter for the default language, "fr" for French.
 */
export const languagePaths = () =>
  LOCALES.map((language) => ({
    params: { lang: language === DEFAULT_LOCALE ? undefined : language },
  }));
