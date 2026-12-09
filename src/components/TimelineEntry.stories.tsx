import type { Meta, StoryObj } from "@storybook/preact-vite";
import TimelineEntry, { type TimelineEvent } from "./TimelineEntry";
import { orgInfo, eventGroups } from "../lib/org-info.js";
import {
  inLanguage,
  FIRST_AND_LAST_YEAR_ONLY,
  LONGEST_NOTE,
  LONGEST_UNBROKEN_NOTE,
  MOST_ENTRIES_BEFORE,
  MOST_EVENTS_IN_A_YEAR,
  ONLY_YEAR,
  type Case,
} from "./stories-data";

const meta = {
  title: "UI/TimelineEntry",
  component: TimelineEntry,
  // the category-tinted infobox surface, at the drawer's card width
  decorators: [
    (Story) => (
      <ul
        class="timeline-entries max-w-[24.375rem] bg-io-pr-500 py-2"
        role="list"
      >
        {Story()}
      </ul>
    ),
  ],
} satisfies Meta<typeof TimelineEntry>;

export default meta;
type Story = StoryObj<typeof meta>;

type Entry = { year: number; events: TimelineEvent[] };

// The entries of the timeline of an organisation, as the information box
// makes them from the dataset (eventGroups), in the language of the
// Storybook.
const entriesOf = ({ name, year }: Case): Entry[] => {
  const info = orgInfo(name, year);
  return info == null ? [] : eventGroups(info.history);
};
// One entry of a case: the entry of its year, the first one or the last one.
// With no such entry (after a change of the dataset): the year with no event.
const entryOf = (c: Case, which: "year" | "first" | "last" = "year"): Entry => {
  const entries = entriesOf(c);
  const entry = {
    year: entries.find((entry) => entry.year === c.year),
    first: entries[0],
    last: entries.at(-1),
  }[which];
  return entry ?? { year: c.year, events: [] };
};

// what the information box gives to each entry: the year is a button, and a
// name of another entry is a link
const actions = {
  onSelect: () => {},
  onSelectOrg: () => {},
  onHoverOrg: () => {},
};

// A story that renders its entries from the dataset: the args are not in
// use, so the story shows no controls.
const fromData = { year: 0, events: [] };
const noControls = { controls: { disable: true } };

// Afghanistan's real 1936 first mention + the regrouped 1983 double event —
// edit the args to explore titled and untitled events. The year is a button,
// as in the infobox: a click shows the map in that year.
export const Interactive: Story = {
  args: {
    year: 1936,
    onSelect: () => {},
    events: [
      {
        title: null,
        note:
          "Officially in the list of Permanent Delegations accredited to " +
          "the League. Afghanistan opened an office during the Conference " +
          "on Disarmament in 1932. The delegation was in contact with the " +
          "League Secretariat. However, there was no permanent delegation " +
          "before according to CH authorities",
      },
      {
        title: "Address changed to 23, Avenue de Beau-Séjour",
        note: "In September 1937",
      },
    ],
  },
};

// The entry that is valid in the year that the map shows: the line under its
// year is thicker. No text is bold, so the entry keeps its size.
export const Current: Story = {
  args: { ...Interactive.args, current: true },
};

// The first year of an entry in the sources: the line that the site makes
// for a first year (or a last year) that has no event, so that no timeline
// is empty. The organisation of this story has only these two lines.
export const FirstYear: Story = {
  args: fromData,
  parameters: noControls,
  render: () => (
    <TimelineEntry
      {...entryOf(FIRST_AND_LAST_YEAR_ONLY, "first")}
      {...actions}
    />
  ),
};

// the last year of the same organisation in the sources
export const LastYear: Story = {
  args: fromData,
  parameters: noControls,
  render: () => (
    <TimelineEntry
      {...entryOf(FIRST_AND_LAST_YEAR_ONLY, "last")}
      {...actions}
    />
  ),
};

// an organisation with one year in the sources: one line for that year
export const OnlyYear: Story = {
  args: fromData,
  parameters: noControls,
  render: () => <TimelineEntry {...entryOf(ONLY_YEAR)} {...actions} />,
};

// Links to other entries (Figma frame "Timeline: merger at the start, split at
// the end"): the whole timeline of an entry that starts with a merger and
// ends with a split. The names are links, so a long name wraps: the pointer
// on a name shows that entry on the map, and a click opens it.
export const Links: Story = {
  args: fromData,
  parameters: noControls,
  render: () => (
    <>
      {entriesOf({ name: "United Arab Republic", year: 1965 }).map((entry) => (
        <TimelineEntry key={entry.year} {...entry} {...actions} />
      ))}
    </>
  ),
};

// The longest sentence of an event: a merger of three entries with long
// names (147 characters in English, 235 in French). The second event of the
// year has a note.
export const LongestSentence: Story = {
  args: fromData,
  parameters: noControls,
  render: () => (
    <TimelineEntry {...entryOf(MOST_ENTRIES_BEFORE)} {...actions} />
  ),
};

// The most events in one year: three. The first one is a link to another
// entry.
export const ThreeEvents: Story = {
  args: fromData,
  parameters: noControls,
  render: () => (
    <TimelineEntry {...entryOf(MOST_EVENTS_IN_A_YEAR)} {...actions} />
  ),
};

// The longest note of the language that the Storybook shows: 342 characters
// in English, 620 in French. It is the note of an event with no main point:
// it has the normal size.
export const LongestNote: Story = {
  args: fromData,
  parameters: noControls,
  render: () => (
    <TimelineEntry {...entryOf(inLanguage(LONGEST_NOTE))} {...actions} />
  ),
};

// A note with an address of a website of 130 characters: a piece of text
// with no space. The entry breaks it inside the piece.
export const UnbrokenText: Story = {
  args: fromData,
  parameters: noControls,
  render: () => (
    <TimelineEntry
      {...entryOf(inLanguage(LONGEST_UNBROKEN_NOTE))}
      {...actions}
    />
  ),
};

// A year with no action: plain text, not a button. The information box
// gives the action only to a year of the year slider. The slider has all
// the years of the dataset (issue #115), so no real entry is in this state:
// the story is a fixed example, an entry with no `onSelect`.
export const PlainYear: Story = {
  args: {
    year: 1899,
    events: [
      { title: null, note: "A note of a year that the map cannot show." },
    ],
  },
};
