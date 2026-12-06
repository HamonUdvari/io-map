import type { Meta, StoryObj } from "@storybook/preact-vite";
import Aside from "./Aside";

const meta = {
  title: "UI/Aside",
  component: Aside,
  // the width of the list in the drawer, on the grey ground of a list
  decorators: [
    (Story) => (
      <div class="max-w-[24.375rem] bg-io-neutral-100 p-4">{Story()}</div>
    ),
  ],
  argTypes: {
    children: { control: "text" },
  },
} satisfies Meta<typeof Aside>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Interactive: Story = {
  args: {
    title: "Title of the note",
    children: "One or two sentences that explain what the user sees here.",
  },
};

// the note of the tab "Pinned" with no pins
export const AboutPins: Story = {
  args: {
    title: "No pinned organisations",
    children:
      "A pin keeps an organisation on the map and in this list, also when a filter hides it. To pin one, open it and press the pin button.",
  },
};
