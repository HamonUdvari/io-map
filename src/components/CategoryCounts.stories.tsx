import type { Meta, StoryObj } from "@storybook/preact-vite";
import CategoryCounts from "./CategoryCounts";
import { CATEGORY_ORDER, categoryLabel } from "../lib/categories.js";
import { t } from "../lib/i18n.js";
import {
  countsIn,
  YEAR_EMPTY_CATEGORY,
  YEAR_FEWEST,
  YEAR_MOST,
} from "./stories-data";

// The numbers for the four categories of the site. Each pair is
// [in the list, in the year]; the count of all is their sum. The label of a
// row is empty here: the render of the story gives it (see meta).
const numbers = (pairs: [number, number][]) => ({
  all: {
    count: pairs.reduce((n, pair) => n + pair[0], 0),
    total: pairs.reduce((n, pair) => n + pair[1], 0),
  },
  counts: CATEGORY_ORDER.map((category: string, i: number) => ({
    category,
    label: "",
    count: pairs[i][0],
    total: pairs[i][1],
  })),
});

const meta = {
  title: "UI/CategoryCounts",
  component: CategoryCounts,
  // The width and the surface of the drawer: the rows go from edge to edge.
  // With the parameter `phone`: the width of a small phone (320px).
  decorators: [
    (Story, { parameters }) => (
      <div
        class={`bg-io-neutral-50 ${parameters.phone ? "w-80" : "max-w-(--panel-width)"}`}
      >
        {Story()}
      </div>
    ),
  ],
  // an empty title: the title of the list of the site
  args: { title: "", lines: false },
  argTypes: {
    titleId: { table: { disable: true } },
  },
  // The title and the labels are words of the site. The story takes them at
  // each render, so they follow the language switch of the Storybook.
  render: (args) => (
    <CategoryCounts
      {...args}
      title={args.title || t("listTitle")}
      counts={args.counts.map((c) => ({
        ...c,
        label: c.label || (categoryLabel(c.category) ?? c.category),
      }))}
    />
  ),
} satisfies Meta<typeof CategoryCounts>;

export default meta;
type Story = StoryObj<typeof meta>;

// the numbers of the Figma component: 44 of 200 organisations in the list
export const Interactive: Story = {
  args: numbers([
    [22, 105],
    [14, 60],
    [7, 34],
    [1, 1],
  ]),
};

// the option of the Figma component: a line under each row
export const Lines: Story = {
  args: { ...Interactive.args, lines: true },
};

// one chip of the category filter is active: the other categories show 0
export const OneCategory: Story = {
  args: numbers([
    [201, 201],
    [0, 124],
    [0, 54],
    [0, 1],
  ]),
};

// The real numbers of the year in which the site starts, with the whole map
// in view: the organisations on the map, of those in Geneva.
export const StartYear: Story = {
  args: numbers(countsIn(2025)),
};

// The year with the most organisations: the largest numbers that the counts
// can show (three digits on each side of the slash).
export const MostOrganisations: Story = {
  args: numbers(countsIn(YEAR_MOST)),
};

// The year with the fewest organisations: one and two digits, and a category
// with no organisation ("0/0").
export const FewestOrganisations: Story = {
  args: numbers(countsIn(YEAR_FEWEST)),
};

// The last year in which a category has no organisation, beside numbers of
// three digits.
export const EmptyCategory: Story = {
  args: numbers(countsIn(YEAR_EMPTY_CATEGORY)),
};

// No organisation in the view of the map (the list is empty): 0 of each
// total of the largest year.
export const NoneInView: Story = {
  args: numbers(countsIn(YEAR_MOST).map(([, total]) => [0, total])),
};

// The width of a small phone (320px), with the largest numbers: a label that
// does not fit beside the numbers takes two lines, and the numbers stay on
// the first line. The French labels are the longest (32 characters).
export const Narrow: Story = {
  args: numbers(countsIn(YEAR_MOST)),
  parameters: { phone: true },
};
