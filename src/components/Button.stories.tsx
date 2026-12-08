import type { Meta, StoryObj } from "@storybook/preact-vite";
import Button from "./Button";
import ZoomIcon from "./ZoomIcon";
import { t } from "../lib/i18n.js";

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

// With an empty label, the stories "AsLink" and "Title" show the title of the
// site, in the language of the Storybook.
const withSiteTitle: Story["render"] = (args) => (
  <Button {...args}>{args.children || t("siteTitle")}</Button>
);

export const AsLink: Story = {
  args: { children: "", href: "https://example.org" },
  render: withSiteTitle,
};

// The title of the site — compose .button-title in. The space beside its
// text puts the text on the line of the text under the title: the timeline on
// a phone and a tablet, the drawer panel on desktop (wider there).
export const Title: Story = {
  args: { children: "", class: "button-title" },
  render: withSiteTitle,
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

// A label that needs two lines (a narrow phone, a larger text size of the
// reader): the button becomes higher, and the label stays in the centre.
// Here: "Zoom to results" in a box of 96px.
export const TwoLines: Story = {
  args: { children: "" },
  render: (args) => <Button {...args}>{t("zoomToResults")}</Button>,
  decorators: [(Story) => <div class="w-24">{Story()}</div>],
};

// The three looks of each variant, side by side: as a rule, under the
// pointer (a light tint), and while it is pressed (dark, with light text).
// The real states need a pointer. So the story puts the look of a state on a
// button with the utility of that state (control-tint and control-on in
// src/styles/global.css, the same ones that the states use).
export const States: Story = {
  args: { children: "" },
  render: () => {
    const variants = [
      { name: "Button", class: "", label: t("zoomToResults") },
      {
        name: "Round",
        class: "button-round",
        label: <ZoomIcon sign="plus" />,
        "aria-label": t("zoomIn"),
      },
      { name: "Outline", class: "button-outline", label: t("clearPins") },
    ];
    const looks = [
      { name: "As a rule", class: "" },
      { name: "Under the pointer", class: "control-tint" },
      { name: "Pressed", class: "control-on" },
    ];
    return (
      <table class="text-io-sm text-io-neutral-50">
        <thead>
          <tr>
            <th></th>
            {looks.map((look) => (
              <th class="p-2 font-normal" key={look.name}>
                {look.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {variants.map(({ name, label, class: variant, ...rest }) => (
            <tr key={name}>
              <th class="p-2 text-left font-normal">{name}</th>
              {looks.map((look) => (
                <td class="p-2 text-center" key={look.name}>
                  <Button class={`${variant} ${look.class}`} {...rest}>
                    {label}
                  </Button>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  },
};

// A button that cannot act now (issue #100). It has the state aria-disabled,
// so it keeps the keyboard focus, and a click does nothing. The label is in
// the muted grey; the pointer gives no tint, and a press is not dark.
export const Disabled: Story = {
  args: { children: "Zoom to results", disabled: true },
};

// The same state on a round button with an icon.
export const RoundDisabled: Story = {
  args: {
    children: <ZoomIcon sign="minus" />,
    class: "button-round",
    "aria-label": "Zoom out",
    disabled: true,
  },
};
