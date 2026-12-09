import type { Meta, StoryObj } from "@storybook/preact-vite";
import YearTimeline from "./YearTimeline";
import { YEAR_FIRST, YEAR_LAST } from "./Timeline";
import { YEAR_START } from "../lib/orgs.js";
import { year } from "../lib/state.js";
import { useSiteState } from "./stories-site";

// The island binds the year of the site (the signal `year` in
// src/lib/state.js) to the year slider. The story gives the start year, and
// it shows the year of the site under the slider: move the thumb, and the
// number follows.
function Bound({ year: start }: { year: number }) {
  useSiteState({ year: start });
  return (
    <div class="flex flex-col gap-4">
      <YearTimeline />
      <p class="text-io-sm text-io-neutral-50">
        The year of the site: {year.value}
      </p>
    </div>
  );
}

const meta = {
  title: "UI/YearTimeline",
  component: YearTimeline,
  argTypes: {
    class: { table: { disable: true } },
  },
} satisfies Meta<typeof YearTimeline>;

export default meta;

const yearControl = {
  control: { type: "range", min: YEAR_FIRST, max: YEAR_LAST, step: 1 },
} as const;

// the year in which the site starts
export const Interactive: StoryObj<{ year: number }> = {
  args: { year: YEAR_START },
  argTypes: { year: yearControl },
  render: (args) => <Bound year={args.year} />,
};

// The two ends of the slider: the thumb stops at the edge of the track,
// beside the year of that end.
export const FirstYear: StoryObj<{ year: number }> = {
  ...Interactive,
  args: { year: YEAR_FIRST },
};

export const LastYear: StoryObj<{ year: number }> = {
  ...Interactive,
  args: { year: YEAR_LAST },
};
