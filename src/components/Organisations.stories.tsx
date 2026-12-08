import type { Meta, StoryObj } from "@storybook/preact-vite";
import Organisations from "./Organisations";
import { YEAR_FIRST, YEAR_LAST } from "./Timeline";
import { CATEGORY_ORDER } from "../lib/categories.js";
import { useSiteState, type SiteState } from "./stories-site";
import {
  inLanguage,
  EMPTY_CATEGORY,
  FOURTH_CATEGORY,
  LONGEST_NAME,
  MOST_NEIGHBOURS,
  MOST_TIMELINE_ENTRIES,
  STATUS_CASES,
  TITLE_MOST_LINES,
  VIEW_WITH_NO_ORGANISATION,
  YEAR_EMPTY_CATEGORY,
  YEAR_FEWEST,
  YEAR_MOST,
  type ByLanguage,
  type Case,
} from "./stories-data";

// The island of the drawer, as the site renders it: the list of the
// organisations, or the information box of the open one. It reads the state
// of the site (the year, the filters, the selection, the pins), so the story
// gives that state (stories-site.ts). All that the island does works here:
// the name filter, the tabs, the pins, a click on a row, the close cross, the
// links of the timeline.
//
// There is no map in these stories. The list thus shows all the
// organisations of the year that are on the map, as when the whole map is in
// view, and "Zoom to results" does nothing. A story can give the part of the
// map in view (`view`). The stories "Page/Site" have the map.
//
// The frame is that of the page: the drawer fills the second row of a grid
// as high as the window. On a phone and a tablet it is the bottom sheet (use
// the viewport of the toolbar); from the desktop width it is the panel.
function Bound(state: SiteState) {
  useSiteState(state);
  return (
    <div class="grid h-dvh grid-rows-[auto_1fr] overflow-clip">
      <div class="p-2 text-io-sm text-io-neutral-50">(the map)</div>
      <Organisations class="col-start-1 row-start-2" />
    </div>
  );
}

// the same, with a case for each language
function BoundCase({ cases }: { cases: ByLanguage<Case> }) {
  const { name, year } = inLanguage(cases);
  return <Bound selected={name} year={year} />;
}

const meta = {
  title: "UI/Organisations",
  component: Organisations,
  parameters: { layout: "fullscreen" },
  argTypes: {
    class: { table: { disable: true } },
    year: {
      control: { type: "range", min: YEAR_FIRST, max: YEAR_LAST, step: 1 },
    },
    categories: { control: "inline-check", options: CATEGORY_ORDER },
    query: { control: "text" },
    selected: { control: "text" },
    pinned: { control: "object" },
    view: { table: { disable: true } },
  },
  render: (args) => <Bound {...args} />,
} satisfies Meta;

export default meta;
type Story = StoryObj<SiteState>;

const phone = { viewport: { value: "mobile1", isRotated: false } };

// The list in the year in which the site starts. The controls give the
// state of the site: the year, the chips that are on, the text of the name
// filter, the open organisation (its identifier, the column uniqueName) and
// the pinned ones.
export const List: Story = {
  args: { year: 2025, categories: [], query: "", selected: null, pinned: [] },
};

// The year with the most organisations: the largest numbers of the counts,
// and the longest list.
export const MostOrganisations: Story = {
  args: { ...List.args, year: YEAR_MOST },
};

// The year with the fewest organisations: a short list, and a category
// with no organisation ("0/0").
export const FewestOrganisations: Story = {
  args: { ...List.args, year: YEAR_FEWEST },
};

// The last year in which a category has no organisation.
export const EmptyCategory: Story = {
  args: { ...List.args, year: YEAR_EMPTY_CATEGORY },
};

// One chip is on: the other categories show 0 of their total, and the list
// has the organisations of one category.
export const OneCategory: Story = {
  args: { ...List.args, categories: ["special"] },
};

// The map shows a part with no organisation, and organisations exist in its
// other parts. A category chip is on. The list shows the note and the two
// buttons that bring rows back. "Zoom to results" moves the map to the
// organisations that match the filters. There is no map here, so the button
// does nothing.
export const NoneInView: Story = {
  args: {
    ...List.args,
    categories: ["pr"],
    view: VIEW_WITH_NO_ORGANISATION,
  },
};

// The same part of the map with no filter on: "Clear all filters" has
// nothing to clear, so only "Zoom to results" shows.
export const NoneInViewNoFilter: Story = {
  args: { ...List.args, view: VIEW_WITH_NO_ORGANISATION },
};

// A name that matches nothing (issue #106): no organisation on the map
// matches the filters in the year. The map has nothing to go to, so "Zoom to
// results" does not show. The note names the year, and "Clear all filters"
// brings the rows back.
export const NoMatch: Story = {
  args: { ...List.args, query: "Atlantis" },
};

// The same note for a category chip: the chip of a category that has no
// organisation in the year (the international organisations in 2026).
export const NoMatchInACategory: Story = {
  args: {
    ...List.args,
    year: YEAR_EMPTY_CATEGORY,
    categories: [EMPTY_CATEGORY],
  },
};

// Four pinned organisations, and the tab "Pinned" (the story selects it).
// One of them ended before this year: it stays in the list, and its row says
// "not on the map in 2025". "Clear all pins" leads to the note about pins.
export const Pinned: Story = {
  args: {
    ...List.args,
    pinned: [
      STATUS_CASES.present.name,
      FOURTH_CATEGORY.name,
      MOST_NEIGHBOURS.name,
      STATUS_CASES.ended.name,
    ],
  },
  play: async ({ canvasElement }) => {
    canvasElement
      .querySelector<HTMLInputElement>('.tabs input[value="pinned"]')
      ?.click();
  },
};

// The tab "Pinned" with no pins: the note explains the pin.
export const NoPins: Story = {
  args: List.args,
  play: Pinned.play,
};

// The tab "Pinned" when the name filter hides all the pinned organisations:
// the note, and "Clear all filters", which brings them back. All the pins
// are present in this year: a pin that is not present stays as a row, also
// with a name filter, and the list would then have no note.
export const PinnedFiltered: Story = {
  args: {
    ...List.args,
    pinned: [
      STATUS_CASES.present.name,
      FOURTH_CATEGORY.name,
      MOST_NEIGHBOURS.name,
    ],
    query: "Atlantis",
  },
  play: Pinned.play,
};

// An open organisation: the title with the short name of its category, the
// pin, the close cross, and the information box on the colour of the
// category. The close cross goes back to the list.
export const OpenOrganisation: Story = {
  args: { ...List.args, ...asSelected(STATUS_CASES.present) },
};

// The open organisation is pinned: the pin in the header is on (dark).
export const OpenAndPinned: Story = {
  args: {
    ...OpenOrganisation.args,
    pinned: [STATUS_CASES.present.name],
  },
};

// The title with the most lines on a phone (seven at 390px, more at the
// 320px of this viewport). The pin and the cross stay at the top, and the
// closed sheet shows the whole title.
export const TitleWithMostLines: Story = {
  args: { ...List.args, ...asSelected(TITLE_MOST_LINES) },
  globals: phone,
};

// The longest name of the language that the Storybook shows.
export const LongestName: Story = {
  render: () => <BoundCase cases={LONGEST_NAME} />,
  globals: phone,
};

// The longest timeline (57 entries): the longest information box. The chips
// "In this infobox" stay in view while the box scrolls.
export const LongestInformationBox: Story = {
  args: { ...List.args, ...asSelected(MOST_TIMELINE_ENTRIES) },
};

// The fourth category: its colour, and no short name before the title.
export const FourthCategory: Story = {
  args: { ...List.args, ...asSelected(FOURTH_CATEGORY) },
};

// An organisation that is open in a year in which it is not in Geneva: the
// box stays, the status says where the organisation stands, and the list of
// the nearest organisations is not there.
export const OpenButNotPresent: Story = {
  args: { ...List.args, ...asSelected(STATUS_CASES.closedAndBack) },
};

// a case as the state of the site: the organisation is open in its year
function asSelected({ name, year }: Case): SiteState {
  return { selected: name, year };
}
