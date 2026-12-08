import type { Meta, StoryObj } from "@storybook/preact-vite";
import Aside from "./Aside";
import { t } from "../lib/i18n.js";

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

// The four notes of an empty list (ListEmpty), as [title, text]: the keys
// of the words of the site. One text names a year.
const NOTES = [
  ["emptyPinsTitle", "emptyPinsText"],
  ["emptyViewTitle", "emptyViewText"],
  ["emptyMatchTitle", "emptyMatchText"],
  ["emptyPinsMatchTitle", "emptyPinsMatchText"],
];
const YEAR = { year: 2025 };

// the note of the tab "Pinned" with no pins, in the language of the Storybook
export const AboutPins: Story = {
  args: { title: "", children: "" },
  // the words come from the site, not from the args
  parameters: { controls: { disable: true } },
  render: () => <Aside title={t(NOTES[0][0])}>{t(NOTES[0][1])}</Aside>,
};

// The note of the site with the longest text, in the language of the
// Storybook. The note is 288px wide, as in the drawer on a small phone
// (320px).
export const LongestNote: Story = {
  args: { title: "", children: "" },
  // the words come from the site, not from the args
  parameters: { controls: { disable: true } },
  render: () => {
    const [title, text] = NOTES.reduce((longest, note) =>
      t(note[1], YEAR).length > t(longest[1], YEAR).length ? note : longest,
    );
    return <Aside title={t(title)}>{t(text, YEAR)}</Aside>;
  },
  decorators: [(Story) => <div class="w-72">{Story()}</div>],
};
