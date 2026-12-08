import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useArgs } from "storybook/preview-api";
import InfoBox from "./InfoBox";
import { orgInfo, orgStatus, eventGroups, nearestTo } from "../lib/org-info.js";

const meta = {
  title: "UI/InfoBox",
  component: InfoBox,
  parameters: { layout: "fullscreen" },
  argTypes: {
    // derived from the real dataset via the year/name args below
    info: { table: { disable: true } },
    groups: { table: { disable: true } },
    status: { table: { disable: true } },
    nearest: { table: { disable: true } },
    photo: { table: { disable: true } },
    url: { table: { disable: true } },
    onSelectNearest: { table: { disable: true } },
  },
} satisfies Meta<typeof InfoBox>;

export default meta;

// static strings — Tailwind's scanner cannot see composed class names
const TINTS: Record<string, string> = {
  pr: "bg-io-pr-500",
  ngo: "bg-io-ngo-500",
  io: "bg-io-io-500",
  special: "bg-io-special-500",
};

// The real dataset end to end: pick any organisation (by uniqueName) + year.
// As in the app, a click on a year of the timeline changes the year (here:
// the year control), and a year in the status row jumps to its entry.
export const Interactive: StoryObj<{ name: string; year: number }> = {
  args: { name: "Afghanistan", year: 2000 },
  argTypes: {
    year: { control: { type: "range", min: 1920, max: 2026, step: 1 } },
  },
  render: (args) => {
    const [, updateArgs] = useArgs();
    const info = orgInfo(args.name, args.year);
    if (info == null) return <p class="p-2">No such organisation.</p>;
    return (
      <div
        class={`mx-auto flex min-h-dvh max-w-[24.375rem] flex-col ${TINTS[info.key] ?? "bg-io-neutral-500"}`}
      >
        <h2 class="px-(--drawer-inset) py-2 text-io-title font-bold">
          {info.prefix != null && `[${info.prefix}] `}
          {info.name}
        </h2>
        <InfoBox
          info={info}
          status={orgStatus(args.name, args.year)!}
          groups={eventGroups(info.history)}
          nearest={nearestTo(args.name, args.year)}
          yearAction={(year) => () => updateArgs({ year })}
          onSelectOrg={(name) => updateArgs({ name })}
        />
      </div>
    );
  },
};

// An entry that ended in two other entries (issue #68, Figma frame "Mobile:
// Infobox (PR, split)"). The status says only that it ended. The last entry
// of the timeline has the split, and each name there opens that entry.
export const Ended: StoryObj<{ name: string; year: number }> = {
  ...Interactive,
  args: { name: "Czechoslovakia", year: 2000 },
};

// An entry that starts with a merger and ends with a split: the first and
// the last entry of its timeline have the links.
export const MergerThenSplit: StoryObj<{ name: string; year: number }> = {
  ...Interactive,
  args: { name: "United Arab Republic", year: 1965 },
};

// An entry with an address that has no place on the map (issue #59): the
// status says so, and the box has no list of the nearest organisations.
export const NotOnMap: StoryObj<{ name: string; year: number }> = {
  ...Interactive,
  args: { name: "Bulgaria", year: 1954 },
};

// An empty seat of a representation (issue #65). The row "Representative"
// says since which year the seat is empty. The row of the year 2005 has no
// value: the box uses the row of 2004.
export const VacantSeat: StoryObj<{ name: string; year: number }> = {
  ...Interactive,
  args: { name: "Central African Republic", year: 2005 },
};
