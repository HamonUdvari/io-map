// Infobox data derivations: everything the InfoBox needs for one selected
// organisation, derived from the CSV rows (data layer untouched). Ported from
// the docs/infobox-content.html notebook: the "no"-aware content gate, the
// display-address-or-OSM fallback, and latest-row-at-year selection.
import {
  rows,
  pointsIn,
  filteredPoints,
  categoryKey,
  orgStateIn,
  orgNameIn,
  relationsOf,
  nameOf,
  noteOf,
  RELATION_EVENTS,
} from "./orgs.js";
import { categoryLabel, categoryShort } from "./categories.js";
import { SETTINGS } from "./settings.js";
import { fillSentence, sentenceText } from "./sentences.js";
import {
  t,
  localeTag,
  regionLabel,
  formatDistance,
  compareNames,
} from "./i18n.js";
import { haversineMeters } from "../../docs/lib/io-data.js";

// literal "no" is the sheet's explicit none placeholder
// a cell with only spaces has no content
const hasContent = (s) => {
  const text = String(s ?? "").trim();
  return Boolean(s) && text !== "" && text.toLowerCase() !== "no";
};

// the sheet's placeholder for an unknown address — not an address to show
const NO_ADDRESS = "informationunavailable";
const hasAddress = (s) =>
  hasContent(s) && String(s).trim().toLowerCase() !== NO_ADDRESS;

// the sheet writes "vacant" as the representative when the seat is empty: a
// state, not a name
const isVacant = (s) => String(s).trim().toLowerCase() === "vacant";

// one organisation's rows, oldest first (stable sort: same-year rows keep the
// sheet's chronological order)
const orgRows = (id) =>
  rows.filter((d) => d.uniqueName === id).sort((a, b) => a.year - b.year);

const addressOf = (row) =>
  hasAddress(row.addressInfoboxDisplay)
    ? row.addressInfoboxDisplay
    : row.addressOSM;

// The year in which an empty seat started: the first year of the run of
// "vacant" rows that ends at `row` (one of `history`). A row with no value
// does not end the run.
const vacantSince = (history, row) => {
  let since = row.year;
  for (let i = history.indexOf(row); i >= 0; i--) {
    const name = history[i].representativeName;
    if (!hasContent(name)) continue;
    if (!isVacant(name)) break;
    since = history[i].year;
  }
  return since;
};

// Header/meta content for one organisation (by uniqueName), as of `year`. A
// field falls back to the latest row that has a value, so a sparse row does
// not blank the meta block. The year of that row comes with the value
// (addressYear, representativeYear): the infobox says "last known" when the
// value is not from the viewed year.
// An empty seat is not a name (issue #65). `representative` is then a
// sentence with the year in which the seat became empty. `representativeVacant`
// is then true, and the infobox does not say "last known".
export function orgInfo(id, year) {
  const history = orgRows(id);
  if (history.length === 0) return null;
  const row = history.filter((d) => d.year <= year).at(-1) ?? history[0];
  const at = row.year;
  // the address must come from ONE row (the latest that has any address):
  // per-row display-or-OSM, like the notebook — mixing the latest display
  // address with a newer OSM-only change would show stale streets
  const addressRow = history
    .filter(
      (d) =>
        d.year <= at &&
        (hasAddress(d.addressInfoboxDisplay) || hasAddress(d.addressOSM)),
    )
    .at(-1);
  const address = addressRow ? addressOf(addressRow) : null;
  // a building belongs to an address: the latest one of the rows with this
  // address, not the building of an address before a move
  const buildingRow = history
    .filter(
      (d) =>
        d.year <= at &&
        address != null &&
        addressOf(d) === address &&
        hasContent(d.locationBuilding),
    )
    .at(-1);
  const representativeRow = history
    .filter((d) => d.year <= at && hasContent(d.representativeName))
    .at(-1);
  const representativeVacant =
    representativeRow != null && isVacant(representativeRow.representativeName);
  // One uniqueName can hold an organisation and the one before it (the GATT,
  // then the WTO), each with its description: the latest one up to the
  // described year. Before the first description: the first.
  const described = history.filter((d) => hasContent(d.description));
  const descriptionRow =
    described.filter((d) => d.year <= at).at(-1) ?? described[0];
  return {
    id,
    // the name carried in the described year, in the language of the page
    name: nameOf(row),
    nameFR: hasContent(row.nameFR) ? row.nameFR : null,
    // the label of the category, as on the filter chip; a value without a
    // category shows as it is in the data
    category: categoryLabel(categoryKey(row)) ?? row.filterCategory,
    key: categoryKey(row),
    // the short name of the category, a setting; null: the category has none
    prefix: categoryShort(categoryKey(row)),
    // The region is a column of its own (filterRegion). The box shows the
    // cell as a whole, in the row "Region": the name that the settings have
    // for this value in the language of the page, or the cell as it is.
    region: hasContent(row.filterRegion) ? regionLabel(row.filterRegion) : null,
    address,
    addressYear: addressRow ? addressRow.year : null,
    building: buildingRow ? buildingRow.locationBuilding : null,
    representative: representativeVacant
      ? sentence("factRepresentativeVacant", {
          year: vacantSince(history, representativeRow),
        })
      : (representativeRow?.representativeName ?? null),
    representativeYear: representativeRow ? representativeRow.year : null,
    representativeVacant,
    activity: `${history[0].year}–${history.at(-1).year}`,
    description: descriptionRow ? descriptionRow.description : null,
    at, // the year the meta actually describes (latest row <= viewed year)
    firstYear: history[0].year,
    history,
  };
}

// A sentence of the information box as plain text, from its template (the
// templates are settings: src/lib/sentences.js)
const sentence = (key, values) =>
  sentenceText(fillSentence(SETTINGS.sentences[key], values, localeTag()));

// The year in which an entry ended in other entries (issue #68): the first
// link to an entry after it, from its last year on. null: no such link.
const endYear = (id, last) => {
  const years = relationsOf(id)
    .after.filter((d) => d.year >= last)
    .map((d) => d.year);
  return years.length > 0 ? Math.min(...years) : null;
};

// Where the organisation stands in the viewed year: the "Status" row of the
// infobox ("show if currently closed or not"). `kind` is for styling, `label`
// the text. The text does not name the viewed year: the row "Year" does. A
// year in the text is a year of the timeline, and the infobox links it.
// Follows the map's presence rule (orgs.js orgStateIn).
// The status is about the viewed year only. It does not name other entries:
// the timeline has the links to the entries before and after (issue #68).
/**
 * @param {string} id uniqueName
 * @param {number} year
 * @returns {{kind: "present" | "present-no-address" | "present-not-on-map" | "not-yet" | "closed" | "ended" | "no-information" | "gap", label: string, year: number, first: number, last: number} | null}
 */
export function orgStatus(id, year) {
  const history = orgRows(id);
  if (history.length === 0) return null;
  const first = history[0].year;
  const last = history.at(-1).year;
  const base = { year, first, last };
  const state = orgStateIn(id, year);
  if (state != null) {
    // the same test as the address row of the infobox (orgInfo): the row
    // of the viewed year has an address text, for the map or for display
    const located =
      hasAddress(state.addressInfoboxDisplay) || hasAddress(state.addressOSM);
    if (!located) {
      return {
        ...base,
        kind: "present-no-address",
        label: sentence("statusPresentNoAddress"),
      };
    }
    // An address is not always a place on the map (issue #59): a post office
    // box, or an address without coordinates. The map then has no marker for
    // the organisation, and the status says so. The same test as the list of
    // the nearest organisations (nearestTo): a point in the year.
    const onMap = pointsIn(year).some((d) => d.uniqueName === id);
    return {
      ...base,
      kind: onMap ? "present" : "present-not-on-map",
      label: sentence(onMap ? "statusPresent" : "statusPresentNotOnMap"),
    };
  }
  if (year < first) {
    return {
      ...base,
      kind: "not-yet",
      label: sentence("statusNotYet", { first }),
    };
  }
  const before = history.filter((d) => d.year <= year).at(-1);
  const after = history.find((d) => d.year > year) ?? null;
  // the entry ended in other entries: one sentence for a merger, a split and
  // a succession. Its year is the year of the last entry of the timeline.
  const end = after == null ? endYear(id, last) : null;
  if (end != null && year >= end) {
    return {
      ...base,
      kind: "ended",
      label: sentence("statusEnded", { year: end }),
    };
  }
  if (before.event === "closed") {
    return {
      ...base,
      kind: "closed",
      label:
        after != null
          ? sentence("statusClosedBack", {
              year: before.year,
              back: after.year,
            })
          : sentence("statusClosed", { year: before.year }),
    };
  }
  if (after == null) {
    return {
      ...base,
      kind: "no-information",
      label: sentence("statusNoInformation", { year: before.year }),
    };
  }
  return {
    ...base,
    kind: "gap",
    label: sentence("statusGap", { before: before.year, after: after.year }),
  };
}

// Humanized event titles (clients: "shouldn't read like a database"), from
// the templates of the settings. An unknown event string falls through as it
// is (the sheet has free-text one-offs).
// `previous` is the organisation's row before this one, if any.
const eventTitle = (row, previous) => {
  switch (row.event) {
    case "addressChange":
      return hasContent(addressOf(row))
        ? sentence("eventAddressChange", { address: addressOf(row) })
        : sentence("eventAddressChangePlain");
    case "representativeChange":
      // the sheet records a vacated seat as a representativeChange to "vacant"
      if (isVacant(row.representativeName))
        return sentence("eventRepresentativeVacant");
      return hasContent(row.representativeName)
        ? sentence("eventRepresentativeChange", {
            representative: row.representativeName,
          })
        : sentence("eventRepresentativeChangePlain");
    case "nameChange":
      // the names in the language of the page: the sentence shows the new
      // name only when the name that the page shows is a new one
      return previous != null && nameOf(previous) !== nameOf(row)
        ? sentence("eventNameChange", { name: nameOf(row) })
        : sentence("eventNameChangePlain");
    case "established":
      return sentence("eventEstablished");
    case "reopened":
      return sentence("eventReopened");
    case "closed":
      return sentence("eventClosed");
    case "informationUnavailable":
      return sentence("eventInformationUnavailable");
    default:
      return row.event;
  }
};

// The sentence of a relation event (issue #68), for the entry that has the
// event on its rows, and for the entry on the other side of the link.
const RELATION_SENTENCE = {
  succeeds: "eventSucceeds",
  splitFrom: "eventSplitFrom",
  mergedFrom: "eventMergedFrom",
  absorbed: "eventAbsorbed",
};
const OPPOSITE_SENTENCE = {
  succeeds: "eventSucceededBy",
  splitFrom: "eventSplitInto",
  mergedFrom: "eventMergedInto",
  absorbed: "eventAbsorbedBy",
};

// One event of the timeline for the links of one kind: "Split into A and B".
// `parts` is the title in pieces: text, and each other entry with its
// identifier, so that its name can be a link. The name is the name that the
// other entry has in the year of the link.
const relationEvent = (key, links) => {
  const names = links.map((d) => ({ id: d.id, name: orgNameIn(d.id, d.year) }));
  const parts = fillSentence(SETTINGS.sentences[key], { names }, localeTag());
  // the notes of the rows that have the links (the entry on the other side
  // of a link has no row for it, so no note)
  const notes = [...new Set(links.map((d) => d.note).filter(hasContent))];
  return {
    title: sentenceText(parts),
    parts,
    note: notes.length > 0 ? notes.join(" ") : null,
  };
};

// links -> [[key, links]] with one list for each value of `keyOf`, in the
// order of the first link of each list
const groupLinks = (links, keyOf) => {
  const lists = new Map();
  for (const link of links) {
    const key = keyOf(link);
    if (!lists.has(key)) lists.set(key, []);
    lists.get(key).push(link);
  }
  return [...lists.values()];
};

// The timeline, regrouped by year: same-year rows merge under one heading
// (e.g. Afghanistan 1983: address + representative change). Rows without an
// event still appear when they carry a note — the "first mention" case.
//
// The links to other entries are events of the timeline, too (issue #68):
// - the entries before this one: in the year of their row, first in that year
//   ("Formed by the merger of A and B");
// - the entries after it: while this entry goes on, in the year of the link.
//   The links from its last year on are its end: one event for each kind, in
//   the first of these years ("Split into A and B").
//
// The first and the last year of the entry in the sources are in the
// timeline, too. Many entries have no event and no note in any row: their
// rows say only that the entry was there. Without these two years their
// timeline is empty, and the reader cannot know if data is missing or if
// something failed.
// - "First year in the sources": the first year, when it has no event;
// - "Last year in the sources": the last year, when it has no event;
// - "Only year in the sources": an entry of one year, when it has no event.
// A year that has an event (or a note, or a link to another entry) is in
// the timeline already: it gets no such line.
export function eventGroups(history) {
  const groups = [];
  // the last row of an EARLIER year: a row of the same year (an address
  // change next to a name change) already has the new name
  let earlier = null;
  history.forEach((row, i) => {
    if (i > 0 && history[i - 1].year < row.year) earlier = history[i - 1];
    // a link is not the event of one row: two rows make one sentence (below)
    if (RELATION_EVENTS.includes(row.event)) return;
    const entry = {
      title: hasContent(row.event) ? eventTitle(row, earlier) : null,
      note: hasContent(noteOf(row)) ? noteOf(row) : null,
    };
    // yearly rows with nothing to TELL drop out: most rows only attest that
    // the organisation was there that year
    if (!entry.title && !entry.note) return;
    const group = groups.at(-1);
    if (group?.year === row.year) group.events.push(entry);
    else groups.push({ year: row.year, events: [entry] });
  });
  if (history.length === 0) return groups;

  // the group of a year, made when the timeline has no event in that year
  const groupOf = (year) => {
    let at = groups.findIndex((group) => group.year >= year);
    if (at === -1) at = groups.length;
    if (groups[at]?.year !== year) groups.splice(at, 0, { year, events: [] });
    return groups[at];
  };
  const byYearThenName = (a, b) => a.year - b.year || (a.id < b.id ? -1 : 1);
  const { before, after } = relationsOf(history[0].uniqueName);
  const last = history.at(-1).year;

  for (const links of groupLinks(before, (d) => `${d.year} ${d.event}`))
    groupOf(links[0].year).events.unshift(
      relationEvent(RELATION_SENTENCE[links[0].event], links),
    );
  const going = after.filter((d) => d.year < last).sort(byYearThenName);
  for (const links of groupLinks(going, (d) => `${d.year} ${d.event}`))
    groupOf(links[0].year).events.push(
      relationEvent(OPPOSITE_SENTENCE[links[0].event], links),
    );
  const end = after.filter((d) => d.year >= last).sort(byYearThenName);
  for (const links of groupLinks(end, (d) => d.event))
    groupOf(links[0].year).events.push(
      relationEvent(OPPOSITE_SENTENCE[links[0].event], links),
    );

  // the first and the last year in the sources, when they have no event
  // (see above)
  const first = history[0].year;
  const inTimeline = (year) => groups.some((group) => group.year === year);
  const mark = (year, key) => {
    if (!inTimeline(year))
      groupOf(year).events.push({ title: sentence(key), note: null });
  };
  if (first === last) mark(first, "eventOnlyYear");
  else {
    mark(first, "eventFirstYear");
    mark(last, "eventLastYear");
  }
  return groups;
}

// Nearest organisations for the table (Figma right-side info): the orgs
// within `radius` meters, nearest first, at most `max` of them. The quarter
// of the Place des Nations has more than 100 orgs within 500 m. When the
// neighbourhood is sparser than `min`: the `min` closest. `radius` and `max`
// are settings (group "nearest" in src/data/map-settings.json).
// The list follows the category chips, like the map. It does not follow the
// name filter: a name that found the org must not empty its neighbourhood.
// The selected org itself anchors from the unfiltered set, so the chips
// never orphan it. "same addr." under a metre.
/**
 * @param {string} id uniqueName
 * @param {number} year
 * @param {{cats?: string[], radius?: number, min?: number, max?: number}} [options]
 */
export function nearestTo(
  id,
  year,
  {
    cats = [],
    radius = SETTINGS.nearest.nearestRadius,
    min = 5,
    max = SETTINGS.nearest.nearestMax,
  } = {},
) {
  const self = pointsIn(year).find((d) => d.uniqueName === id);
  if (!self) return [];
  // distances from self only (O(n)) — io-data's nearestNeighbors builds the
  // full all-pairs map, too slow to run per render during a year drag
  // the neighbourhood ignores the pins: it answers "what is around", not
  // "which of my pinned organisations are around"
  const sorted = filteredPoints(year, cats, "", [])
    .filter((d) => d.uniqueName !== id)
    .map((point) => ({
      point,
      meters: haversineMeters(self.lat, self.long, point.lat, point.long),
    }))
    .sort(
      (a, b) =>
        a.meters - b.meters || compareNames(nameOf(a.point), nameOf(b.point)),
    );
  const within = sorted.filter((n) => n.meters <= radius);
  const kept =
    within.length >= min ? within.slice(0, max) : sorted.slice(0, min);
  return kept.map(({ point, meters }) => ({
    id: point.uniqueName,
    name: nameOf(point),
    category: categoryKey(point),
    right: meters < 1 ? t("sameAddress") : formatDistance(meters),
  }));
}
