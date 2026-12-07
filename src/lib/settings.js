// The live values of the settings (src/lib/settings-schema.js).
//
// A value in the address of the page (?clusterRadius=60&colorPr=%23ff0000)
// replaces the saved one when the page loads. The tuning panel (?tune,
// src/lib/tuning-panel.js) changes values while the page is open.
import { batch, signal } from "@preact/signals";
import { locale, asLocale } from "./locale.js";
import { savedFor } from "./settings-saved.js";
import { SETTINGS_GROUPS, SETTINGS_SCHEMA } from "./settings-schema.js";

/** @typedef {import("./settings-schema.js").SettingField} SettingField */

// The values, by group. Read them at the moment of use
// (SETTINGS.markers.clusterRadius), not once at the start: they can change.
// A setting with `cssVar` is different: its live value is the CSS custom
// property of the page (getSetting), and the value here stays the saved one.
// The words (labels, sentences) are those of the language of the page.
export const SETTINGS = structuredClone(savedFor(locale.value));
// the same object, for the access by the group and the key of a field
/** @type {Record<string, Record<string, any>>} */
const byGroup = SETTINGS;

// +1 after each change of a value. Code that must run again after a change
// reads it: an effect or a component that reads .value runs again.
export const settingsVersion = signal(0);

// Any CSS colour as #rrggbb, the form that the colour control and the address
// use.
const toHex = (color) => {
  const ctx = document.createElement("canvas").getContext("2d");
  if (ctx == null) return color;
  ctx.fillStyle = color;
  return ctx.fillStyle;
};

/**
 * The current value of a setting.
 * @param {SettingField} field
 */
export function getSetting(field) {
  if (field.cssVar == null) return byGroup[field.group][field.key];
  const text = getComputedStyle(document.documentElement)
    .getPropertyValue(field.cssVar)
    .trim();
  return field.type === "color" ? toHex(text) : parseFloat(text);
}

/**
 * Give a setting a new value. A value in CSS shows immediately. For the
 * other values, settingsVersion gets 1 more.
 * @param {SettingField} field
 * @param {number | boolean | string} value
 */
export function setSetting(field, value) {
  if (field.cssVar != null) {
    document.documentElement.style.setProperty(
      field.cssVar,
      `${value}${field.unit ?? ""}`,
    );
    return;
  }
  byGroup[field.group][field.key] = value;
  settingsVersion.value += 1;
}

/**
 * Give a setting its saved value again.
 * @param {SettingField} field
 */
export function resetSetting(field) {
  if (field.cssVar != null) {
    document.documentElement.style.removeProperty(field.cssVar);
    return;
  }
  byGroup[field.group][field.key] = savedFor(locale.value)[field.group][
    field.key
  ];
  settingsVersion.value += 1;
}

/**
 * Change the language while the page is open: the words become the saved
 * ones of that language. The site does not use this (the other language is
 * another page); the Storybook has a language switch.
 * @param {string} language
 */
export function setLocale(language) {
  batch(() => {
    // peek(): the caller can be a render, and it must not subscribe to the
    // values that this function changes
    const next = asLocale(language);
    locale.value = next;
    const saved = savedFor(next);
    for (const { group, file } of SETTINGS_GROUPS)
      if (file === "text") byGroup[group] = structuredClone(saved[group]);
    settingsVersion.value = settingsVersion.peek() + 1;
  });
}

/**
 * The value of a setting from text. undefined: the text is not a value of
 * this setting. A number stays in the range of the setting, and it becomes a
 * whole number when the setting is one.
 * @param {SettingField} field
 * @param {string} text
 */
export function parseSetting(field, text) {
  if (field.type === "boolean") {
    if (text === "1" || text === "true") return true;
    if (text === "0" || text === "false") return false;
    return undefined;
  }
  if (field.type === "color")
    return /^#[0-9a-f]{6}$/i.test(text) ? text : undefined;
  // a label or a sentence: any text; an empty one only where the field
  // permits it
  if (field.type === "text")
    return text.trim() === "" && !field.optional ? undefined : text;
  if (text === "" || !isFinite(+text)) return undefined;
  const value = field.valueType === "int" ? Math.round(+text) : +text;
  return Math.min(
    field.max ?? Infinity,
    Math.max(field.min ?? -Infinity, value),
  );
}

// The values in the address of the page. Only for the groups of the tuning
// panel: the texts of the interface have short keys ("year", "close"), and a
// page can use such a word for a parameter of its own (/print/?year=1927).
if (typeof location !== "undefined") {
  const params = new URLSearchParams(location.search);
  const inPanel = new Set(
    SETTINGS_GROUPS.filter((g) => g.panel !== false).map((g) => g.group),
  );
  for (const field of SETTINGS_SCHEMA.filter((f) => inPanel.has(f.group))) {
    const text = params.get(field.key);
    if (text == null) continue;
    const value = parseSetting(field, text);
    if (value !== undefined) setSetting(field, value);
  }
}
