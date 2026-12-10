import type { Meta, StoryObj } from "@storybook/preact-vite";
import DismissChip from "./DismissChip";

// The chip gets its longest length from its group (.dismiss-chips,
// --chip-chars): the number of characters of the longest category label.
// 29 is the length of "Non-governmental Organisation".
const meta = {
  title: "UI/DismissChip",
  component: DismissChip,
  argTypes: {
    onDismiss: { table: { disable: true } },
    class: { table: { disable: true } },
  },
  render: (args) => (
    <div class="dismiss-chips" style={{ "--chip-chars": 29 }}>
      <DismissChip {...args} />
    </div>
  ),
} satisfies Meta<typeof DismissChip>;

export default meta;
type Story = StoryObj<typeof meta>;

// The name filter: only the X removes it. The chip starts at half of its
// longest length (grows), so it keeps its size for the first letters.
export const Filter: Story = {
  args: {
    text: "Filter: geneva",
    name: "Filter: geneva, remove",
    grows: true,
    onDismiss: () => {},
  },
};

// A long text: the chip is not longer than the longest category label, and
// the rest is an ellipsis. The tooltip and the name of the button have the
// full text.
export const LongText: Story = {
  args: {
    text: "Filter: international committee of the red cross",
    name: "Filter: international committee of the red cross, remove",
    grows: true,
    onDismiss: () => {},
  },
};

// the pins: one chip for all of them, as long as its label
export const Pins: Story = {
  args: { text: "Pins", name: "Pins, remove", onDismiss: () => {} },
};

// A small phone (the viewport of 320px): the chip gets shorter than its
// longest length, and stays inside the screen.
export const SmallPhone: Story = {
  ...LongText,
  globals: { viewport: { value: "mobile1", isRotated: false } },
};
