import type { Meta, StoryObj } from "@storybook/preact-vite";
import Button from "./Button";
import ZoomIcon from "./ZoomIcon";

const meta = {
  title: "UI/Button",
  component: Button,
  argTypes: {
    children: { control: "text" },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Simple: Story = {
  args: { children: "Click me" },
};

export const AsLink: Story = {
  args: {
    children: "Mapping Multilateral Geneva",
    href: "https://example.org",
  },
};

// the circle variant (Figma Round Button), as high as the controls on the
// map — compose .button-round in. It holds an icon, not a letter, and the
// icon has no name: the button gets its name from aria-label.
export const Round: Story = {
  args: {
    children: <ZoomIcon sign="plus" />,
    class: "button-round",
    "aria-label": "Zoom in",
  },
};

// The variant with an outline (Figma Button, outline=true), for an action in
// a list — compose .button-outline in. 32px high, as the tabs and the name
// filter. Here on the grey ground of a list.
export const Outline: Story = {
  args: { children: "Clear all pins", class: "button-outline" },
  decorators: [
    (Story) => (
      <div class="max-w-[24.375rem] bg-io-neutral-100 p-4">{Story()}</div>
    ),
  ],
};
