// The real dataset, shared by the site and Storybook: the committed v3 CSV parsed
// once at module load (vite inlines it at build time — ~5.5 MB raw, ~300 kB gzipped;
// switch to a fetch if bundle size ever matters).
//
// Data model (dataset of 24 Nov 2026):
// - `uniqueName` is the stable identifier of an organisation. `nameEN` is the name
//   it carries in a given year (it changes over time) — display only.
// - The sheet has one row for each year an organisation is attested, plus extra
//   same-year rows for changes (listed chronologically: the later row wins).
import csvText from "../../docs/data/io-map-v3.csv?raw";
import geocodeCache from "../../docs/data/geocode-v3.json";
import overridesText from "../../docs/data/geocode-overrides.csv?raw";
import { csvParse } from "d3";
import { joinGeocode } from "../../docs/lib/io-data.js";
import { CATEGORY_KEYS, CATEGORY_ORDER } from "./categories.js";
import { locale } from "./locale.js";

// The dataset has a French name (nameFR) for most rows and a French note
// (notesFR) for some. The French page shows them, and the English value where
// the row has no French one (issue #76). "no" is the placeholder of the sheet
// for "none".
const filled = (text) =>
  Boolean(text) && !["", "no"].includes(String(text).trim().toLowerCase());

/** The name of a row in the language of the page. */
export const nameOf = (d) =>
  locale.value === "fr" && filled(d.nameFR) ? d.nameFR : d.nameEN;

/** The note of a row in the language of the page. */
export const noteOf = (d) =>
  locale.value === "fr" && filled(d.notesFR) ? d.notesFR : d.notesEN;

// Presence rule knobs.
export const PRESENCE = {
  // An organisation is shown in a year without a row when a row exists at most
  // this many years before AND another row exists later (a hole in the sources,
  // not an ending). 0 = strictly the attested years. Client call — see issue #25.
  bridgeYears: 0,
};

// explicit typing (not d3.autoType: it would turn notes like "1953" into numbers
// and "1946-50" into dates)
export const rows = csvParse(csvText, (d) => ({ ...d, year: +d.year }));

// manual pin corrections win over the geocoder cache
const overrides = Object.fromEntries(
  csvParse(overridesText).map((d) => [
    d.addressOSM.trim(),
    { lat: +d.lat, lon: +d.lon },
  ]),
);
export const geoRows = joinGeocode(rows, { ...geocodeCache, ...overrides });

// uniqueName -> year -> the organisation's state that year (last row of the year)
function statesOf(rows) {
  const states = new Map();
  for (const d of rows) {
    if (!states.has(d.uniqueName)) states.set(d.uniqueName, new Map());
    states.get(d.uniqueName).set(d.year, d);
  }
  return states;
}
const statesByOrg = statesOf(geoRows);

// The years of the site come from the data (issue #115). The partners can
// give a new dataset with no change of the code: a year that the data has
// must show, and a year that it does not have must not be in the year slider.
// The two rules are functions of the rows, so that a test can give them
// other rows.

// A year of the data: a whole number from 1900 to the next calendar year.
// These are the limits of the upload check (scripts/lib/dataset-table.js). A
// row with another value does not move the slider: an empty cell reads as 0,
// and a data round on a computer of the team does not stop on a wrong year.
const isDataYear = (year) =>
  Number.isInteger(year) &&
  year >= 1900 &&
  year <= new Date().getFullYear() + 1;

/**
 * The range of the year slider: the first and the last year that have a row.
 * No row with a possible year is thus outside the slider, and the limits of
 * the data show. The upload check refuses a file in which a year between
 * these two has no row: one wrong row cannot make the slider long. With no
 * row: the present year.
 * @param {{year: number}[]} rows
 * @returns {{first: number, last: number}}
 */
export function yearRange(rows) {
  let first = Infinity;
  let last = -Infinity;
  for (const d of rows) {
    if (!isDataYear(d.year)) continue;
    if (d.year < first) first = d.year;
    if (d.year > last) last = d.year;
  }
  const now = new Date().getFullYear();
  return Number.isFinite(first) ? { first, last } : { first: now, last: now };
}

// A year is complete when it has this share of the present organisations of
// the year before, or more.
const COMPLETE_SHARE = 0.9;

/**
 * The year that the page shows at its load: the last year that is complete.
 * A year is complete when it has at least 90 % of the present organisations
 * of the year before. A new year can come in parts: 2026 came with no
 * international organisation, so it has 324 organisations after 379. The
 * page then still opens on a complete year. It goes to the new year by
 * itself when the rows of that year come.
 * The rule counts all organisations, not each category: one category has a
 * single organisation, and one row that is not there must not hold the page
 * on an old year. With no complete year: the last year.
 * @param {{year: number, uniqueName: string, event?: string}[]} rows
 * @returns {number}
 */
export function loadYear(rows) {
  const { first, last } = yearRange(rows);
  const states = statesOf(rows);
  const presentCount = (year) => {
    let count = 0;
    for (const ofOrg of states.values())
      if (stateIn(ofOrg, year) != null) count += 1;
    return count;
  };
  let count = presentCount(last);
  for (let year = last; year > first; year--) {
    const before = presentCount(year - 1);
    if (count >= COMPLETE_SHARE * before) return year;
    count = before;
  }
  return last;
}

/** The first and the last year of the year slider, and the year at the load.
 * They come from the rows that the site shows. */
export const { first: YEAR_FIRST, last: YEAR_LAST } = yearRange(geoRows);
export const YEAR_START = loadYear(geoRows);

// The state of one organisation in `year`, or null when it is not present:
// no row for the year (beyond the bridge), or the year's last row closes it.
function stateIn(states, year) {
  let state = states.get(year);
  if (state == null && PRESENCE.bridgeYears > 0) {
    let later = false;
    for (const y of states.keys()) if (y > year) later = true;
    for (let y = year - 1; later && y >= year - PRESENCE.bridgeYears; y--) {
      if (states.has(y)) {
        state = states.get(y);
        break;
      }
    }
  }
  return state == null || state.event === "closed" ? null : state;
}

// The state of one organisation (by uniqueName) in `year`; null = not present.
export function orgStateIn(id, year) {
  const states = statesByOrg.get(id);
  return states == null ? null : stateIn(states, year);
}

// Links between entries (issue #68). A relation event is on a row of the entry
// that follows, and `eventDetail` holds the uniqueName of ONE entry before it:
// 1993, Czech Republic, splitFrom, Czechoslovakia. A merger of two is two rows.
// `absorbed`: the entry takes in an entry and goes on under its own
// identifier (1990, Germany, absorbed, German Democratic Republic).
export const RELATION_EVENTS = [
  "succeeds",
  "splitFrom",
  "mergedFrom",
  "absorbed",
];

// uniqueName -> the links to the entries before it / after it. A link without
// an entry is left out: the check list of the data step shows it
// (docs/data/relations-check.csv).
const linksBefore = new Map();
const linksAfter = new Map();
const addLink = (map, id, link) => {
  if (!map.has(id)) map.set(id, []);
  map.get(id).push(link);
};
for (const d of rows) {
  if (!RELATION_EVENTS.includes(d.event)) continue;
  const other = (d.eventDetail ?? "").trim();
  if (other === d.uniqueName || !statesByOrg.has(other)) continue;
  // the note of the row belongs to the event: an exact date, for example
  addLink(linksBefore, d.uniqueName, {
    year: d.year,
    event: d.event,
    id: other,
    // read at the moment of use: the note follows the language
    get note() {
      return noteOf(d);
    },
  });
  addLink(linksAfter, other, {
    year: d.year,
    event: d.event,
    id: d.uniqueName,
  });
}

/**
 * The links of one entry. `before`: the entries that it follows (the events on
 * its own rows). `after`: the entries that follow it.
 * @param {string} id uniqueName
 * @returns {{before: {year: number, event: string, id: string}[], after: {year: number, event: string, id: string}[]}}
 */
export function relationsOf(id) {
  return { before: linksBefore.get(id) ?? [], after: linksAfter.get(id) ?? [] };
}

// The name that an entry has in `year`: the name of its last row up to that
// year, or of its first row before it starts.
export function orgNameIn(id, year) {
  const states = statesByOrg.get(id);
  if (states == null) return id;
  let best = null;
  let first = null;
  for (const [y, state] of states) {
    if (first == null || y < first.year) first = state;
    if (y <= year && (best == null || y > best.year)) best = state;
  }
  return nameOf(best ?? first);
}

// The year in which to show an entry that a link opens: `year` when the entry
// is present then, else the nearest year in which it is present (its last
// year for an entry that ended, its first year for one that comes later).
// `min` and `max` are the range of the year slider. null: never present.
export function nearestPresentYear(id, year, min = -Infinity, max = Infinity) {
  const states = statesByOrg.get(id);
  if (states == null) return null;
  // present in the viewed year: also in a year without a row of its own,
  // when the presence rule bridges a hole in the sources
  if (year >= min && year <= max && stateIn(states, year) != null) return year;
  let best = null;
  for (const y of states.keys()) {
    if (y < min || y > max || stateIn(states, y) == null) continue;
    if (best == null || Math.abs(y - year) < Math.abs(best - year)) best = y;
  }
  return best;
}

const presentByYear = new Map();

// One row (the state of the year) for each organisation present in `year`.
export function presentIn(year) {
  if (!presentByYear.has(year)) {
    const present = [];
    for (const states of statesByOrg.values()) {
      const state = stateIn(states, year);
      if (state != null) present.push(state);
    }
    presentByYear.set(year, present);
  }
  return presentByYear.get(year);
}

// Identifiers (uniqueName) of the organisations present in `year`.
export function organisationsIn(year) {
  return presentIn(year).map((d) => d.uniqueName);
}

// Present organisations with coordinates in `year` — the map's marker set.
// Organisations without a known address that year are present but have no point.
export function pointsIn(year) {
  return presentIn(year).filter((d) => d.lat != null && d.long != null);
}

// the keys, the order and the labels of the categories are in categories.js
export { CATEGORY_ORDER };

// filterCategory -> the filter-chip / marker key; null = categoryless
export function categoryKey(d) {
  return CATEGORY_KEYS[d.filterCategory] ?? null;
}

// Case- and accent-insensitive contains ("comite" matches "Comité").
const fold = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

// matches the name of the year in both languages, and the identifier (so a
// former or later name of the same organisation still finds it)
export function nameMatches(d, query) {
  const q = fold(query.trim());
  return (
    q === "" ||
    fold(d.nameEN).includes(q) ||
    fold(d.nameFR ?? "").includes(q) ||
    fold(d.uniqueName ?? "").includes(q)
  );
}

// The points the map shows: geocoded orgs of the year, narrowed by the
// category chips and the name filter (shared by markers, zoom-to-fit and the
// list). Pinned organisations show in addition: the filters do not hide them.
// `pins`: the pinned organisations (uniqueName); pass [] to ignore the pins.
// The caller gives them: this module does not read the state of the page,
// because the state takes its year at the load from this module (issue #115).
/**
 * @param {number} year
 * @param {string[]} cats
 * @param {string} query
 * @param {string[]} pins
 */
export function filteredPoints(year, cats, query, pins) {
  return pointsIn(year).filter(
    (d) =>
      pins.includes(d.uniqueName) ||
      ((cats.length === 0 || cats.includes(categoryKey(d))) &&
        nameMatches(d, query)),
  );
}
