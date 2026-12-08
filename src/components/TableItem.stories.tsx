import type { Meta, StoryObj } from "@storybook/preact-vite";
import TableItem from "./TableItem";
import { CATEGORY_ORDER, categoryLabel } from "../lib/categories.js";
import { t } from "../lib/i18n.js";
import {
  inLanguage,
  tableRow,
  LONGEST_NAME,
  SHORTEST_NAME,
  STATUS_CASES,
} from "./stories-data";

const meta = {
  title: "UI/TableItem",
  component: TableItem,
  // a drawer-width list, so wrapping and striping read like on the site
  decorators: [
    (Story) => <ul class="table-list max-w-[24.375rem]">{Story()}</ul>,
  ],
  argTypes: {
    category: {
      control: "select",
      options: ["pr", "ngo", "io", "special", undefined],
    },
  },
} satisfies Meta<typeof TableItem>;

export default meta;
type Story = StoryObj<typeof meta>;

// A story that renders its row from the dataset: the args are not in use,
// so the story shows no controls.
const fromData = { name: "" };
const noControls = { controls: { disable: true } };

export const Interactive: Story = {
  args: {
    name: "Agency of Cultural and Technical Cooperation (ACCT)",
    category: "pr",
    right: "100 m",
  },
};

// With a pin button: on a device with a pointer it shows on hover or on
// keyboard focus. A pinned row always shows it.
export const WithPin: Story = {
  args: {
    name: "Afghanistan",
    category: "pr",
    onClick: () => {},
    onTogglePin: () => {},
  },
};

export const Pinned: Story = {
  args: { ...WithPin.args, pinned: true },
};

// The look of a row that opens something, under the pointer and while a
// finger is down on it: the light ground with the tint of the controls. The
// real state needs a pointer, so the story puts the same two utilities on
// the row (see .table-item in src/styles/global.css). The row below it is as
// a rule.
export const UnderThePointer: Story = {
  args: { ...WithPin.args, class: "bg-io-neutral-50 control-tint" },
  render: (args) => (
    <>
      <TableItem {...args} />
      <TableItem {...WithPin.args} name="Albania" />
    </>
  ),
};

// One row for each category, with the label of the category as the name,
// and a last row with no category (the dark dot).
export const Categories: Story = {
  args: fromData,
  parameters: noControls,
  render: () => (
    <>
      {CATEGORY_ORDER.map((key: string) => (
        <TableItem key={key} name={categoryLabel(key) ?? key} category={key} />
      ))}
      <TableItem name="(no category)" />
    </>
  ),
};

// The shortest name of the language that the Storybook shows (four letters):
// a row of one line has the height of its dot and the row space.
export const ShortestName: Story = {
  args: fromData,
  parameters: noControls,
  render: () => (
    <TableItem {...tableRow(inLanguage(SHORTEST_NAME))} onClick={() => {}} />
  ),
};

// The longest name of the language that the Storybook shows (137 characters
// in English, 166 in French): the name wraps, and the dot stays with the
// first line.
export const LongestName: Story = {
  args: fromData,
  parameters: noControls,
  render: () => (
    <TableItem {...tableRow(inLanguage(LONGEST_NAME))} onClick={() => {}} />
  ),
};

// The row with the least room for its name: the longest name, the longest
// text at the right ("not on the map in 2026") and a pin. The name and the
// text at the right share the first line.
export const LongestNameWithInfoAndPin: Story = {
  args: fromData,
  parameters: noControls,
  render: () => (
    <TableItem
      {...tableRow(inLanguage(LONGEST_NAME))}
      right={t("notOnMap", { year: 2026 })}
      pinned
      onClick={() => {}}
      onTogglePin={() => {}}
    />
  ),
};

// A row of the list "Nearest organisations" at the same address: the short
// form "same addr." in place of a distance.
export const SameAddress: Story = {
  args: fromData,
  parameters: noControls,
  render: () => (
    <TableItem
      {...tableRow(STATUS_CASES.present)}
      right={t("sameAddress")}
      onClick={() => {}}
    />
  ),
};

// A pinned organisation that is not on the map in the year, in the tab
// "Pinned" of the list: no category colour, and the reason at the right.
export const NotOnMap: Story = {
  args: fromData,
  parameters: noControls,
  render: () => {
    const year = 2025;
    const { id, name } = tableRow({ ...STATUS_CASES.ended, year });
    return (
      <TableItem
        id={id}
        name={name}
        right={t("notOnMap", { year })}
        pinned
        onClick={() => {}}
        onTogglePin={() => {}}
      />
    );
  },
};
