import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useSignal } from "@preact/signals";
import ListControls, { type ListTab } from "./ListControls";

const meta = {
  title: "UI/ListControls",
  component: ListControls,
  // the width of the drawer
  decorators: [(Story) => <div class="max-w-[24.375rem]">{Story()}</div>],
  argTypes: {
    // wired to the story-local signals — hide the dead controls
    query: { table: { disable: true } },
    onQuery: { table: { disable: true } },
    tab: { table: { disable: true } },
    onTab: { table: { disable: true } },
  },
} satisfies Meta<typeof ListControls>;

export default meta;
type Story = StoryObj<typeof meta>;

// Bound to local signals so that the filter and the tabs work; the state
// stays in the story.
function Bound({
  heading,
  pinnedCount,
  startTab = "in-view",
  startQuery = "",
}: {
  heading?: string;
  pinnedCount: number;
  startTab?: ListTab;
  startQuery?: string;
}) {
  const query = useSignal(startQuery);
  const tab = useSignal<ListTab>(startTab);
  return (
    <ListControls
      heading={heading}
      pinnedCount={pinnedCount}
      query={query.value}
      onQuery={(next) => (query.value = next)}
      tab={tab.value}
      onTab={(next) => (tab.value = next)}
    />
  );
}

const base = { query: "", onQuery: () => {}, onTab: () => {} };

// The head of the list as on the site: no pins yet.
export const Interactive: Story = {
  args: { ...base, heading: "Showing", tab: "in-view", pinnedCount: 0 },
  render: (args) => (
    <Bound heading={args.heading} pinnedCount={args.pinnedCount} />
  ),
};

// three organisations are pinned, and the list shows only them
export const PinnedTab: Story = {
  args: { ...base, heading: "Showing", tab: "pinned", pinnedCount: 3 },
  render: (args) => (
    <Bound
      heading={args.heading}
      pinnedCount={args.pinnedCount}
      startTab="pinned"
    />
  ),
};

// a name in the filter
export const WithFilterText: Story = {
  args: { ...base, heading: "Showing", tab: "in-view", pinnedCount: 3 },
  render: (args) => (
    <Bound
      heading={args.heading}
      pinnedCount={args.pinnedCount}
      startQuery="Atlantis"
    />
  ),
};
