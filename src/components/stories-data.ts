// The cases of the stories that come from the real dataset
// (docs/data/io-map-v3.csv): the organisations and the years that put the
// most load on a component. A story takes its case from here. So a change of
// a component shows with the longest text, the largest number and each state
// that the data has.
//
// There are two kinds of cases:
// - "Computed": this file finds the case in the data when a story loads. The
//   case stays right after a change of the dataset. The numbers in its
//   comment are those of the dataset of 24 November 2026.
// - "Found": a script found the case on 8 December 2026, because the search
//   costs too much for each load, or because it needs a browser. The comment
//   says how. Check these cases after a change of the dataset. The story
//   "UI/InfoBox, Status kinds" shows a warning for a status case that no
//   longer gives its status.
//
// A case is an organisation and a year, not a text: the story reads the
// text with the functions of the site (src/lib/org-info.js), in the language
// that the Storybook shows.
import { locale } from "../lib/locale.js";
import {
  rows,
  presentIn,
  pointsIn,
  categoryKey,
  nameOf,
  orgNameIn,
  relationsOf,
  RELATION_EVENTS,
} from "../lib/orgs.js";
import { CATEGORY_ORDER } from "../lib/categories.js";
import { SETTINGS_SCHEMA } from "../lib/settings-schema.js";
import { savedFor } from "../lib/settings-saved.js";
import { groupByCoordinate } from "../../docs/lib/io-data.js";
import { YEAR_FIRST, YEAR_LAST } from "./Timeline";

type Row = Record<string, any>;
const data: Row[] = rows;

/** One case: an organisation (its identifier, the column uniqueName) in a year. */
export type Case = { name: string; year: number };

/** A case for each language, when the extreme is not the same in the two. */
export type ByLanguage<T> = { en: T; fr: T };

/**
 * The case for the language that the Storybook shows now. Call it in a
 * render, so that the story follows the language switch.
 */
export const inLanguage = <T>(cases: ByLanguage<T>): T =>
  locale.value === "fr" ? cases.fr : cases.en;

// "no" is the placeholder of the sheet for "none", and
// "informationunavailable" is its placeholder for an address that is not
// known: they are not values
const filled = (text: unknown): text is string =>
  typeof text === "string" &&
  !["", "no", "informationunavailable"].includes(text.trim().toLowerCase());

// the first row with the largest value of `size`, as a case
const rowWithMost = (size: (row: Row) => number): Case => {
  let best = data[0];
  let most = size(best);
  for (const row of data) {
    const n = size(row);
    if (n > most) [best, most] = [row, n];
  }
  return { name: best.uniqueName, year: best.year };
};
// the number of characters of a column; a row with no value is never first
const lengthOf = (column: string) => (row: Row) =>
  filled(row[column]) ? row[column].length : -1;
const shortnessOf = (column: string) => (row: Row) =>
  filled(row[column]) ? -row[column].length : -Infinity;

/** The identifiers of all the organisations of the dataset. */
export const ORGANISATIONS: string[] = [
  ...new Set(data.map((row) => row.uniqueName as string)),
];

// The years of the year slider.
const YEARS = Array.from(
  { length: YEAR_LAST - YEAR_FIRST + 1 },
  (_, i) => YEAR_FIRST + i,
);
// the first year with the largest value of `size`
const yearWithMost = (size: (year: number) => number) =>
  YEARS.reduce((best, year) => (size(year) > size(best) ? year : best));

// ---------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------

// The longest name: the most characters in the column nameEN (137) and in
// the column nameFR (166). The two are not the same organisation. Computed.
export const LONGEST_NAME: ByLanguage<Case> = {
  en: rowWithMost(lengthOf("nameEN")),
  fr: rowWithMost(lengthOf("nameFR")),
};

// The shortest name: four letters in each language ("Chad", "Cuba").
// Computed.
export const SHORTEST_NAME: ByLanguage<Case> = {
  en: rowWithMost(shortnessOf("nameEN")),
  fr: rowWithMost(shortnessOf("nameFR")),
};

/**
 * A case as a row of a table (TableRow): the name of the organisation in the
 * year, in the language that the Storybook shows, and its category.
 */
export const tableRow = ({ name, year }: Case) => ({
  id: name,
  name: orgNameIn(name, year) as string,
  category: categoryKey(data.find((row) => row.uniqueName === name) ?? {}) as
    string | null,
});

/**
 * The rows of the dataset with the longest names in the language that the
 * Storybook shows, the longest first: one row for each name.
 */
export const longestNames = (count: number): Row[] => {
  const byName = new Map<string, Row>();
  for (const row of data)
    if (!byName.has(nameOf(row))) byName.set(nameOf(row), row);
  return [...byName.values()]
    .sort((a, b) => nameOf(b).length - nameOf(a).length)
    .slice(0, count);
};

// The title with the most lines in the header of the drawer on a phone: seven
// lines at a width of 390px, in English and in French. No title has more
// lines at that width. At 320px it has nine lines in English (the most is
// ten) and ten in French (the most is eleven). On the desktop panel it has
// five and six lines, the most there.
// The longest name is not the title with the most lines: the words decide
// where a line ends.
// Found: a script put each title of the dataset (the short name of the
// category and the name: 1'142 in English, 1'218 in French) into the header
// of the built site, at each width, and counted the lines.
export const TITLE_MOST_LINES: Case = {
  name: "Conference of Non-Governmental Organizations in Consultative Status with the United Nations Economic and Social Council (CONGO)",
  year: 1948,
};

// ---------------------------------------------------------------------------
// The timeline of the information box
// ---------------------------------------------------------------------------

// The most entries in a timeline: 57 (the next one has 52).
// Found: eventGroups() for each organisation.
export const MOST_TIMELINE_ENTRIES: Case = {
  name: "Quakers United Nations Office (QUNO)",
  year: 2026,
};

// A timeline with only the two lines that the site adds ("First year in the
// sources", "Last year in the sources"): no row of the organisation has an
// event or a note. 155 organisations are so. This one has the most years
// between the two lines (1947 to 2025).
// Found: eventGroups() for each organisation.
export const FIRST_AND_LAST_YEAR_ONLY: Case = {
  name: "United Nations Economic Commission for Europe",
  year: 2000,
};

// An organisation with one year in the sources: its timeline is the one line
// "Only year in the sources". 77 organisations are so. This one has square
// brackets in its name, as the short name of the category has before it.
// Found: eventGroups() for each organisation.
export const ONLY_YEAR: Case = {
  name: "High Commissioner for Refugees [Jewish and Other] Coming from Germany",
  year: 1933,
};

// The most events in one year of a timeline: three. Three organisations have
// such a year. In this one, the first event is a link to another entry.
// Found: eventGroups() for each organisation.
export const MOST_EVENTS_IN_A_YEAR: Case = { name: "Egypt", year: 1971 };

// The longest note of a row: 342 characters in the column notesEN and 620 in
// the column notesFR. The note is the text of an event of the timeline.
// Computed.
export const LONGEST_NOTE: ByLanguage<Case> = {
  en: rowWithMost(lengthOf("notesEN")),
  fr: rowWithMost(lengthOf("notesFR")),
};

// The longest piece of text with no space in a note: an address of a website
// of 130 characters (the column notesEN; six organisations have such a piece
// of 30 characters or more). A piece with no space cannot wrap between
// words: the timeline breaks it inside the piece. The case is for each
// language, because the French page shows the French note of a row when the
// row has one (noteOf in src/lib/orgs.js). Computed.
// (The longest such piece in a description has 57 characters. It is in the
// longest description: LONGEST_DESCRIPTION below.)
const longestPiece = (text: unknown) =>
  filled(text)
    ? Math.max(...text.split(/\s+/).map((piece: string) => piece.length))
    : -1;
export const LONGEST_UNBROKEN_NOTE: ByLanguage<Case> = {
  en: rowWithMost((row) => longestPiece(row.notesEN)),
  fr: rowWithMost((row) =>
    longestPiece(filled(row.notesFR) ? row.notesFR : row.notesEN),
  ),
};

// An entry of the timeline before the first year of the year slider: its
// year is plain text, not a button. The dataset has one row of 1919. The
// case is that organisation in the first year of the slider. Computed.
export const BEFORE_THE_SLIDER: Case = {
  name: (data.find((row) => row.year < YEAR_FIRST) ?? data[0]).uniqueName,
  year: YEAR_FIRST,
};

// ---------------------------------------------------------------------------
// Links between entries (mergers, splits, successions)
// ---------------------------------------------------------------------------

// The entry with the most links in one direction, with the year of its first
// link. "before": the entries that it follows. "after": the entries that
// follow it. With `event`: only the links of that kind.
const mostLinks = (direction: "before" | "after", event?: string): Case => {
  const linksOf = (id: string) =>
    relationsOf(id)[direction].filter(
      (link) => event == null || link.event === event,
    );
  const name = ORGANISATIONS.reduce((best, id) =>
    linksOf(id).length > linksOf(best).length ? id : best,
  );
  const years = linksOf(name).map((link) => link.year);
  return { name, year: years.length > 0 ? Math.min(...years) : YEAR_LAST };
};

// The entry that ended in the most other entries: five (four splits in three
// years, then one entry that continues it). The year is the year of the
// first split. Computed.
export const MOST_ENTRIES_AFTER: Case = mostLinks("after");

// The entry that the most other entries formed: a merger of three. The three
// names are long: the sentence of the event has 147 characters in English
// and 235 in French. Computed.
export const MOST_ENTRIES_BEFORE: Case = mostLinks("before");

// One entry for each kind of link (the column event): succeeds, splitFrom,
// mergedFrom, absorbed. Each is the entry with the most links of that kind
// on its rows, in the year of the link. Computed.
export const LINK_CASES: Record<string, Case> = Object.fromEntries(
  RELATION_EVENTS.map((event: string) => [event, mostLinks("before", event)]),
);

// ---------------------------------------------------------------------------
// Years and counts
// ---------------------------------------------------------------------------

// The year with the most organisations (2005: 434 present, 415 on the map)
// and the year with the fewest (1920: 20). Computed.
export const YEAR_MOST = yearWithMost((year) => presentIn(year).length);
export const YEAR_FEWEST = yearWithMost((year) => -presentIn(year).length);

/**
 * The numbers of the counts (CategoryCounts) for a year, as the list of the
 * site counts them with no filter and the whole map in view. For each
 * category, in the order of the categories: [on the map, present].
 */
export const countsIn = (year: number): [number, number][] =>
  CATEGORY_ORDER.map((key: string) => [
    pointsIn(year).filter((d: Row) => categoryKey(d) === key).length,
    presentIn(year).filter((d: Row) => categoryKey(d) === key).length,
  ]);

// The last year in which a category has no organisation: its row of the
// counts shows "0/0". In 2026 the dataset has no international organisation
// (2025 has 54). Computed.
export const YEAR_EMPTY_CATEGORY =
  YEARS.findLast((year) => countsIn(year).some(([, total]) => total === 0)) ??
  YEAR_FEWEST;

// The category that has no organisation on the map in that year ("io" in
// 2026). With its chip on, no organisation matches the filters. Computed.
// If a later dataset has no such category, this is the first category, and
// the story "No Match In A Category" then shows rows: the case is gone.
export const EMPTY_CATEGORY: string =
  CATEGORY_ORDER[
    Math.max(
      countsIn(YEAR_EMPTY_CATEGORY).findIndex(([onMap]) => onMap === 0),
      0,
    )
  ];

// A part of the map with no organisation in any year, as a lon/lat bbox
// [w, s, e, n]: a strip at the west of all the addresses of the dataset.
// With this part in view, the tab "In view" has no rows. Organisations that
// match the filters exist in the other parts of the map. Computed.
export const VIEW_WITH_NO_ORGANISATION: number[] = (() => {
  let west = Infinity;
  let south = Infinity;
  let north = -Infinity;
  for (const year of YEARS)
    for (const d of pointsIn(year) as Row[]) {
      west = Math.min(west, d.long);
      south = Math.min(south, d.lat);
      north = Math.max(north, d.lat);
    }
  return [west - 0.02, south, west - 0.01, north];
})();

// The largest number that a cluster of the map can show: all the
// organisations of one category on the map in one year (the map makes one
// set of clusters for each category). 208 organisations. Computed.
export const LARGEST_CLUSTER = Math.max(
  ...YEARS.flatMap((year) => countsIn(year).map(([onMap]) => onMap)),
);

// ---------------------------------------------------------------------------
// Places
// ---------------------------------------------------------------------------

// The largest group at one place of the map: 25 organisations at one
// address in 1938 (the Palais Wilson). The hover card of the marker shows
// eight rows and "+ 17 more". Computed.
export const LARGEST_GROUP: { year: number; members: Row[] } = (() => {
  let best = { year: YEAR_FIRST, members: [] as Row[] };
  for (const year of YEARS)
    for (const members of groupByCoordinate(pointsIn(year)).values())
      if (members.length > best.members.length) best = { year, members };
  return best;
})();

// The list "Nearest organisations" with the most rows at the same address
// ("same addr.", 24 of its rows): the first organisation of the largest
// group. Computed.
export const SAME_ADDRESS: Case = {
  name: LARGEST_GROUP.members[0]?.uniqueName ?? data[0].uniqueName,
  year: LARGEST_GROUP.year,
};

// The organisation with the most organisations near it: 124 within the
// radius of the list (500 m). The list shows the 50 nearest: it is at its
// largest length (the setting nearestMax).
// Found: the distances between all the points of each year.
export const MOST_NEIGHBOURS: Case = {
  name: "Handicap International",
  year: 2025,
};

// A list of nearest organisations that is empty has no case of its own: an
// organisation with no place on the map has no list (the status cases
// "addressNotKnown" and "notOnMap" below). An organisation on the map always
// has five rows or more: each year has more than five points.

// ---------------------------------------------------------------------------
// The status of an organisation in a year
// ---------------------------------------------------------------------------

// One case for each status that the information box can show (orgStatus in
// src/lib/org-info.js), and one for each of the two sentences of "closed".
// The numbers: how many times the status occurs for an organisation in a year
// of the slider, and for how many organisations.
// Found: orgStatus() for each organisation in each year.
export const STATUS_CASES = {
  // 24'757 times, 883 organisations
  present: { kind: "present", name: "Afghanistan", year: 2000 },
  // 590 times, 91 organisations: the row of the year has no address
  addressNotKnown: { kind: "present-no-address", name: "Spain", year: 1938 },
  // 254 times, 46 organisations: an address with no place on the map
  notOnMap: { kind: "present-not-on-map", name: "Bulgaria", year: 1954 },
  // 44'674 times, 869 organisations: a year before the first row
  notYet: { kind: "not-yet", name: "Afghanistan", year: 1930 },
  // 1'023 times for the two sentences of "closed", 48 organisations. This
  // one did not come back
  closed: { kind: "closed", name: "Benin", year: 2022 },
  // closed with a return: the longest such time (1939 to 1983, 44 years)
  closedAndBack: { kind: "closed", name: "Afghanistan", year: 1950 },
  // 1'202 times, 27 organisations: the entry ended in other entries
  ended: { kind: "ended", name: "Czechoslovakia", year: 2000 },
  // 21'187 times, 526 organisations. The longest such time: the last row
  // is of 1923, 103 years before the last year of the slider
  noInformation: {
    kind: "no-information",
    name: "Association Internationale pour la Lutte contre le Chomage",
    year: 2026,
  },
  // 1'436 times, 178 organisations. The longest gap: 1940 to 1996
  gap: { kind: "gap", name: "Estonia", year: 1970 },
} as const satisfies Record<string, Case & { kind: string }>;

// ---------------------------------------------------------------------------
// The representative, and the empty seat
// ---------------------------------------------------------------------------

// An empty seat (the sheet has "vacant" as the representative): the row
// "Representative" says since which year. 127 organisations have such rows.
// In the year of this case the row of the year has no value, and the
// information box uses the row of the year before.
// Found: orgInfo() for each organisation in each year.
export const VACANT_SEAT: Case = {
  name: "Central African Republic",
  year: 2005,
};

// The longest empty seat of an organisation that is in Geneva: 20 years
// ("vacant since 2006", in the last year of the slider).
// Found: orgInfo() and orgStatus() for each organisation in each year.
export const VACANT_LONGEST: Case = { name: "Eritrea", year: 2026 };

// An empty seat in a year in which the organisation is not in Geneva (it
// closed in that year and came back later): the information box leaves the
// row "Representative" out.
// Found: orgInfo() and orgStatus() for each organisation in each year.
export const VACANT_NOT_IN_GENEVA: Case = { name: "Bahrain", year: 2005 };

// ---------------------------------------------------------------------------
// The longest values of the facts
// ---------------------------------------------------------------------------

// The longest address that the information box shows: 62 characters (the
// column addressInfoboxDisplay, or addressOSM when that one is empty).
// Computed.
export const LONGEST_ADDRESS: Case = rowWithMost((row) =>
  filled(row.addressInfoboxDisplay)
    ? row.addressInfoboxDisplay.length
    : lengthOf("addressOSM")(row),
);

// The longest building: 96 characters (the column locationBuilding).
// Computed.
export const LONGEST_BUILDING: Case = rowWithMost(lengthOf("locationBuilding"));

// The longest value of the column representativeName: 316 characters. It is
// a list of names. The next longest value has 94 characters. Computed.
export const LONGEST_REPRESENTATIVE: Case = rowWithMost(
  lengthOf("representativeName"),
);

// The longest description (the text above the facts): 682 characters. 82
// organisations have a description. This one ends with an address of a
// website: 57 characters with no space, the only such piece in a
// description. Computed.
export const LONGEST_DESCRIPTION: Case = rowWithMost(lengthOf("description"));

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

// The fourth category (the Graduate Institute and its predecessors): it has
// no short name before the title, and no region. The case is its row of the
// latest year. Computed.
export const FOURTH_CATEGORY: Case = rowWithMost((row) =>
  categoryKey(row) === "special" ? row.year : -1,
);

// The region with the longest name (the column filterRegion; only the
// permanent representations have a region, and the dataset has 24 regions).
// The information box shows the name that the texts of the settings have
// for the value of the cell: "Cross-Regional Organisation" in English (27
// characters), "Australie et Nouvelle-Zélande" in French (29). The case is
// the first row of an organisation of that region. Computed.
const REGION_TEXT = new Map(
  SETTINGS_SCHEMA.filter((field) => field.dataValue != null).map((field) => [
    field.dataValue,
    field.key,
  ]),
);
// The names are the texts that the site shows in a language (savedFor: a
// French text that is missing or empty has the English text).
const regionLength =
  (names: Record<string, string> = {}) =>
  (row: Row) =>
    filled(row.filterRegion)
      ? (names[REGION_TEXT.get(row.filterRegion) ?? ""] ?? row.filterRegion)
          .length
      : -1;
export const LONGEST_REGION: ByLanguage<Case> = {
  en: rowWithMost(regionLength(savedFor("en").regions)),
  fr: rowWithMost(regionLength(savedFor("fr").regions)),
};
