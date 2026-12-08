import type { Meta, StoryObj } from "@storybook/preact-vite";
import CategoryFilters from "./CategoryFilters";
import { categories } from "../lib/state.js";
import { CATEGORY_ORDER } from "../lib/categories.js";
import { useSiteState } from "./stories-site";

// The island binds the categories of the site (the signal `categories` in
// src/lib/state.js) to the filter chips. The story gives the chips that are
// on at the start, and it shows the value of the site under the chips: an
// empty list is "no filter", and all organisations show.
function Bound({ categories: start }: { categories: string[] }) {
  useSiteState({ categories: start });
  return (
    <div class="flex flex-col gap-4">
      <CategoryFilters />
      <p class="text-io-sm text-io-neutral-50">
        The categories of the site:{" "}
        {categories.value.length === 0
          ? "none (no filter)"
          : categories.value.join(", ")}
      </p>
    </div>
  );
}

type Args = { categories: string[] };

const meta = {
  title: "UI/CategoryFilters",
  component: CategoryFilters,
  argTypes: {
    class: { table: { disable: true } },
  },
} satisfies Meta<typeof CategoryFilters>;

export default meta;

const categoriesControl = {
  control: "inline-check",
  options: CATEGORY_ORDER,
} as const;

// no chip is on: the site starts so
export const Interactive: StoryObj<Args> = {
  args: { categories: [] },
  argTypes: { categories: categoriesControl },
  render: (args) => <Bound categories={args.categories} />,
};

// one chip is on: dark, with light text
export const OneOn: StoryObj<Args> = {
  ...Interactive,
  args: { categories: ["ngo"] },
};

// all the chips are on: the same organisations as with no chip
export const AllOn: StoryObj<Args> = {
  ...Interactive,
  args: { categories: [...CATEGORY_ORDER] },
};

// A small phone (the viewport of 320px): the row of the chips scrolls
// sideways.
export const Phone: StoryObj<Args> = {
  ...Interactive,
  globals: { viewport: { value: "mobile1", isRotated: false } },
};
