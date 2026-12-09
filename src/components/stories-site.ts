// The state of the site, for a story of an island.
//
// The islands of the page (Organisations, YearTimeline, CategoryFilters,
// ZoomButtons, and MapCanvas with no props) read the signals of
// src/lib/state.js. They have no props for the year, the filters or the
// selection. A story of an island gives that state with useSiteState.
//
// The signals belong to the page, and the Storybook keeps one page for all
// stories. So such a story writes all of the state when it starts, and the
// story that follows it gets the start values back (storyShown, which
// .storybook/preview.js calls for each story). A story then starts as the
// site does.
//
// The Storybook mounts a story again each time a control changes. So the
// memory of the values that the story gave is in this module, with the id of
// the story, and not in the component.
import { batch } from "@preact/signals";
import {
  year,
  categories,
  query,
  selectedOrg,
  hoveredOrg,
  pinnedOrgs,
  mapBbox,
  highlights,
  zoomCommand,
} from "../lib/state.js";
import { YEAR_START } from "../lib/orgs.js";

/** The state that a story can give. A key that is not there has its start value. */
export type SiteState = {
  year?: number;
  /** the categories of the filter chips that are on (pr, ngo, io, special) */
  categories?: string[];
  /** the text of the name filter */
  query?: string;
  /** the open organisation (uniqueName); null: the list shows */
  selected?: string | null;
  /** the pinned organisations (uniqueName) */
  pinned?: string[];
  /**
   * The part of the map in view, as a lon/lat bbox [w, s, e, n]: the list
   * shows only the organisations in it. null: all of the map (a story with
   * no map). A map on the page writes its own view over this value.
   */
  view?: number[] | null;
};

// the values that the site starts with (src/lib/state.js)
const START: Required<SiteState> = {
  year: YEAR_START,
  categories: [],
  query: "",
  selected: null,
  pinned: [],
  view: null,
};

// one value of the state goes into its signal
const SIGNALS = {
  year,
  categories,
  query,
  selected: selectedOrg,
  pinned: pinnedOrgs,
  view: mapBbox,
} as const;
type Key = keyof typeof SIGNALS;
const KEYS = Object.keys(SIGNALS) as Key[];

const write = (state: Required<SiteState>, keys: Key[] = KEYS) =>
  batch(() => {
    for (const key of keys) SIGNALS[key].value = state[key];
  });

// What only the islands write: the row under the pointer, the highlight of
// the map and the last camera command. A story before this one can leave a
// value here. (The part of the map in view is in the state above: a map
// writes it, and a story with no map can give it.)
const clear = () =>
  batch(() => {
    hoveredOrg.value = null;
    highlights.value = {};
    zoomCommand.value = null;
  });

// the story that renders now, and the values that it gave last (as text: an
// array control gives a new array for the same content)
let shown: string | null = null;
let memory: { story: string | null; given: Record<Key, string> } | null = null;

/**
 * Tell this module which story renders now (.storybook/preview.js calls it
 * before each render of a story). When another story follows a story of an
 * island, the state of the site goes back to its start values.
 */
export function storyShown(id: string) {
  if (memory != null && memory.story !== id) {
    write(START);
    clear();
    memory = null;
  }
  shown = id;
}

/**
 * Give the state of the site to the islands of a story. Call it in the
 * component of the story that renders the islands, before them. It writes
 * the state in the render, so the first render of an island has it. After
 * that it writes only the values that a control of the story changed: a
 * change that an island makes (the year slider, a click on a row) stays,
 * also when a control changes another value.
 */
export function useSiteState(state: SiteState) {
  const given = Object.fromEntries(
    Object.entries(state).filter(([, value]) => value !== undefined),
  );
  const next: Required<SiteState> = { ...START, ...given };
  const now = Object.fromEntries(
    KEYS.map((key) => [key, JSON.stringify(next[key])]),
  ) as Record<Key, string>;
  const before = memory?.story === shown ? memory.given : null;
  if (before == null) {
    clear();
    write(next);
  } else {
    const changed = KEYS.filter((key) => before[key] !== now[key]);
    if (changed.length > 0) write(next, changed);
  }
  memory = { story: shown, given: now };
}
