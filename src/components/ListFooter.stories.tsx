import type { Meta, StoryObj } from "@storybook/preact-vite";
import ListFooter from "./ListFooter";

const meta = {
  title: "UI/ListFooter",
  component: ListFooter,
  // the width of the drawer
  decorators: [(Story) => <div class="max-w-[24.375rem]">{Story()}</div>],
  argTypes: {
    onClearPins: { table: { disable: true } },
  },
} satisfies Meta<typeof ListFooter>;

export default meta;
type Story = StoryObj<typeof meta>;

// the end of the pinned list: the button that removes all pins
export const Interactive: Story = {
  args: { onClearPins: () => {} },
};
