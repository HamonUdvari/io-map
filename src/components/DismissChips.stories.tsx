import type { Meta, StoryObj } from "@storybook/preact-vite";
import DismissChips from "./DismissChips";
import CategoryFilters from "./CategoryFilters";
import { query, pinnedOrgs } from "../lib/state.js";
import { useSiteState } from "./stories-site";

// The island binds the name filter and the pins of the site (the signals
// `query` and `pinnedOrgs` in src/lib/state.js) to the chips. The story gives
// the two at the start. The category chips are above, as on a phone, so the
// two kinds of chips show together. The line under the chips says what the
// site has: a click on the X of a chip changes it.
function Bound({ query: text, pinned }: { query: string; pinned: string[] }) {
  useSiteState({ query: text, pinned });
  return (
    <div class="flex flex-col gap-2">
      <CategoryFilters />
      <DismissChips class="px-(--page-px)" />
      <p class="px-(--page-px) text-io-sm text-io-neutral-50">
        The name filter of the site:{" "}
        {query.value === "" ? "none" : `"${query.value}"`}. Pins:{" "}
        {pinnedOrgs.value.length}.
      </p>
    </div>
  );
}

type Args = { query: string; pinned: string[] };

const meta = {
  title: "UI/DismissChips",
  component: DismissChips,
  argTypes: {
    class: { table: { disable: true } },
  },
} satisfies Meta<typeof DismissChips>;

export default meta;

const PINS = ["League of Nations", "United Nations Office at Geneva (UNOG)"];

// a name filter and two pins: the two chips, side by side
export const Both: StoryObj<Args> = {
  args: { query: "geneva", pinned: PINS },
  argTypes: { query: { control: "text" } },
  render: (args) => <Bound query={args.query} pinned={args.pinned} />,
};

// only a name filter
export const FilterOnly: StoryObj<Args> = {
  ...Both,
  args: { query: "geneva", pinned: [] },
};

// only pins: one chip for all of them
export const PinsOnly: StoryObj<Args> = {
  ...Both,
  args: { query: "", pinned: PINS },
};

// a long text in the name filter: the chip stops at the length of the
// longest category label
export const LongFilter: StoryObj<Args> = {
  ...Both,
  args: { query: "international committee of the red cross", pinned: PINS },
};

// no name filter and no pin: the island has no element
export const Nothing: StoryObj<Args> = {
  ...Both,
  args: { query: "", pinned: [] },
};

// A small phone (the viewport of 320px): the two chips stay on one line. The
// chip of the filter gets shorter.
export const SmallPhone: StoryObj<Args> = {
  ...LongFilter,
  globals: { viewport: { value: "mobile1", isRotated: false } },
};
