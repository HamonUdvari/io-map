import type { Meta, StoryObj } from "@storybook/preact-vite";
import { Fragment } from "preact";
import { useArgs } from "storybook/preview-api";
import InfoBox from "./InfoBox";
import { YEAR_FIRST, YEAR_LAST } from "./Timeline";
import { orgInfo, orgStatus, eventGroups, nearestTo } from "../lib/org-info.js";
import {
  inLanguage,
  BEFORE_THE_SLIDER,
  FIRST_AND_LAST_YEAR_ONLY,
  FOURTH_CATEGORY,
  LINK_CASES,
  LONGEST_ADDRESS,
  LONGEST_BUILDING,
  LONGEST_DESCRIPTION,
  LONGEST_NAME,
  LONGEST_NOTE,
  LONGEST_REGION,
  LONGEST_REPRESENTATIVE,
  LONGEST_UNBROKEN_NOTE,
  MOST_ENTRIES_AFTER,
  MOST_ENTRIES_BEFORE,
  MOST_EVENTS_IN_A_YEAR,
  MOST_NEIGHBOURS,
  MOST_TIMELINE_ENTRIES,
  ONLY_YEAR,
  SAME_ADDRESS,
  SHORTEST_NAME,
  STATUS_CASES,
  VACANT_LONGEST,
  VACANT_NOT_IN_GENEVA,
  VACANT_SEAT,
  type ByLanguage,
  type Case,
} from "./stories-data";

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

// The colour of each category. In the drawer, the class of the category
// gives it as --drawer-surface, and the chips "In this infobox" take their
// ground from that variable: they stay in view while the box scrolls, and
// they must cover the text below them. The story has no drawer, so it gives
// the variable itself.
const TINTS: Record<string, string> = {
  pr: "var(--color-io-pr-500)",
  ngo: "var(--color-io-ngo-500)",
  io: "var(--color-io-io-500)",
  special: "var(--color-io-special-500)",
};

type Args = { name?: string; year?: number };
type Story = StoryObj<Args>;
type Extra = {
  photo?: { src: string; alt: string; credit?: string };
  url?: string;
};

// The box of one organisation in one year, on the colour of its category and
// at the width of the drawer on a phone. The stories give the organisation
// (its identifier, the column uniqueName) and the year as args, or a case
// for each language (stories-data.ts): the args are then empty until a click
// in the box sets one.
// As in the app, a click on a year of the timeline changes the year (here:
// the year control), a year in the status row jumps to its entry, and a name
// of another entry opens that entry.
const box = (cases?: ByLanguage<Case>, extra: Extra = {}) =>
  function Box(args: Args) {
    const [, updateArgs] = useArgs();
    const chosen = cases != null ? inLanguage(cases) : undefined;
    const name = args.name ?? chosen?.name ?? "";
    const year = args.year ?? chosen?.year ?? YEAR_LAST;
    const info = orgInfo(name, year);
    if (info == null) return <p class="p-2">No such organisation.</p>;
    return (
      <div
        class="mx-auto flex min-h-dvh max-w-[24.375rem] flex-col bg-(--drawer-surface)"
        style={{
          "--drawer-surface":
            TINTS[info.key ?? ""] ?? "var(--color-io-neutral-500)",
        }}
      >
        <h2 class="px-(--drawer-inset) py-2 text-io-title font-bold">
          {info.prefix != null && `[${info.prefix}] `}
          {info.name}
        </h2>
        <InfoBox
          info={info}
          status={orgStatus(name, year)!}
          groups={eventGroups(info.history)}
          nearest={nearestTo(name, year)}
          // the same rule as on the site: a year outside the range of the
          // year slider has no action
          yearAction={(y) =>
            y >= YEAR_FIRST && y <= YEAR_LAST
              ? () => updateArgs({ year: y })
              : undefined
          }
          onSelectOrg={(id) => updateArgs({ name: id })}
          {...extra}
        />
      </div>
    );
  };

const yearControl = {
  control: { type: "range", min: YEAR_FIRST, max: YEAR_LAST, step: 1 },
} as const;

// a case as the args of a story
const caseArgs = ({ name, year }: Case): Args => ({ name, year });

// The real dataset end to end: pick any organisation (by uniqueName) + year.
export const Interactive: Story = {
  args: caseArgs(STATUS_CASES.present),
  argTypes: { year: yearControl },
  render: box(),
};

// ---------------------------------------------------------------------------
// The status: one story for each text of the row "Status" (the cases and
// their numbers are in stories-data.ts). A status other than "present" is
// bold.
// ---------------------------------------------------------------------------

// All the status texts in one view, each from its case, in the language of
// the Storybook. A case that no longer gives its status (after a change of
// the dataset) shows a warning.
export const StatusKinds: StoryObj = {
  render: () => (
    <div class="infobox mx-auto max-w-[24.375rem] bg-io-neutral-50 pb-4">
      <dl class="infobox-meta">
        {Object.entries(STATUS_CASES).map(([key, expected]) => {
          const status = orgStatus(expected.name, expected.year);
          return (
            <Fragment key={key}>
              <dt>
                {expected.name}, {expected.year}
              </dt>
              <dd class="infobox-status" data-status={status?.kind}>
                {status?.label}
                {status?.kind !== expected.kind && (
                  <strong class="block">
                    Warning: the case "{key}" must give the status "
                    {expected.kind}". It gives "{status?.kind ?? "none"}". Find
                    a new case (stories-data.ts).
                  </strong>
                )}
              </dd>
            </Fragment>
          );
        })}
      </dl>
    </div>
  ),
};

// An organisation that is in Geneva, in a year with no address in the
// sources. The address row shows the last known address, when there is one.
// No list of the nearest organisations.
export const AddressNotKnown: Story = {
  ...Interactive,
  args: caseArgs(STATUS_CASES.addressNotKnown),
};

// An entry with an address that has no place on the map (issue #59): the
// status says so, and the box has no list of the nearest organisations.
export const NotOnMap: Story = {
  ...Interactive,
  args: caseArgs(STATUS_CASES.notOnMap),
};

// A year before the first row of the organisation: the status names the
// first year, and the box shows no address and no representative.
export const NotYet: Story = {
  ...Interactive,
  args: caseArgs(STATUS_CASES.notYet),
};

// Closed, and not back since. The rows "Last known address" and "Last known
// representative" have the year of their row.
export const Closed: Story = {
  ...Interactive,
  args: caseArgs(STATUS_CASES.closed),
};

// Closed, with a return: the status has two years, and each one is a link to
// its entry of the timeline. The longest such time in the data (44 years).
export const ClosedAndBack: Story = {
  ...Interactive,
  args: caseArgs(STATUS_CASES.closedAndBack),
};

// An entry that ended in two other entries (issue #68, Figma frame "Mobile:
// Infobox (PR, split)"). The status says only that it ended. The last entry
// of the timeline has the split, and each name there opens that entry.
export const Ended: Story = {
  ...Interactive,
  args: caseArgs(STATUS_CASES.ended),
};

// The sources stop: the last row is of 1923, and the year is the last year
// of the slider.
export const NoInformation: Story = {
  ...Interactive,
  args: caseArgs(STATUS_CASES.noInformation),
};

// A gap in the sources, with rows before and after it: the longest one in
// the data (1940 to 1996).
export const Gap: Story = {
  ...Interactive,
  args: caseArgs(STATUS_CASES.gap),
};

// ---------------------------------------------------------------------------
// The representative
// ---------------------------------------------------------------------------

// An empty seat of a representation (issue #65). The row "Representative"
// says since which year the seat is empty. The row of the year 2005 has no
// value: the box uses the row of 2004.
export const VacantSeat: Story = {
  ...Interactive,
  args: caseArgs(VACANT_SEAT),
};

// The longest empty seat of an organisation that is in Geneva (20 years).
export const VacantSeatLongest: Story = {
  ...Interactive,
  args: caseArgs(VACANT_LONGEST),
};

// An empty seat in a year in which the organisation is not in Geneva (it
// closed in that year): the box has no row "Representative". "Vacant since"
// would say a past thing in the present.
export const VacantSeatNotInGeneva: Story = {
  ...Interactive,
  args: caseArgs(VACANT_NOT_IN_GENEVA),
};

// The longest value of the row "Representative": a list of names, 316
// characters. The value wraps in its column.
export const LongestRepresentative: Story = {
  ...Interactive,
  args: caseArgs(LONGEST_REPRESENTATIVE),
};

// ---------------------------------------------------------------------------
// The other facts
// ---------------------------------------------------------------------------

// the longest address: 62 characters in a column of half the box
export const LongestAddress: Story = {
  ...Interactive,
  args: caseArgs(LONGEST_ADDRESS),
};

// the longest building: 96 characters
export const LongestBuilding: Story = {
  ...Interactive,
  args: caseArgs(LONGEST_BUILDING),
};

// The longest description (682 characters), above the facts. Only 82
// organisations have a description. This one ends with an address of a
// website: 57 characters with no space. On 8 December 2026 that piece does
// not wrap, and the box is wider than the drawer of a phone.
export const LongestDescription: Story = {
  ...Interactive,
  args: caseArgs(LONGEST_DESCRIPTION),
};

// The longest name of the language that the Storybook shows (137 characters
// in English, 166 in French).
export const LongestName: Story = {
  argTypes: Interactive.argTypes,
  render: box(LONGEST_NAME),
};

// the shortest name: four letters
export const ShortestName: Story = {
  argTypes: Interactive.argTypes,
  render: box(SHORTEST_NAME),
};

// The fourth category: its colour, no short name before the title, and no
// row "Region".
export const FourthCategory: Story = {
  ...Interactive,
  args: caseArgs(FOURTH_CATEGORY),
};

// The row "Region" (issue #56). The region is a column of its own in the
// dataset, so it has a row of its own below "Category". Only the permanent
// representations have a region. The case is the region with the longest
// name in the language that the Storybook shows.
export const LongestRegion: Story = {
  argTypes: Interactive.argTypes,
  render: box(LONGEST_REGION),
};

// The two optional parts, which the data does not have yet: a photo with its
// credit above the facts, and the chip "URL" that opens the site of the
// organisation. The photo here is a grey rectangle of 4 by 3.
export const PhotoAndLink: Story = {
  ...Interactive,
  render: box(undefined, {
    photo: {
      src:
        "data:image/svg+xml," +
        encodeURIComponent(
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"><rect width="4" height="3" fill="#b9b9b9"/></svg>',
        ),
      alt: "A grey rectangle in the place of a photo",
      credit: "Photo: the source of the photo",
    },
    url: "https://example.org",
  }),
};

// ---------------------------------------------------------------------------
// The timeline
// ---------------------------------------------------------------------------

// The longest timeline: 57 entries. The entry of the year that the map shows
// has the thicker line under its year.
export const LongestTimeline: Story = {
  ...Interactive,
  args: caseArgs(MOST_TIMELINE_ENTRIES),
};

// No row of the organisation has an event or a note: the timeline is the two
// lines that the site adds, for the first and the last year in the sources.
export const FirstAndLastYearOnly: Story = {
  ...Interactive,
  args: caseArgs(FIRST_AND_LAST_YEAR_ONLY),
};

// An organisation with one year in the sources: one line. Its name has
// square brackets, as the short name of the category before it.
export const OnlyYear: Story = {
  ...Interactive,
  args: caseArgs(ONLY_YEAR),
};

// The most events in one year (three): a link to another entry, then two
// events of the organisation.
export const MostEventsInAYear: Story = {
  ...Interactive,
  args: caseArgs(MOST_EVENTS_IN_A_YEAR),
};

// The longest note of the language that the Storybook shows (342 characters
// in English, 620 in French), in the entry of the year of the case.
export const LongestNote: Story = {
  argTypes: Interactive.argTypes,
  render: box(LONGEST_NOTE),
};

// A note with an address of a website of 130 characters: a piece of text
// with no space. The timeline breaks it inside the piece, so the box keeps
// its width.
export const UnbrokenTextInANote: Story = {
  argTypes: Interactive.argTypes,
  render: box(LONGEST_UNBROKEN_NOTE),
};

// The first entry of the timeline is of 1919, before the first year of the
// year slider: its year is plain text, not a button.
export const YearBeforeTheSlider: Story = {
  ...Interactive,
  args: caseArgs(BEFORE_THE_SLIDER),
};

// ---------------------------------------------------------------------------
// Links to other entries (issue #68)
// ---------------------------------------------------------------------------

// An entry that starts with a merger and ends with a split: the first and
// the last entry of its timeline have the links.
export const MergerThenSplit: Story = {
  ...Interactive,
  args: { name: "United Arab Republic", year: 1965 },
};

// The entry that ended in the most other entries: four splits in three
// years, then one entry that continues it.
export const SplitIntoMost: Story = {
  ...Interactive,
  args: caseArgs(MOST_ENTRIES_AFTER),
};

// A merger of three entries with long names: the longest sentence of an
// event (147 characters in English, 235 in French). Each name is a link, so
// the sentence wraps inside the names.
export const MergerOfThree: Story = {
  ...Interactive,
  args: caseArgs(MOST_ENTRIES_BEFORE),
};

// a succession: the entry continues another entry
export const Succession: Story = {
  ...Interactive,
  args: caseArgs(LINK_CASES.succeeds),
};

// the entry took in another entry, and goes on under its own name
export const TookInAnotherEntry: Story = {
  ...Interactive,
  args: caseArgs(LINK_CASES.absorbed),
};

// ---------------------------------------------------------------------------
// Nearest organisations
// ---------------------------------------------------------------------------

// The longest list: 50 rows (the setting nearestMax). 124 organisations are
// within the radius of the list.
export const MostNeighbours: Story = {
  ...Interactive,
  args: caseArgs(MOST_NEIGHBOURS),
};

// The list with the most rows at the same address ("same addr.", 24 rows):
// an organisation of the largest group at one address.
export const SameAddress: Story = {
  ...Interactive,
  args: caseArgs(SAME_ADDRESS),
};
