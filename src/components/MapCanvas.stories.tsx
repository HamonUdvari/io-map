import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useEffect } from "preact/hooks";
import { useSignal } from "@preact/signals";
import MapCanvas from "./MapCanvas";
import { YEAR_FIRST, YEAR_LAST } from "./Timeline";
import type { Highlight } from "../lib/highlight.js";
import { centerOn } from "../lib/state.js";
import { pointsIn, nameOf, YEAR_START } from "../lib/orgs.js";
import { compareNames } from "../lib/i18n.js";
import { CATEGORY_ORDER } from "../lib/categories.js";
import { useSiteState, type SiteState } from "./stories-site";
import {
  FOURTH_CATEGORY,
  LARGEST_GROUP,
  MOST_NEIGHBOURS,
  SAME_ADDRESS,
  STATUS_CASES,
  YEAR_FEWEST,
  YEAR_MOST,
} from "./stories-data";

type Args = SiteState & {
  /** how many organisations are in the highlight (the first ones by name) */
  highlighted?: number;
};

// The map alone, with the real markers: the basemap of the year, the
// clusters and the dots. The story gives the state of the site
// (stories-site.ts), and the map reads it as on the page. The basemap comes
// from the tile server, so the story needs the network.
//
// A click on a marker selects its organisation, and a click on the map takes
// the selection away, as on the site. There is no drawer here: the control
// `selected` does not follow.
function Bound({ highlighted = 0, ...state }: Args) {
  useSiteState(state);
  const year = state.year ?? YEAR_START;

  // the story gives the highlight to the map directly (on the site: the row
  // of a list under the pointer, and the pins while the tab "Pinned" shows)
  const highlight = useSignal<Highlight | null>(null);
  const ids: string[] = pointsIn(year)
    .sort((a: any, b: any) => compareNames(nameOf(a), nameOf(b)))
    .slice(0, highlighted)
    .map((d: any) => d.uniqueName);
  useEffect(() => {
    highlight.value = ids.length > 0 ? { source: "story", ids } : null;
  }, [ids.join("\n")]);

  // the map does not move to an organisation that a control selects: the
  // story sends the camera command that a click on a row of the list sends
  useEffect(() => {
    const point = pointsIn(year).find(
      (d: any) => d.uniqueName === state.selected,
    );
    if (point != null) centerOn([point.long, point.lat]);
  }, [state.selected, year]);

  return <MapCanvas highlight={highlight} />;
}

const meta = {
  title: "UI/MapCanvas",
  component: MapCanvas,
  parameters: { layout: "fullscreen" },
  argTypes: {
    year: {
      control: { type: "range", min: YEAR_FIRST, max: YEAR_LAST, step: 1 },
    },
    categories: { control: "inline-check", options: CATEGORY_ORDER },
    query: { control: "text" },
    selected: { control: "text" },
    pinned: { control: "object" },
    highlighted: { control: { type: "range", min: 0, max: 40, step: 1 } },
    // the signals: the story gives the state of the site in their place
    bbox: { table: { disable: true } },
    hovered: { table: { disable: true } },
    highlight: { table: { disable: true } },
    class: { table: { disable: true } },
  },
  render: (args) => <Bound {...args} />,
} satisfies Meta;

export default meta;
type Story = StoryObj<Args>;

const start: Args = {
  year: YEAR_START,
  categories: [],
  query: "",
  selected: null,
  pinned: [],
  highlighted: 0,
};

// The map in the year in which the site starts. Zoom and drag as on the
// site; the pointer on a marker shows its hover card.
export const Interactive: Story = {
  args: start,
};

// The year with the most organisations: the largest clusters.
export const MostOrganisations: Story = {
  args: { ...start, year: YEAR_MOST },
};

// The year with the fewest organisations, on the oldest basemap.
export const FewestOrganisations: Story = {
  args: { ...start, year: YEAR_FEWEST },
};

// One category: the chip "Graduate Institute" is on, and the map has one
// marker.
export const OneCategory: Story = {
  args: { ...start, categories: ["special"] },
};

// A selected organisation: its marker (or the cluster that holds it) is
// larger, solid, and has the thick light line. The map moves to it.
export const Selected: Story = {
  args: {
    ...start,
    selected: FOURTH_CATEGORY.name,
    year: FOURTH_CATEGORY.year,
  },
};

// Pinned organisations: each is a dot of its own with the thick light line,
// at each zoom level. A pinned organisation is never in a cluster, and the
// filters do not hide it: here the chip of another category is on.
export const Pinned: Story = {
  args: {
    ...start,
    categories: ["special"],
    pinned: [STATUS_CASES.present.name, MOST_NEIGHBOURS.name],
  },
};

// The highlight: the first organisations by name show in front of the veil.
// 0: no veil.
export const Veil: Story = {
  args: { ...start, highlighted: 5 },
};

// The largest group at one address (25 organisations in 1938). Zoom in: from
// the zoom level of the setting spreadAtZoom, the organisations of one
// address are a cloud of dots around their place.
export const LargestGroup: Story = {
  args: { ...start, year: LARGEST_GROUP.year, selected: SAME_ADDRESS.name },
};
