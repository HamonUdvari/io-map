// The saved values of the settings: the data files as one object, by group,
// and the check that they agree with the list of the settings
// (src/lib/settings-schema.js).
//
// The team changes the files in the CMS, and a person can change them by
// hand. So the check runs each time the site is built: a value that is not
// possible stops the build, and the site that is online stays as it is.
// This file has no browser code: the pages run it at build time.
import settings from "../data/map-settings.json";
import textEn from "../data/text.en.json";
import textFr from "../data/text.fr.json";
import { SETTINGS_GROUPS, SETTINGS_SCHEMA } from "./settings-schema.js";

/** @typedef {import("./settings-schema.js").SettingField} SettingField */
/** @typedef {Record<string, Record<string, any>>} Groups */

// The file of the words in each language. English is the default language:
// its file must be complete. A text that the French file does not have, or
// has empty, shows in English.
const TEXT = { en: textEn, fr: textFr };
const DEFAULT = "en";
const path = (file, language) =>
  file === "settings"
    ? "src/data/map-settings.json"
    : `src/data/text.${language}.json`;

const PLACEHOLDER = /\{([^{}]*)\}/g;

/**
 * The problem of one value, or null. The colour form is the one that a
 * stylesheet can take as it is (the pages write the colours into CSS).
 * `canBeEmpty`: a text of a language that is not the default one.
 * @param {SettingField} field
 * @param {unknown} value
 * @param {boolean} [canBeEmpty]
 * @returns {string | null}
 */
export function valueProblem(field, value, canBeEmpty = false) {
  if (field.type === "boolean")
    return typeof value === "boolean" ? null : "must be true or false";
  if (field.type === "color")
    return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)
      ? null
      : "must be a colour as #rrggbb";
  if (field.type === "text") {
    if (typeof value !== "string") return "must be text";
    if (value.trim() === "")
      return field.optional || canBeEmpty ? null : "must not be empty";
    // braces only around the placeholders that the text has
    const allowed = field.placeholders ?? [];
    const wrong = [...value.matchAll(PLACEHOLDER)]
      .map((match) => match[1])
      .filter((name) => !allowed.includes(name));
    const rest = value.replace(PLACEHOLDER, "");
    if (wrong.length > 0 || /[{}]/.test(rest))
      return `can have braces only for: ${allowed.map((a) => `{${a}}`).join(", ") || "nothing"}`;
    return null;
  }
  if (typeof value !== "number" || !Number.isFinite(value))
    return "must be a number";
  if (field.valueType === "int" && !Number.isInteger(value))
    return "must be a whole number";
  if (value < (field.min ?? -Infinity) || value > (field.max ?? Infinity))
    return `must be from ${field.min} to ${field.max}`;
  return null;
}

/**
 * The problems of one data file: a setting without a value, a value that is
 * not possible, a value or a group that is not a setting.
 * @param {"settings" | "text"} file
 * @param {Groups} groups the content of the file
 * @param {string} language for a text file
 * @returns {string[]}
 */
export function fileProblems(file, groups, language = DEFAULT) {
  const problems = [];
  // a text of another language can be missing: the default language shows
  const canBeEmpty = file === "text" && language !== DEFAULT;
  for (const { group } of SETTINGS_GROUPS.filter((g) => g.file === file)) {
    const values = groups?.[group];
    const where = `${path(file, language)}, group "${group}"`;
    if (values == null || typeof values !== "object") {
      if (!canBeEmpty) problems.push(`${where}: the group is not in the file`);
      continue;
    }
    const fields = SETTINGS_SCHEMA.filter((f) => f.group === group);
    for (const field of fields) {
      if (!(field.key in values)) {
        if (!canBeEmpty) problems.push(`${where}: "${field.key}" has no value`);
        continue;
      }
      const problem = valueProblem(field, values[field.key], canBeEmpty);
      if (problem != null) problems.push(`${where}: "${field.key}" ${problem}`);
    }
    for (const key of Object.keys(values))
      if (!fields.some((f) => f.key === key))
        problems.push(`${where}: "${key}" is not a setting`);
  }
  for (const group of Object.keys(groups ?? {}))
    if (!SETTINGS_GROUPS.some((g) => g.file === file && g.group === group))
      problems.push(
        `${path(file, language)}: "${group}" is not a group of settings`,
      );
  return problems;
}

// the saved values must be correct: this stops the build, and it shows in the
// dev server and in the Storybook
const problems = [
  ...fileProblems("settings", settings),
  ...Object.entries(TEXT).flatMap(([language, groups]) =>
    fileProblems("text", groups, language),
  ),
];
if (problems.length > 0)
  throw new Error(`The saved settings have problems. ${problems.join("; ")}`);

// One group of words in a language: the text of that language, and the text
// of the default language where that one is missing or empty. A text that
// can be empty (`optional`) is different: when the file of the language has
// it empty, it stays empty. So a category can have a short name in English
// and none in French.
const OPTIONAL = new Set(
  SETTINGS_SCHEMA.filter((f) => f.optional).map((f) => f.key),
);
const words = (group, language) =>
  Object.fromEntries(
    Object.entries(TEXT[DEFAULT][group]).map(([key, text]) => {
      const own = TEXT[language]?.[group]?.[key];
      const use =
        typeof own === "string" && (own.trim() !== "" || OPTIONAL.has(key));
      return [key, use ? own : text];
    }),
  );

const SAVED_BY_LANGUAGE = Object.fromEntries(
  Object.keys(TEXT).map((language) => [
    language,
    Object.fromEntries(
      SETTINGS_GROUPS.map(({ group, file }) => [
        group,
        file === "settings" ? settings[group] : words(group, language),
      ]),
    ),
  ]),
);

/**
 * All the saved values for a language, by group:
 * savedFor("fr").markers.clusterRadius, savedFor("fr").sentences.eventClosed.
 * The numbers, switches and colours are the same in all languages.
 * @param {string} language
 * @returns {Groups}
 */
export const savedFor = (language) =>
  SAVED_BY_LANGUAGE[language] ?? SAVED_BY_LANGUAGE[DEFAULT];

// the saved values with the words of the default language
/** @type {Groups} */
export const SAVED = SAVED_BY_LANGUAGE[DEFAULT];

/**
 * A saved text with its values, for the pages at build time:
 * savedText("fr", "aboutPageTitle", { title }).
 * @param {string} language
 * @param {string} key
 * @param {Record<string, string | number>} [values]
 */
export function savedText(language, key, values = {}) {
  const field = SETTINGS_SCHEMA.find((f) => f.key === key);
  const template = field == null ? key : savedFor(language)[field.group][key];
  return template.replace(PLACEHOLDER, (all, name) =>
    name in values ? String(values[name]) : all,
  );
}
