import type { Meta, StoryObj } from "@storybook/preact-vite";
import CategoryCounts from "./CategoryCounts";
import { categoryList } from "../lib/categories.js";

// The numbers for the four categories of the site. Each pair is
// [in the list, in the year]; the count of all is their sum.
const numbers = (pairs: [number, number][]) => ({
  all: {
    count: pairs.reduce((n, pair) => n + pair[0], 0),
    total: pairs.reduce((n, pair) => n + pair[1], 0),
  },
  counts: categoryList().map((c, i) => ({
    category: c.id,
    label: c.label,
    count: pairs[i][0],
    total: pairs[i][1],
  })),
});

const meta = {
  title: "UI/CategoryCounts",
  component: CategoryCounts,
  // the width and the surface of the drawer: the rows go from edge to edge
  decorators: [
    (Story) => (
      <div class="max-w-(--panel-width) bg-io-neutral-50">{Story()}</div>
    ),
  ],
  args: { title: "Organisations", lines: false },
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
