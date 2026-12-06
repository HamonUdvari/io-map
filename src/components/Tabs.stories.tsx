import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useArgs } from "storybook/preview-api";
import Tabs from "./Tabs";

const meta = {
  title: "UI/Tabs",
  component: Tabs,
  // the width of the list in the drawer, on the grey ground of a list head
  decorators: [
    (Story) => (
      <div class="max-w-[24.375rem] bg-io-neutral-100 p-4">{Story()}</div>
    ),
  ],
  argTypes: {
    onChange: { table: { disable: true } },
  },
  // a click selects a tab and changes the control "value", as on the site
  render: (args) => {
    const [, updateArgs] = useArgs();
    return <Tabs {...args} onChange={(value) => updateArgs({ value })} />;
  },
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

// The tabs of the list: the first one is selected. Click a tab, or put the
// focus on the group and use the arrow keys.
export const Interactive: Story = {
  args: {
    legend: "Showing",
    options: [
      { value: "in-view", label: "In view" },
      { value: "pinned", label: "Pinned (3)" },
    ],
    value: "in-view",
    onChange: () => {},
  },
};

// the second tab is selected
export const SecondSelected: Story = {
  args: { ...Interactive.args, value: "pinned" },
};

// The component takes more than two choices: each one gets the same width.
export const ThreeTabs: Story = {
  args: {
    legend: "Period",
    options: [
      { value: "day", label: "Day" },
      { value: "month", label: "Month" },
      { value: "year", label: "Year" },
    ],
    value: "month",
    onChange: () => {},
  },
};
