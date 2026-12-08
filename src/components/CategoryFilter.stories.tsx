import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useSignal } from "@preact/signals";
import CategoryFilter from "./CategoryFilter";
import { CATEGORY_ORDER } from "../lib/categories.js";

const meta = {
  title: "UI/CategoryFilter",
  component: CategoryFilter,
  argTypes: {
    // wired to the story-local signal, not the args — hide the dead controls
    selected: { table: { disable: true } },
    onToggle: { table: { disable: true } },
  },
} satisfies Meta<typeof CategoryFilter>;

export default meta;
type Story = StoryObj<typeof meta>;

// Filter-chip semantics: nothing selected = no filter (all data shown), so all
// pills start inactive; clicking marks a chip active and narrows the filter.
// `start`: the chips that are on when the story starts.
function Bound({ start = [] }: { start?: string[] }) {
  const selected = useSignal<string[]>(start);
  const toggle = (id: string) => {
    selected.value = selected.value.includes(id)
      ? selected.value.filter((c) => c !== id)
      : [...selected.value, id];
  };
  return <CategoryFilter selected={selected.value} onToggle={toggle} />;
}

export const Interactive: Story = {
  args: { selected: [], onToggle: () => {} },
  render: () => <Bound />,
};

// one chip is on: dark, with light text; its dot keeps the category colour
export const OneOn: Story = {
  ...Interactive,
  render: () => <Bound start={["ngo"]} />,
};

// all the chips are on
export const AllOn: Story = {
  ...Interactive,
  render: () => <Bound start={[...CATEGORY_ORDER]} />,
};

// A small phone (the viewport of 320px): the chips stay on one line, and the
// row scrolls sideways. It has no scrollbar: the chip that the edge cuts
// shows that there is more.
export const Phone: Story = {
  ...Interactive,
  render: () => <Bound start={["pr"]} />,
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

// The desktop layout in a box of 320px: the chips wrap, centred. The
// navigation does so when one line is too narrow for all the chips (long
// labels). Below the desktop width the row scrolls in place of this.
export const Wrapped: Story = {
  ...Interactive,
  render: () => <Bound start={["pr"]} />,
  decorators: [(Story) => <div class="w-80">{Story()}</div>],
};
