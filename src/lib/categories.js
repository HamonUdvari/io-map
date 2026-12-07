// The categories of the organisations: one place for the keys, the order and
// the words. The label and the short name of each category are settings
// (group "categories" in src/data/text.en.json), and so are the colours
// (group "colors" in src/data/map-settings.json): the team changes them in
// the CMS (issue #53). The code and the stylesheet use only the keys.
import { SETTINGS } from "./settings.js";

// filterCategory (the value in the dataset) -> the key in the code;
// a value that is not here has no category
export const CATEGORY_KEYS = {
  "Permanent Representation": "pr",
  "International Organisation": "io",
  "Non-governmental Organisation": "ngo",
  "Special Category": "special", // the Graduate Institute and its predecessors
};

// every category key, in display order — iterate this instead of listing keys
export const CATEGORY_ORDER = ["pr", "ngo", "io", "special"];

// "pr" -> "labelPr", "shortPr": the names of the settings of a category
const setting = (name, key) => `${name}${key[0].toUpperCase()}${key.slice(1)}`;

/**
 * The label of a category: on the filter chip and in the information box.
 * undefined for a key that is not a category. Read it at the moment of use:
 * it is a setting.
 * @param {string | null | undefined} key
 * @returns {string | undefined}
 */
export const categoryLabel = (key) =>
  key == null ? undefined : SETTINGS.categories[setting("label", key)];

/**
 * The short name of a category, as in "[PR]" before a title. null: the
 * category has none.
 * @param {string | null | undefined} key
 * @returns {string | null}
 */
export const categoryShort = (key) =>
  (key == null
    ? ""
    : (SETTINGS.categories[setting("short", key)] ?? "")
  ).trim() || null;

/**
 * Every category with its label, in display order.
 * @returns {{id: string, label: string}[]}
 */
export const categoryList = () =>
  CATEGORY_ORDER.map((id) => ({ id, label: categoryLabel(id) ?? id }));
