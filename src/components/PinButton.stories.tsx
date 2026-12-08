import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useArgs } from "storybook/preview-api";
import PinButton from "./PinButton";

const meta = {
  title: "UI/PinButton",
  component: PinButton,
  argTypes: {
    onToggle: { table: { disable: true } },
  },
  // a click changes the control "pinned", as on the site
  render: (args) => {
    const [, updateArgs] = useArgs();
    return (
      <PinButton
        {...args}
        class="size-8"
        onToggle={() => updateArgs({ pinned: !args.pinned })}
      />
    );
  },
} satisfies Meta<typeof PinButton>;

export default meta;
type Story = StoryObj<typeof meta>;

// not pinned: the outline (in a list row it shows on hover or focus)
export const Interactive: Story = {
  args: { pinned: false, name: "Afghanistan", onToggle: () => {} },
};

// pinned: filled
export const Pinned: Story = {
  args: { pinned: true, name: "Afghanistan", onToggle: () => {} },
};

// in a circle, as in the header of an open organisation
export const InCircle: Story = {
  args: { pinned: false, name: "Afghanistan", onToggle: () => {} },
  render: (args) => {
    const [, updateArgs] = useArgs();
    return (
      <PinButton
        {...args}
        class="drawer-pin"
        onToggle={() => updateArgs({ pinned: !args.pinned })}
      />
    );
  },
};

// in a circle and pinned: the circle is dark, as a selected tab
export const InCirclePinned: Story = {
  ...InCircle,
  args: { ...InCircle.args, pinned: true },
};
