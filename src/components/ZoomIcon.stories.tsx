import type { Meta, StoryObj } from "@storybook/preact-vite";
import Button from "./Button";
import ZoomIcon from "./ZoomIcon";
import { t } from "../lib/i18n.js";

const meta = {
  title: "UI/ZoomIcon",
  component: ZoomIcon,
  argTypes: {
    sign: { control: "inline-radio", options: ["plus", "minus"] },
  },
  // the icon takes the colour of the text: light, on the ground of the map
  decorators: [
    (Story) => (
      <div class="background inline-block p-4 text-io-neutral-50">
        {Story()}
      </div>
    ),
  ],
} satisfies Meta<typeof ZoomIcon>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Plus: Story = {
  args: { sign: "plus" },
};

// the plus with one line less: the two signs have the same width
export const Minus: Story = {
  args: { sign: "minus" },
};

// The icon in its place: the round button of the zoom controls. The button
// puts the box of the icon in the centre of the circle, and its name is the
// name of the action.
export const InRoundButton: Story = {
  args: { sign: "plus" },
  render: (args) => (
    <Button
      class="button-round"
      aria-label={t(args.sign === "plus" ? "zoomIn" : "zoomOut")}
    >
      <ZoomIcon {...args} />
    </Button>
  ),
};
