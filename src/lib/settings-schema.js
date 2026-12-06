// The settings that the team can change without a change of the code. This
// list says what each setting is. It drives three things: the fields of the
// CMS (src/lib/cms-config.js, issue #53), the tuning panel (?tune,
// src/lib/tuning-panel.js) and the check of the saved values
// (src/lib/settings-saved.js).
//
// The saved value of a setting is in a data file: group = the object in the
// file, key = the name of the field. The group says which file (`file`):
// - "settings": src/data/map-settings.json, the numbers, switches and colours;
// - "text": src/data/text.en.json, the words (labels and sentences).
// A field with `cssVar` is a value of the stylesheet: the pages write it as
// that CSS custom property, with `unit` after the number
// (src/lib/settings-css.js).
//
// A key is also the name of the value in the address of the page
// (?clusterRadius=60), so each key occurs only once in the list.
import { SENTENCES } from "./sentences.js";

/**
 * @typedef {object} SettingField
 * @property {string} group
 * @property {string} key
 * @property {string} label the name in the CMS and in the panel
 * @property {string} hint one sentence that says what the value does
 * @property {"number" | "boolean" | "color" | "text"} type
 * @property {"int" | "float"} [valueType] for a number
 * @property {number} [min]
 * @property {number} [max]
 * @property {number} [step]
 * @property {string} [cssVar] the CSS custom property that holds the value
 * @property {string} [unit] the unit of the value in CSS ("px", "%")
 * @property {boolean} [optional] a text that can be empty
 * @property {string[]} [placeholders] a sentence: the placeholders it can have
 */

// The groups, in the order of the CMS and of the panel. `file`: the data file
// that holds the values of the group. `open`: the panel shows the group open
// at the start.
export const SETTINGS_GROUPS = [
  {
    group: "markers",
    label: "Clusters and dots",
    file: "settings",
    open: true,
  },
  {
    group: "markerStyle",
    label: "Marker style",
    file: "settings",
    open: false,
  },
  { group: "colors", label: "Category colours", file: "settings", open: false },
  {
    group: "nearest",
    label: "Nearest organisations",
    file: "settings",
    open: false,
  },
  { group: "basemap", label: "Basemap", file: "settings", open: false },
  { group: "categories", label: "Categories", file: "text", open: false },
  {
    group: "sentences",
    label: "Sentences of the infobox",
    file: "text",
    open: false,
  },
];

// The four categories, with the name that the CMS and the panel show for them.
// These names are fixed: the labels on the site are settings themselves (group
// "categories"). `suffix` makes the keys: colorPr, labelPr, shortPr.
// The first colours are from the d3 scheme "Accent". Its magenta is for the
// Graduate Institute: it shows as a dot on white and keeps dark text readable
// on a tinted information box.
const CATEGORIES = [
  { category: "pr", suffix: "Pr", name: "Permanent Representations" },
  { category: "ngo", suffix: "Ngo", name: "Non-governmental Organisations" },
  { category: "io", suffix: "Io", name: "International Organisations" },
  { category: "special", suffix: "Special", name: "Graduate Institute" },
];

// The words of each category: the label (filter chips, the category row of
// the information box) and the short name (in brackets before a title).
/** @type {SettingField[]} */
const CATEGORY_FIELDS = [
  ...CATEGORIES.map(({ suffix, name }) => ({
    group: "categories",
    key: `label${suffix}`,
    label: `${name}: label`,
    hint: "The name of this category on the filter chip and in the information box.",
    type: /** @type {const} */ ("text"),
  })),
  ...CATEGORIES.map(({ suffix, name }) => ({
    group: "categories",
    key: `short${suffix}`,
    label: `${name}: short name`,
    hint: "The short name in brackets before the title of an organisation, as in [PR]. Empty: the title has no short name.",
    type: /** @type {const} */ ("text"),
    optional: true,
  })),
];

// The sentences of the information box (src/lib/sentences.js): one text for
// each event of the timeline and for each status. A sentence can have
// placeholders in braces; the hint of the field lists them.
/** @type {SettingField[]} */
const SENTENCE_FIELDS = [
  ["eventAddressChange", "Event: new address"],
  ["eventAddressChangePlain", "Event: new address, not known"],
  ["eventRepresentativeChange", "Event: new representative"],
  ["eventRepresentativeChangePlain", "Event: new representative, no name"],
  ["eventRepresentativeVacant", "Event: seat vacant"],
  ["eventNameChange", "Event: new name"],
  ["eventNameChangePlain", "Event: new name, the same as before"],
  ["eventEstablished", "Event: established"],
  ["eventReopened", "Event: reopened"],
  ["eventClosed", "Event: closed"],
  ["eventInformationUnavailable", "Event: no address in the sources"],
  ["eventSucceeds", "Link: follows one entry"],
  ["eventSplitFrom", "Link: a part of an entry that split"],
  ["eventMergedFrom", "Link: a merger of entries"],
  ["eventAbsorbed", "Link: the entry takes in an entry"],
  ["eventSucceededBy", "Link: another entry follows"],
  ["eventSplitInto", "Link: the entry splits"],
  ["eventMergedInto", "Link: the entry goes into a merger"],
  ["eventAbsorbedBy", "Link: the entry goes into an entry that exists"],
  ["statusPresent", "Status: present"],
  ["statusPresentNoAddress", "Status: present, no address"],
  ["statusNotYet", "Status: not yet"],
  ["statusClosed", "Status: closed"],
  ["statusClosedBack", "Status: closed, back later"],
  ["statusEnded", "Status: ended in other entries"],
  ["statusNoInformation", "Status: no information"],
  ["statusGap", "Status: gap in the sources"],
].map(([key, label]) => {
  const placeholders = SENTENCES[key].map((name) => `{${name}}`);
  return {
    group: "sentences",
    key,
    label,
    hint:
      placeholders.length > 0
        ? `The sentence can have: ${placeholders.join(", ")}.`
        : "The sentence has no placeholder.",
    type: "text",
    placeholders: SENTENCES[key],
  };
});

/** @type {SettingField[]} */
export const SETTINGS_SCHEMA = [
  {
    group: "markers",
    key: "clusterRadius",
    label: "Cluster radius",
    hint: "How far apart organisations can be to join one cluster. Larger: fewer, bigger clusters.",
    type: "number",
    valueType: "int",
    min: 10,
    max: 120,
    step: 5,
  },
  {
    group: "markers",
    key: "clusterMinRadius",
    label: "Smallest cluster circle",
    hint: "The radius of the circle of a cluster of 2 organisations, in px.",
    type: "number",
    valueType: "int",
    min: 6,
    max: 30,
    step: 1,
  },
  {
    group: "markers",
    key: "clusterMaxRadius",
    label: "Largest cluster circle",
    hint: "The radius of the largest cluster circle, in px. About a quarter of the cluster radius fits without overlap.",
    type: "number",
    valueType: "int",
    min: 8,
    max: 40,
    step: 1,
  },
  {
    group: "markers",
    key: "clusterFullCount",
    label: "Count for the largest circle",
    hint: "A cluster with this number of organisations, or more, gets the largest circle. Smaller: the circles grow faster.",
    type: "number",
    valueType: "int",
    min: 5,
    max: 200,
    step: 5,
  },
  {
    group: "markers",
    key: "clusterMinPoints",
    label: "Smallest cluster",
    hint: "The number of organisations that is necessary to make a cluster.",
    type: "number",
    valueType: "int",
    min: 2,
    max: 10,
    step: 1,
  },
  {
    group: "markers",
    key: "spreadAtZoom",
    label: "Zoom level without clusters",
    hint: "From this zoom level, each organisation is its own dot.",
    type: "number",
    valueType: "int",
    min: 12,
    max: 18,
    step: 1,
  },
  {
    group: "markers",
    key: "clusterByCategory",
    label: "Clusters by category",
    hint: "One set of clusters for each category, so no cluster is grey. Without “Push markers apart”, clusters of different categories can overlap.",
    type: "boolean",
  },
  {
    group: "markers",
    key: "collide",
    label: "Push markers apart",
    hint: "Move the markers that overlap a little, until no two overlap.",
    type: "boolean",
  },
  {
    group: "markers",
    key: "collideGap",
    label: "Gap between markers",
    hint: "The smallest distance between two circles after the push, in px.",
    type: "number",
    valueType: "int",
    min: 0,
    max: 6,
    step: 1,
  },
  {
    group: "markers",
    key: "dotRadius",
    label: "Dot size",
    hint: "The radius of the dot of one organisation, in px.",
    type: "number",
    valueType: "int",
    min: 2,
    max: 12,
    step: 1,
  },
  {
    group: "markers",
    key: "jitterRadius",
    label: "Spread at one address",
    hint: "How far the dots of organisations with the same address start apart, in px. With the push on, the push decides the final distance.",
    type: "number",
    valueType: "int",
    min: 0,
    max: 30,
    step: 1,
  },
  {
    group: "markers",
    key: "tipMaxRows",
    label: "Rows in the hover card",
    hint: "The number of organisations that the hover card of a marker shows before “+ N more”.",
    type: "number",
    valueType: "int",
    min: 1,
    max: 30,
    step: 1,
  },
  {
    group: "markerStyle",
    key: "markerOutline",
    label: "Outline width",
    hint: "The width of the light line around each circle, in px.",
    type: "number",
    valueType: "float",
    min: 0,
    max: 4,
    step: 0.5,
    cssVar: "--marker-outline-width",
    unit: "px",
  },
  {
    group: "markerStyle",
    key: "markerOpacity",
    label: "Opacity",
    hint: "How solid the fill of a category marker is, in percent.",
    type: "number",
    valueType: "int",
    min: 10,
    max: 100,
    step: 5,
    cssVar: "--marker-opacity",
    unit: "%",
  },
  {
    group: "markerStyle",
    key: "markerHoverOpacity",
    label: "Opacity under the pointer",
    hint: "How solid the fill of a category marker is while the pointer is on it, in percent.",
    type: "number",
    valueType: "int",
    min: 10,
    max: 100,
    step: 5,
    cssVar: "--marker-hover-opacity",
    unit: "%",
  },
  {
    group: "markerStyle",
    key: "markerSelectedScale",
    label: "Selected marker: scale",
    hint: "How much larger the selected marker is. 1 is the normal size. The marker of a list row under the pointer uses the same value.",
    type: "number",
    valueType: "float",
    min: 1,
    max: 2,
    step: 0.05,
    cssVar: "--marker-selected-scale",
  },
  {
    group: "markerStyle",
    key: "markerSelectedRing",
    label: "Selected marker: ring width",
    hint: "The width of the dark ring around the selected marker, in px.",
    type: "number",
    valueType: "float",
    min: 0,
    max: 6,
    step: 0.5,
    cssVar: "--marker-selected-ring-width",
    unit: "px",
  },
  ...CATEGORIES.map(
    ({ category, suffix, name }) =>
      /** @type {SettingField} */ ({
        group: "colors",
        key: `color${suffix}`,
        label: name,
        hint: "The colour of this category: dots, clusters, filter chips, list dots and the tinted information box.",
        type: "color",
        cssVar: `--color-io-${category}-500`,
      }),
  ),
  {
    group: "nearest",
    key: "nearestRadius",
    label: "Radius",
    hint: "The list “Nearest organisations” shows the organisations within this distance, in metres.",
    type: "number",
    valueType: "int",
    min: 50,
    max: 2000,
    step: 50,
  },
  {
    group: "nearest",
    key: "nearestMax",
    label: "Longest list",
    hint: "The largest number of rows in the list “Nearest organisations”.",
    type: "number",
    valueType: "int",
    min: 5,
    max: 200,
    step: 5,
  },
  {
    group: "basemap",
    key: "lineTone",
    label: "Tone of the lines",
    hint: "How light the lines and the text of the map are: 0 is black, 1 is white.",
    type: "number",
    valueType: "float",
    min: 0,
    max: 1,
    step: 0.01,
  },
  {
    group: "basemap",
    key: "backgroundTone",
    label: "Tone of the background",
    hint: "How light the background of the map is: 0 is black, 1 is white.",
    type: "number",
    valueType: "float",
    min: 0,
    max: 1,
    step: 0.01,
  },
  ...CATEGORY_FIELDS,
  ...SENTENCE_FIELDS,
];
