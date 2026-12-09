// Shared site state on @preact/signals-core — one reactive system for both sides:
// the vanilla d3 map subscribes with effect(), Preact components re-render
// automatically when they read .value (via @preact/signals).
// Re-exported from @preact/signals (not -core): importing state through here
// transitively installs the Preact render integration in every consumer and
// pins a single signals instance.
export { signal, computed, effect } from "@preact/signals";
import { signal } from "@preact/signals";
import { YEAR_FIRST, YEAR_LAST, YEAR_START } from "./orgs.js";

// The year that the map shows. It starts with the year at the load, which
// comes from the data (orgs.js, issue #115).
export const year = signal(YEAR_START);

// a value is a year of the year slider: a whole number in its range
const isYear = (value) =>
  Number.isInteger(value) && value >= YEAR_FIRST && value <= YEAR_LAST;

// Explicitly selected categories (filter chips). Empty = no filter = show
// everything — there is deliberately no hide-all state. Consumers apply:
// categories.value.length === 0 || categories.value.includes(c)
/** @type {import("@preact/signals").Signal<string[]>} */
export const categories = signal([]);

// Current map viewport as a lon/lat bbox [w, s, e, n]; null until the map
// first renders. Written (debounced) by MapCanvas, read by the org table.
/** @type {import("@preact/signals").Signal<number[] | null>} */
export const mapBbox = signal(null);

// Name filter text; "" = no filter. Matching is case- and accent-
// insensitive (orgs.js nameMatches) — applied by the table and the markers.
/** @type {import("@preact/signals").Signal<string>} */
export const query = signal("");

// Selected organisation (uniqueName, the dataset's stable identifier) — set by
// clicking a marker dot, cleared by clicking the map background. Non-null
// switches the drawer from the table to the infobox.
/** @type {import("@preact/signals").Signal<string | null>} */
export const selectedOrg = signal(null);

// Organisation under the pointer in a table view (uniqueName) — its marker (or
// the cluster containing it) echoes the hover on the map. Cleared when the
// pointer leaves the list.
/** @type {import("@preact/signals").Signal<string | null>} */
export const hoveredOrg = signal(null);

// Pinned organisations (uniqueName), no limit: the partners' "select several
// individual entries to compare them". A pinned organisation always shows on
// the map, in addition to the filtered ones: the category chips and the name
// filter do not hide it (orgs.js filteredPoints). It is its own dot with a
// dark ring and never goes into a cluster (markers.js).
/** @type {import("@preact/signals").Signal<string[]>} */
export const pinnedOrgs = signal([]);

export const togglePin = (id) =>
  (pinnedOrgs.value = pinnedOrgs.value.includes(id)
    ? pinnedOrgs.value.filter((p) => p !== id)
    : [...pinnedOrgs.value, id]);
export const clearPins = () => (pinnedOrgs.value = []);

// The highlight of the map (the "veil"): some organisations show in front,
// and a veil covers the basemap and all other markers. A part of the
// interface gives its organisations (uniqueName) under the name of a source:
//   setHighlight("pins", ids)   // these organisations
//   setHighlight("pins")        // none: the source has nothing to show
// The sources, their order and the switch of each one are in
// src/lib/highlight.js. That file decides which source the map shows.
// The source "list-hover" needs no call: it follows hoveredOrg.
/** @type {import("@preact/signals").Signal<Record<string, string[]>>} */
export const highlights = signal({});

/**
 * Give the organisations of one source of the highlight.
 * @param {string} source
 * @param {string[]} [ids]
 */
export function setHighlight(source, ids = []) {
  const now = highlights.peek()[source] ?? [];
  // the same organisations: no new value, so nothing draws again
  if (now.length === ids.length && now.every((id, i) => id === ids[i])) return;
  highlights.value = { ...highlights.peek(), [source]: [...ids] };
}

// The language link loads another page (issue #76). The reader keeps the
// year, the filters, the selection and the pins: a click on a link with
// data-keep-state saves them for this tab, and the next page takes them once.
// The identifiers are the same in all languages.
const KEPT = "io-map:state-for-next-page";
const kept = { year, categories, query, selectedOrg, pinnedOrgs };
if (typeof sessionStorage !== "undefined") {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEPT) ?? "null");
    sessionStorage.removeItem(KEPT);
    for (const [name, value] of Object.entries(saved ?? {})) {
      if (!(name in kept)) continue;
      // The saved year can be out of the range of this dataset, or not a
      // year: the page then keeps its year at the load.
      if (name === "year" && !isYear(value)) continue;
      kept[name].value = value;
    }
  } catch {
    // no storage, or a value that is not JSON: the page starts as usual
  }
  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest("a[data-keep-state]") == null) return;
    // A click with a modifier key or another button opens the link in a new
    // tab or window. This tab stays, so it must not save a state that it
    // would take at its next load.
    if (event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    try {
      sessionStorage.setItem(
        KEPT,
        JSON.stringify(
          Object.fromEntries(
            Object.entries(kept).map(([name, s]) => [name, s.value]),
          ),
        ),
      );
    } catch {
      // the storage is full or off: the next page starts as usual
    }
  });
}

// Map camera commands. UI-less for now: future buttons (and anything else)
// call zoomIn()/zoomOut()/zoomToFit()/centerOn(); MapCanvas executes against
// the map and consumes the command. "fit" frames every marker the map
// currently shows (year + category + name filters applied); "center" pans
// to a lon/lat at the current zoom (e.g. a table-row selection).
/** @type {import("@preact/signals").Signal<{action: "in" | "out" | "fit"} | {action: "center", center: number[]} | null>} */
export const zoomCommand = signal(null);

export const zoomIn = () => (zoomCommand.value = { action: "in" });
export const zoomOut = () => (zoomCommand.value = { action: "out" });
export const zoomToFit = () => (zoomCommand.value = { action: "fit" });
export const centerOn = (center) =>
  (zoomCommand.value = { action: "center", center });

// What a camera command can do now. A value is false when the command cannot
// change the view. MapCanvas writes it, from the limits that the map uses at
// that moment. The zoom buttons read it: a button whose command does nothing
// is not active.
// - in: the camera is not at the deepest zoom level
// - out: the camera is not at the zoom-out stop
// - fit: "Zoom to results" has another view to go to
// The keys are the actions of zoomCommand. All are false while no map is on
// the page (also for the short time before the map of the site is ready): a
// command does nothing then.
/** @type {import("@preact/signals").Signal<{in: boolean, out: boolean, fit: boolean}>} */
export const cameraCan = signal({ in: false, out: false, fit: false });
