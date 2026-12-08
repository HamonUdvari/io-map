import type { Meta, StoryObj } from "@storybook/preact-vite";
import ListEmpty from "./ListEmpty";

const meta = {
  title: "UI/ListEmpty",
  component: ListEmpty,
  // the width of the drawer
  decorators: [(Story) => <div class="max-w-[24.375rem]">{Story()}</div>],
  argTypes: {
    kind: {
      control: "select",
      options: ["in-view", "no-match", "pinned", "pinned-filtered", null],
    },
    onZoomToResults: { table: { disable: true } },
    onClearFilters: { table: { disable: true } },
  },
  // a filter is on, and the year is the one that the note "no-match" names
  args: { year: 2025, filtersOn: true },
} satisfies Meta<typeof ListEmpty>;

export default meta;
type Story = StoryObj<typeof meta>;

// The tab "In view" when organisations match the filters and none of them
// is in the map view: the note names the two buttons that follow it.
export const InView: Story = {
  args: { kind: "in-view" },
};

// The same note with no filter on: the user moved the map to a part with no
// organisation. "Clear all filters" has nothing to clear and does not show.
export const InViewNoFilter: Story = {
  args: { kind: "in-view", filtersOn: false },
};

// The tab "In view" when no organisation on the map matches the filters in
// the year (issue #106). The map has nothing to go to, so the button "Zoom
// to results" does not show. The note names the year: "Clear all filters"
// does not change it.
export const NoMatch: Story = {
  args: { kind: "no-match", year: 2026 },
};

// The tab "Pinned" with no pins: the note explains the pin.
export const Pinned: Story = {
  args: { kind: "pinned" },
};

// The tab "Pinned" when the name filter hides all the pinned organisations.
export const PinnedFiltered: Story = {
  args: { kind: "pinned-filtered" },
};

// A list with rows: the component is on the page, and it shows nothing.
export const WithRows: Story = {
  args: { kind: null },
};
