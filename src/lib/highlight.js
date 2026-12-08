// The highlight of the map (the "veil"): some organisations show in front,
// and a veil covers the basemap and all other markers. The print export has
// the same idea for the Graduate Institute (the form "veil",
// src/lib/print-map.js).
//
// This file decides WHICH organisations the map shows in front. The map draws
// them (src/lib/markers.js), and the look of the veil is in
// src/styles/global.css (.map-veil).
//
// A part of the interface that wants a highlight is a "source". It gives its
// organisations with setHighlight (src/lib/state.js). Each source has a
// switch in the settings (group "highlight" of src/data/map-settings.json),
// so the team can try a source and stop it again. More than one source can
// have organisations at one time: the map shows one source, the first one of
// the list below that is on.
//
// A new source needs three things:
// 1. a line in HIGHLIGHT_SOURCES, at the place of its weight;
// 2. its switch: a field in src/lib/settings-schema.js (group "highlight")
//    and its value in src/data/map-settings.json;
// 3. the calls where the interface knows the organisations:
//    setHighlight("my-source", ids) and, when it ends, setHighlight("my-source").
import {
  computed,
  effect,
  highlights,
  hoveredOrg,
  setHighlight,
} from "./state.js";
import { SETTINGS, settingsVersion } from "./settings.js";

/**
 * @typedef {object} Highlight
 * @property {string} source the source that the map shows
 * @property {string[]} ids its organisations (uniqueName)
 */

// The sources, in the order of their weight. The first one that is on and
// has organisations is the one that the map shows.
// - "list-hover": the organisation of the row under the pointer, in the list
//   and in the lists of the information box. It is first: it is a direct act
//   of the reader, and it lasts only while the pointer is on the row.
// - "pins": the pinned organisations, while the tab "Pinned" of the list
//   shows (src/components/Organisations.tsx gives them).
/** @type {{source: string, setting: string}[]} */
export const HIGHLIGHT_SOURCES = [
  { source: "list-hover", setting: "veilListHover" },
  { source: "pins", setting: "veilPins" },
];

/**
 * The highlight for these organisations of the sources: the first source of
 * the list that is on and has organisations. null: no highlight.
 * @param {Record<string, string[]>} sets the organisations of each source
 * @param {Record<string, any>} [switches] the settings of the group "highlight"
 * @returns {Highlight | null}
 */
export function activeHighlight(sets, switches = SETTINGS.highlight) {
  for (const { source, setting } of HIGHLIGHT_SOURCES) {
    const ids = sets[source] ?? [];
    if (switches[setting] && ids.length > 0) return { source, ids };
  }
  return null;
}

// The highlight that the map shows now. It follows the sources and the
// settings (the tuning panel can switch a source while the page is open).
/** @type {import("@preact/signals").ReadonlySignal<Highlight | null>} */
export const highlight = computed(() => {
  void settingsVersion.value;
  return activeHighlight(highlights.value);
});

// The source "list-hover" follows hoveredOrg: the lists write that signal
// already, for the mark on the marker of a row. Only a pointer that can
// hover is a source: a finger has no hover, and a touch on a row (a tap, or
// a scroll of the list) must not put a veil on the map.
if (typeof matchMedia !== "undefined") {
  const canHover = matchMedia("(hover: hover)");
  effect(() => {
    const id = hoveredOrg.value;
    setHighlight("list-hover", id != null && canHover.matches ? [id] : []);
  });
}
