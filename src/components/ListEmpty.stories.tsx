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
      options: ["in-view", "pinned", "pinned-filtered", null],
    },
    onZoomToResults: { table: { disable: true } },
    onClearFilters: { table: { disable: true } },
  },
} satisfies Meta<typeof ListEmpty>;

export default meta;
type Story = StoryObj<typeof meta>;

// The tab "In view" with no organisation in the map view: the note names
// the two buttons that follow it.
export const InView: Story = {
  args: { kind: "in-view" },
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
