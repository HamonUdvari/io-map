// The settings that the team can change without a change of the code. This
// list says what each setting is. It drives three things: the fields of the
// CMS (src/lib/cms-config.js, issue #53), the tuning panel (?tune,
// src/lib/tuning-panel.js) and the check of the saved values
// (src/lib/settings-saved.js).
//
// The saved value of a setting is in a data file: group = the object in the
// file, key = the name of the field. The group says which file (`file`):
// - "settings": src/data/map-settings.json, the numbers, switches and colours;
// - "text": the words (labels and sentences), one file for each language:
//   src/data/text.en.json and src/data/text.fr.json (issue #76).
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
 * @property {string} [cmsHint] the hint with Markdown, for the CMS. The panel
 *   shows `hint` as a plain tooltip.
 * @property {"number" | "boolean" | "color" | "text"} type
 * @property {"int" | "float"} [valueType] for a number
 * @property {number} [min]
 * @property {number} [max]
 * @property {number} [step]
 * @property {string} [cssVar] the CSS custom property that holds the value
 * @property {string} [unit] the unit of the value in CSS ("px", "%")
 * @property {boolean} [optional] a text that can be empty
 * @property {string[]} [placeholders] a text: the placeholders it can have.
 *   A text can have braces only around these names.
 * @property {string} [dataValue] a region: its name in the dataset
 * @property {boolean} [multiline] a text of one or more sentences: the CMS
 *   gives it a field of several lines
 * @property {number} [maxLength] a text: the CMS counts the characters and
 *   refuses a longer text
 */

// The groups, in the order of the CMS and of the panel. `file`: the data file
// that holds the values of the group. `open`: the panel shows the group open
// at the start. `panel: false`: the group is not in the panel, and the address of the
// page cannot change its values (the many interface texts would make the panel
// too long, and their short keys are words that a page can use for its own
// parameters). The CMS changes them. `hint`: a text that the CMS shows at the
// top of the group, with Markdown.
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
  {
    group: "highlight",
    label: "Highlight (veil)",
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
  { group: "site", label: "Site", file: "settings", open: false, panel: false },
  {
    group: "meta",
    label: "Site information (browser tab, search engines, shared links)",
    file: "text",
    open: false,
    panel: false,
  },
  { group: "categories", label: "Categories", file: "text", open: false },
  {
    group: "navigation",
    label: "Header and About page",
    file: "text",
    open: false,
    panel: false,
  },
  {
    group: "list",
    label: "Filters and list",
    file: "text",
    open: false,
    panel: false,
  },
  {
    group: "map",
    label: "Map and year slider",
    file: "text",
    open: false,
    panel: false,
  },
  {
    group: "infobox",
    label: "Information box",
    file: "text",
    open: false,
    panel: false,
  },
  {
    group: "sentences",
    label: "Sentences of the infobox",
    file: "text",
    open: false,
    hint: 'Each field is one sentence of the information box. A label that starts with a value of the column `event` of the dataset (`addressChange`, `closed`): this value gives the sentence. A label that starts with "Site": the site makes the sentence from the rows, with no event value. A word in braces is a placeholder: keep it as it is.',
  },
  {
    group: "regions",
    label: "Regions",
    file: "text",
    open: false,
    panel: false,
  },
];

// The four categories, with the name that the CMS and the panel show for them.
// These names are fixed: the labels on the site are settings themselves (group
// "categories"). `suffix` makes the keys: colorPr, labelPr, shortPr.
// The first three colours are from the d3 scheme "Accent". The colour of the
// Graduate Institute is a choice of the team (7 Dec 2026): a light red.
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
    placeholders: [],
  })),
  ...CATEGORIES.map(({ suffix, name }) => ({
    group: "categories",
    key: `short${suffix}`,
    label: `${name}: short name`,
    hint: "The short name in brackets before the title of an organisation, as in [PR]. Empty: the title has no short name.",
    type: /** @type {const} */ ("text"),
    placeholders: [],
    optional: true,
  })),
];

// The sentences of the information box (src/lib/sentences.js): one text for
// each event of the timeline, for each status, and for the empty seat of a
// representation.
//
// The team must see which value of the dataset gives which sentence. So each
// sentence has a label and a source:
// - the label starts with the value of the column `event`, letter for letter
//   ("addressChange: with an address"), or with "Site" for a sentence that
//   the site makes from the rows, with no event value;
// - the source says the condition in terms of the data, in Markdown: a column
//   or a value of the sheet is inline code. It is the first part of the hint.
// A sentence can have placeholders in braces; the hint of the field lists
// them after the source.
//
// A link between two entries is one row of the sheet, and it gives two
// sentences: one in the box of the entry that has the row, and one in the
// box of the entry that `eventDetail` names.
const LINK_SENTENCES = [
  ["succeeds", "eventSucceeds", "eventSucceededBy"],
  ["splitFrom", "eventSplitFrom", "eventSplitInto"],
  ["mergedFrom", "eventMergedFrom", "eventMergedInto"],
  ["absorbed", "eventAbsorbed", "eventAbsorbedBy"],
].flatMap(([value, onThisEntry, onTheEntryBefore]) => [
  [
    onThisEntry,
    `${value}: on this entry`,
    `Data: \`event\` = \`${value}\` on a row of this entry. \`eventDetail\` names the entry before.`,
  ],
  [
    onTheEntryBefore,
    `${value}: on the entry before`,
    `Data: the same row, with \`event\` = \`${value}\`. The box of the entry that \`eventDetail\` names shows this sentence.`,
  ],
]);

// the row "Status" of the box: the site makes its text from the rows
const status = (condition) => `Row "Status" of the box. ${condition}`;

/** @type {SettingField[]} */
const SENTENCE_FIELDS = [
  [
    "eventAddressChange",
    "addressChange: with an address",
    "Data: `event` = `addressChange`, and the row has an address.",
  ],
  [
    "eventAddressChangePlain",
    "addressChange: no address",
    "Data: `event` = `addressChange`, and the row has no address.",
  ],
  [
    "eventRepresentativeChange",
    "representativeChange: with a name",
    "Data: `event` = `representativeChange`, and `representativeName` has a name.",
  ],
  [
    "eventRepresentativeChangePlain",
    "representativeChange: no name",
    "Data: `event` = `representativeChange`, and `representativeName` is empty.",
  ],
  [
    "eventRepresentativeVacant",
    "representativeChange: vacant",
    "Data: `event` = `representativeChange`, and `representativeName` is `Vacant`.",
  ],
  [
    "eventNameChange",
    "nameChange: new name",
    "Data: `event` = `nameChange`, and the name differs from the name before.",
  ],
  [
    "eventNameChangePlain",
    "nameChange: same name",
    "Data: `event` = `nameChange`, and the name is the same as before.",
  ],
  ["eventEstablished", "established", "Data: `event` = `established`."],
  ["eventReopened", "reopened", "Data: `event` = `reopened`."],
  ["eventClosed", "closed", "Data: `event` = `closed`."],
  [
    "eventInformationUnavailable",
    "informationUnavailable",
    "Data: `event` = `informationUnavailable`.",
  ],
  ...LINK_SENTENCES,
  [
    "eventFirstYear",
    "Site: first year",
    "No event in the data. The site adds this line in the first year of an entry, when that year has no event and no note.",
  ],
  [
    "eventLastYear",
    "Site: last year",
    "No event in the data. The site adds this line in the last year of an entry, when that year has no event and no note.",
  ],
  [
    "eventOnlyYear",
    "Site: only year",
    "No event in the data. The site adds this line when an entry has rows for one year only, and that year has no event and no note.",
  ],
  [
    "statusPresent",
    "Site, status: present",
    status("The year has a row, and the organisation is on the map."),
  ],
  [
    "statusPresentNoAddress",
    "Site, status: present, no address",
    status("The year has a row, and the row has no address."),
  ],
  [
    "statusPresentNotOnMap",
    "Site, status: present, not on the map",
    status("The year has a row, and its address has no place on the map."),
  ],
  [
    "statusNotYet",
    "Site, status: not yet",
    status("The year is before the first row of the entry."),
  ],
  [
    "statusClosed",
    "Site, status: closed",
    status(
      "The last row before the year has `event` = `closed`, and no row follows.",
    ),
  ],
  [
    "statusClosedBack",
    "Site, status: closed, back later",
    status(
      "The last row before the year has `event` = `closed`, and a later year has a row.",
    ),
  ],
  [
    "statusEnded",
    "Site, status: ended in other entries",
    status(
      "The year is after the last row, and a link says that other entries follow this entry.",
    ),
  ],
  [
    "statusNoInformation",
    "Site, status: no information",
    status(
      "The year is after the last row, and that row does not have `event` = `closed`.",
    ),
  ],
  [
    "statusGap",
    "Site, status: gap in the sources",
    status("The year has no row, and it is between two years that have a row."),
  ],
  [
    "factRepresentativeVacant",
    "Site, fact: representative vacant",
    'Row "Representative" of the box. Data: `representativeName` is `Vacant`.',
  ],
].map(([key, label, source]) => {
  const placeholders = SENTENCES[key].map((name) => `{${name}}`);
  const can =
    placeholders.length > 0
      ? `The sentence can have: ${placeholders.join(", ")}.`
      : "The sentence has no placeholder.";
  return {
    group: "sentences",
    key,
    label,
    // the panel shows the hint as a plain tooltip: no marks of Markdown there
    hint: `${source.replaceAll("`", "")} ${can}`,
    cmsHint: `${source} ${can}`,
    type: "text",
    placeholders: SENTENCES[key],
  };
});

// The information about the site for the browser, for search engines and for
// shared links (issue #89). The page head writes it (src/components/Head.astro).
/** @type {SettingField[]} */
const META_FIELDS = [
  {
    key: "siteTitle",
    label: "Title of the site",
    hint: "The title in the header of the page, in the browser tab, in search results and in shared links.",
  },
  {
    key: "metaDescription",
    label: "Description of the site",
    hint: "One or two sentences, 160 characters at most. Search engines and shared links show it below the title.",
    multiline: true,
    maxLength: 160,
  },
  {
    key: "aboutPageTitle",
    label: "About page: title of the browser tab",
    hint: "The text can have: {title}.",
    placeholders: ["title"],
  },
  {
    key: "metaAboutDescription",
    label: "About page: description",
    hint: "As the description of the site, for the About page. Empty: the About page has the description of the site.",
    optional: true,
    multiline: true,
    maxLength: 160,
  },
  {
    key: "metaImageAlt",
    label: "Image of a shared link: what it shows",
    hint: "One sentence for a person who cannot see the image (the file share-image.png in Assets, “Site images”). Empty: no text.",
    optional: true,
    multiline: true,
  },
].map((field) => ({
  group: "meta",
  type: "text",
  placeholders: [],
  ...field,
}));

// the texts of the interface that are one or more full sentences
const LONG_TEXTS = new Set([
  "emptyViewText",
  "emptyMatchText",
  "emptyPinsText",
  "emptyPinsMatchText",
]);

// The texts of the interface: [group, key, where the text shows, the
// placeholders it can have]. Use them with t() (src/lib/i18n.js).
/** @type {SettingField[]} */
const UI_FIELDS = [
  [
    "navigation",
    "aboutOpen",
    "Title button on the map: name for screen readers",
    ["title"],
  ],
  [
    "navigation",
    "aboutClose",
    "Title button in the About layer: name for screen readers",
    ["title"],
  ],
  ["navigation", "aboutTitle", "About: heading for screen readers"],
  [
    "list",
    "filterLegend",
    "Category chips: name of the group for screen readers",
  ],
  ["list", "textFilter", "Name filter: text in the empty field"],
  ["list", "countOf", "Counts: text for screen readers", ["count", "total"]],
  ["list", "listTitle", "List: title"],
  ["list", "showing", "List: heading of the two tabs"],
  ["list", "inView", "List: tab of the organisations in the map view"],
  ["list", "pinned", "List: tab of the pinned organisations", ["count"]],
  [
    "list",
    "notOnMap",
    "Pinned row of an organisation that is not on the map",
    ["year"],
  ],
  ["list", "clearFilters", "Empty list: button that clears the filters"],
  [
    "list",
    "emptyViewTitle",
    "Empty list, tab “In view”, no result in the map view: title",
  ],
  [
    "list",
    "emptyViewText",
    "Empty list, tab “In view”, no result in the map view: text",
  ],
  [
    "list",
    "emptyMatchTitle",
    "Empty list, tab “In view”, no result on the map: title",
  ],
  [
    "list",
    "emptyMatchText",
    "Empty list, tab “In view”, no result on the map: text",
    ["year"],
  ],
  ["list", "emptyPinsTitle", "Empty list, tab “Pinned”: title"],
  ["list", "emptyPinsText", "Empty list, tab “Pinned”: text"],
  [
    "list",
    "emptyPinsMatchTitle",
    "Pinned organisations that the name filter hides: title",
  ],
  [
    "list",
    "emptyPinsMatchText",
    "Pinned organisations that the name filter hides: text",
  ],
  ["list", "clearPins", "List: button that removes all pins"],
  ["list", "chipFilter", "Chip that removes the name filter", ["text"]],
  ["list", "chipPins", "Chip that removes all pins", ["count"]],
  [
    "list",
    "chipRemove",
    "Chip that removes: name for screen readers",
    ["label"],
  ],
  [
    "list",
    "chipsLegend",
    "Chips that remove: name of the group for screen readers",
  ],
  ["list", "pin", "Pin button: name for screen readers", ["name"]],
  ["list", "panel", "Panel: name for screen readers"],
  ["list", "close", "Panel: close button, name for screen readers"],
  ["map", "zoomToResults", "Button that shows all results on the map"],
  ["map", "zoomIn", "Zoom button +: name for screen readers"],
  ["map", "zoomOut", "Zoom button −: name for screen readers"],
  [
    "map",
    "more",
    "Hover card of a marker: line for the rows that do not fit",
    ["count"],
  ],
  ["map", "year", "Year slider: name for screen readers"],
  [
    "map",
    "showMapIn",
    "Year in the timeline of an organisation: name for screen readers",
    ["year"],
  ],
  ["infobox", "factYear", "Fact: year"],
  ["infobox", "factStatus", "Fact: status"],
  ["infobox", "factCategory", "Fact: category"],
  ["infobox", "factRegion", "Fact: region"],
  ["infobox", "factAddress", "Fact: address"],
  [
    "infobox",
    "factLastAddress",
    "Fact: address from an earlier year",
    ["year"],
  ],
  ["infobox", "factBuilding", "Fact: building"],
  ["infobox", "factSources", "Fact: years in the sources"],
  ["infobox", "factRepresentative", "Fact: representative"],
  [
    "infobox",
    "factLastRepresentative",
    "Fact: representative from an earlier year",
    ["year"],
  ],
  ["infobox", "anchorsTitle", "Chips “In this infobox”: heading"],
  [
    "infobox",
    "anchorsLabel",
    "Chips “In this infobox”: name for screen readers",
  ],
  ["infobox", "anchorTop", "Chip: start of the box"],
  ["infobox", "anchorTimeline", "Chip: timeline"],
  ["infobox", "anchorNearest", "Chip: nearest organisations"],
  ["infobox", "anchorUrl", "Chip: link to the site of the organisation"],
  ["infobox", "timelineTitle", "Section title: timeline"],
  ["infobox", "nearestTitle", "Section title: nearest organisations"],
  [
    "infobox",
    "sameAddress",
    "Nearest organisations: distance of an organisation at the same address",
  ],
].map(([group, key, label, placeholders = []]) => ({
  group,
  key,
  label,
  hint:
    placeholders.length > 0
      ? `The text can have: ${placeholders.map((name) => `{${name}}`).join(", ")}.`
      : "",
  type: "text",
  placeholders,
  ...(LONG_TEXTS.has(key) && { multiline: true }),
}));

// The regions of the dataset (the column filterRegion), each with the name
// that the information box shows for it. A region of the data that is not
// here shows as it is in the data.
/** @type {SettingField[]} */
const REGION_FIELDS = [
  "Australia and New Zealand",
  "Caribbean",
  "Central America",
  "Central Asia",
  "Cross-Regional Members",
  "Cross-Regional Organisation",
  "Eastern Africa",
  "Eastern Asia",
  "Eastern Europe",
  "Melanesia",
  "Micronesia",
  "Middle Africa",
  "Northern Africa",
  "Northern America",
  "Northern Europe",
  "Polynesia",
  "South America",
  "South-eastern Asia",
  "Southern Africa",
  "Southern Asia",
  "Southern Europe",
  "Western Africa",
  "Western Asia",
  "Western Europe",
].map((dataValue) => ({
  group: "regions",
  // "South-eastern Asia" -> "regionSouthEasternAsia"
  key: `region${dataValue
    .split(/[^A-Za-z]+/)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join("")}`,
  label: dataValue,
  hint: "The name of this region in the information box.",
  type: "text",
  placeholders: [],
  dataValue,
}));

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
    key: "regroupFade",
    label: "Change of the groups: fade time",
    hint: "When a camera move ends at another zoom level, the groups of the markers change one time. The old and the new markers cross-fade in this time, in milliseconds. 0: no fade.",
    type: "number",
    valueType: "int",
    min: 0,
    max: 600,
    step: 10,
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
    hint: "How solid the fill of a marker is, in percent. A marker that is selected, or that the reader points at in the list, is always solid.",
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
    hint: "How solid the fill of a marker is while the pointer is on it, in percent.",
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
    key: "markerStrongOutline",
    label: "Marked marker: outline width",
    hint: "The width of the light line around a marker that is selected, pinned or in front of the veil, in px. It is thicker than the outline of the other markers.",
    type: "number",
    valueType: "float",
    min: 0,
    max: 6,
    step: 0.5,
    cssVar: "--marker-strong-outline-width",
    unit: "px",
  },
  // The highlight of the map (src/lib/highlight.js): a veil over the basemap
  // and the markers that are not in the highlight. Three values of its look,
  // then one switch for each source of the highlight.
  {
    group: "highlight",
    key: "veilOpacity",
    label: "Veil: strength",
    hint: "How much the veil hides the map and the other markers, in percent. 0: no veil.",
    type: "number",
    valueType: "int",
    min: 0,
    max: 90,
    step: 5,
    cssVar: "--veil-opacity",
    unit: "%",
  },
  {
    group: "highlight",
    key: "veilFade",
    label: "Veil: fade time",
    hint: "How long the veil takes to come and to go, in milliseconds. 0: no fade.",
    type: "number",
    valueType: "int",
    min: 0,
    max: 600,
    step: 10,
    cssVar: "--veil-fade",
    unit: "ms",
  },
  {
    group: "highlight",
    key: "veilDelay",
    label: "Veil: delay",
    hint: "How long a highlight must last before the veil comes, in milliseconds. A pointer that only crosses the list then shows no veil.",
    type: "number",
    valueType: "int",
    min: 0,
    max: 600,
    step: 10,
    cssVar: "--veil-delay",
    unit: "ms",
  },
  {
    group: "highlight",
    key: "veilListHover",
    label: "Veil for the row under the pointer",
    hint: "The organisation of the list row under the pointer shows in front of the veil. Off: its marker only gets its mark, with no veil.",
    type: "boolean",
  },
  {
    group: "highlight",
    key: "veilPins",
    label: "Veil for the pinned organisations",
    hint: "While the tab “Pinned” of the list shows, the pinned organisations show in front of the veil.",
    type: "boolean",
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
  {
    group: "site",
    key: "searchEngines",
    label: "Search engines can list the site",
    hint: "Off: each page asks search engines not to list it. Use this while the site is not ready for the public.",
    type: "boolean",
  },
  ...META_FIELDS,
  ...CATEGORY_FIELDS,
  ...UI_FIELDS,
  ...SENTENCE_FIELDS,
  ...REGION_FIELDS,
];
