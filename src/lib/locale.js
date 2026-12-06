// The language of the page (issue #76). The site has an English version at
// /io-map/ and a French version at /io-map/fr/. Each page says its language
// in <html lang>, and the code of the page reads it here. A change of the
// language is a load of the other page, so the value does not change while a
// page is open. The exception is the Storybook, which has a language switch
// (setLocale in src/lib/settings.js).
import { signal } from "@preact/signals";

export const LOCALES = ["en", "fr"];
export const DEFAULT_LOCALE = "en";

// The language tag for the formats of the browser (lists, numbers, the order
// of names): British English, as the words of the site, and Swiss French.
export const LOCALE_TAGS = { en: "en-GB", fr: "fr-CH" };

// The name of each language in that language, for the language link.
export const LOCALE_NAMES = { en: "English", fr: "Français" };

/**
 * A text as a language of the site; the default language for any other text.
 * @param {string | null | undefined} value
 */
export const asLocale = (value) =>
  value != null && LOCALES.includes(value) ? value : DEFAULT_LOCALE;

// At build time there is no document: the pages give the language to the
// functions that need it (savedFor in src/lib/settings-saved.js).
export const locale = signal(
  typeof document === "undefined"
    ? DEFAULT_LOCALE
    : asLocale(document.documentElement.lang),
);
