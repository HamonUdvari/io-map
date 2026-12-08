import type { Meta, StoryObj } from "@storybook/preact-vite";
import TimelineEntry from "./TimelineEntry";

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
// is empty.
export const FirstYear: Story = {
  args: {
    year: 1985,
    onSelect: () => {},
    events: [{ title: "First year in the sources", note: null }],
  },
};

// Links to other entries (Figma frame "Timeline: merger at the start, split at
// the end"): an entry that starts with a merger and ends with a split. The
// names are links, so a long name wraps: the pointer on a name shows that
// entry on the map, and a click opens it.
export const Links: Story = {
  args: { year: 1958, events: [] },
  render: () => {
    const egypt = { id: "Egypt", name: "Egypt" };
    const syria = {
      id: "Syria (Arab Republic)",
      name: "Syria (Arab Republic)",
    };
    const actions = {
      onSelect: () => {},
      onSelectOrg: () => {},
      onHoverOrg: () => {},
    };
    return (
      <>
        <TimelineEntry
          year={1958}
          events={[
            {
              title: "Formed by the merger of Egypt and Syria (Arab Republic)",
              parts: ["Formed by the merger of ", egypt, " and ", syria],
            },
          ]}
          {...actions}
        />
        <TimelineEntry
          year={1966}
          events={[
            {
              title: "FirstNameLastName named new representative",
              note: "Appointed in January",
            },
          ]}
          {...actions}
        />
        <TimelineEntry
          year={1971}
          events={[
            {
              title: "Split into Egypt and Syria (Arab Republic)",
              parts: ["Split into ", egypt, " and ", syria],
            },
          ]}
          {...actions}
        />
      </>
    );
  },
};

// A year outside the range of the year slider has no action: plain text.
export const PlainYear: Story = {
  args: {
    year: 1919,
    events: [{ title: "Established in Geneva", note: null }],
  },
};
