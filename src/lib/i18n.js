// The words and the formats of the language of the page (issue #76).
//
// The words are settings: the texts of the interface, the category labels,
// the sentences of the information box and the region names
// (src/lib/settings-schema.js, the groups of the file "text"). Their values
// are in src/data/text.en.json and src/data/text.fr.json, and the team
// changes them in the CMS.
import { SETTINGS, settingsVersion } from "./settings.js";
import { locale, LOCALE_TAGS } from "./locale.js";
import { SETTINGS_SCHEMA } from "./settings-schema.js";
import { fillSentence, sentenceText } from "./sentences.js";

export { locale } from "./locale.js";

// the group of each text, and the setting of each region of the dataset
const GROUP_OF = new Map(SETTINGS_SCHEMA.map((f) => [f.key, f.group]));
const REGION_KEYS = new Map(
  SETTINGS_SCHEMA.filter((f) => f.dataValue != null).map((f) => [
    f.dataValue,
    f.key,
  ]),
);

/** The language tag for the formats of the browser: "en-GB" or "fr-CH". */
export const localeTag = () => LOCALE_TAGS[locale.value];

/**
 * A text of the interface in the language of the page, with its values:
 * t("pinned", { count: 3 }) gives "Pinned (3)". A component that calls it
 * shows the new text after a change of the language or of the setting.
 * A key that is not a text shows as it is, so a wrong key is visible.
 * @param {string} key
 * @param {Record<string, string | number>} [values]
 * @returns {string}
 */
export function t(key, values) {
  void settingsVersion.value; // the reader runs again after a change
  const template = SETTINGS[GROUP_OF.get(key) ?? ""]?.[key] ?? key;
  return values == null
    ? template
    : sentenceText(fillSentence(template, values, localeTag()));
}

/**
 * The name of a region of the dataset (the column filterRegion) in the
 * language of the page. A region that is not a setting shows as it is.
 * @param {string} dataValue
 */
export const regionLabel = (dataValue) => {
  const key = REGION_KEYS.get(dataValue);
  return key == null ? dataValue : t(key);
};

// one decimal place, with the decimal sign of the language: 1.2 km, 1,2 km
const kilometres = new Map();

/**
 * A distance in metres as text: "240 m", "1.2 km".
 * @param {number} metres
 */
export function formatDistance(metres) {
  if (metres < 1000) return `${Math.round(metres)} m`;
  const tag = localeTag();
  if (!kilometres.has(tag))
    kilometres.set(
      tag,
      new Intl.NumberFormat(tag, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    );
  return `${kilometres.get(tag).format(metres / 1000)} km`;
}

/**
 * Compare two names in the order of the language (for a sort).
 * @param {string} a
 * @param {string} b
 */
export const compareNames = (a, b) => a.localeCompare(b, localeTag());
