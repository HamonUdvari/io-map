// The saved values of the settings: the two data files as one object, by
// group, and the check that they agree with the list of the settings
// (src/lib/settings-schema.js).
//
// The team changes the files in the CMS, and a person can change them by
// hand. So the check runs each time the site is built: a value that is not
// possible stops the build, and the site that is online stays as it is.
// This file has no browser code: the pages run it at build time.
import settings from "../data/map-settings.json";
import text from "../data/text.en.json";
import { SETTINGS_GROUPS, SETTINGS_SCHEMA } from "./settings-schema.js";

/** @typedef {import("./settings-schema.js").SettingField} SettingField */

// the data files, by the name that a group gives (`file`)
const FILES = { settings, text };
// the path of each file, for the messages
const PATHS = {
  settings: "src/data/map-settings.json",
  text: "src/data/text.en.json",
};

/**
 * The problem of one value, or null. The colour form is the one that a
 * stylesheet can take as it is (the pages write the colours into CSS).
 * @param {SettingField} field
 * @param {unknown} value
 * @returns {string | null}
 */
export function valueProblem(field, value) {
  if (field.type === "boolean")
    return typeof value === "boolean" ? null : "must be true or false";
  if (field.type === "color")
    return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)
      ? null
      : "must be a colour as #rrggbb";
  if (field.type === "text") {
    if (typeof value !== "string") return "must be text";
    return value.trim() === "" && !field.optional ? "must not be empty" : null;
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
 * The problems of a set of data files: a setting without a value, a value
 * that is not possible, a value or a group that is not a setting.
 * @param {Record<string, Record<string, Record<string, unknown>>>} files
 * @returns {string[]}
 */
export function settingsProblems(files) {
  const problems = [];
  for (const { group, file } of SETTINGS_GROUPS) {
    const values = files[file]?.[group];
    const where = `${PATHS[file]}, group "${group}"`;
    if (values == null || typeof values !== "object") {
      problems.push(`${where}: the group is not in the file`);
      continue;
    }
    const fields = SETTINGS_SCHEMA.filter((f) => f.group === group);
    for (const field of fields) {
      if (!(field.key in values)) {
        problems.push(`${where}: "${field.key}" has no value`);
        continue;
      }
      const problem = valueProblem(field, values[field.key]);
      if (problem != null) problems.push(`${where}: "${field.key}" ${problem}`);
    }
    for (const key of Object.keys(values))
      if (!fields.some((f) => f.key === key))
        problems.push(`${where}: "${key}" is not a setting`);
  }
  for (const [file, groups] of Object.entries(files))
    for (const group of Object.keys(groups))
      if (!SETTINGS_GROUPS.some((g) => g.file === file && g.group === group))
        problems.push(`${PATHS[file]}: "${group}" is not a group of settings`);
  return problems;
}

// the saved values must be correct: this stops the build, and it shows in the
// dev server and in the Storybook
const problems = settingsProblems(FILES);
if (problems.length > 0)
  throw new Error(`The saved settings have problems. ${problems.join("; ")}`);

// All the saved values, by group: SAVED.markers.clusterRadius,
// SAVED.colors.colorPr, SAVED.sentences.eventClosed.
/** @type {Record<string, Record<string, any>>} */
export const SAVED = Object.fromEntries(
  SETTINGS_GROUPS.map(({ group, file }) => [group, FILES[file][group]]),
);
