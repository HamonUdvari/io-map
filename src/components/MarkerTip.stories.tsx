import type { Meta, StoryObj } from "@storybook/preact-vite";
import MarkerTip from "./MarkerTip";
import { pointsIn, categoryKey, nameOf } from "../lib/orgs.js";
import { SETTINGS } from "../lib/settings.js";
import {
  inLanguage,
  tableRow,
  LARGEST_GROUP,
  LONGEST_NAME,
} from "./stories-data";

const meta = {
  title: "UI/MarkerTip",
  component: MarkerTip,
  // the floating card on the dark map surface; static position for the story
  decorators: [
    (Story) => (
      <div class="background p-4">
        <div class="map-tip" style={{ position: "static" }}>
          {Story()}
        </div>
      </div>
    ),
  ],
  argTypes: {
    items: { table: { disable: true } },
    more: { table: { disable: true } },
  },
} satisfies Meta<typeof MarkerTip>;

export default meta;

// The content of the card for the organisations of one marker, as the map
// makes it (tipProps in src/lib/markers.js): at most as many rows as the
// setting tipMaxRows, then "+ N more". The address shows only when it is the
// address of more than one organisation.
const tipOf = (members: any[], address: string | null) => {
  const items = members
    .slice(0, SETTINGS.markers.tipMaxRows)
    .map((d: any) => ({ name: nameOf(d), category: categoryKey(d) }));
  return {
    items,
    address: members.length > 1 ? address : null,
    more: Math.max(0, members.length - items.length),
  };
};

// Real orgs; `count` simulates a cluster of that size (rows cap at 8, the
// rest becomes "+ N more"); clear `address` for the cluster look.
export const Interactive: StoryObj<{ count: number; address: string }> = {
  args: { count: 5, address: "Palais des Nations" },
  argTypes: {
    count: { control: { type: "range", min: 1, max: 20, step: 1 } },
  },
  render: (args) => (
    <MarkerTip
      {...tipOf(pointsIn(2025).slice(0, args.count), args.address || null)}
    />
  ),
};

// One organisation: one row, and no address line.
export const OneOrganisation: StoryObj = {
  render: () => <MarkerTip {...tipOf(pointsIn(2025).slice(0, 1), null)} />,
};

// The largest group at one address in the data: 25 organisations in 1938.
// The card shows eight rows, the address that they share, and "+ 17 more".
export const LargestGroup: StoryObj = {
  render: () => {
    const { members } = LARGEST_GROUP;
    return (
      <MarkerTip
        {...tipOf(
          members,
          members[0]?.addressInfoboxDisplay || members[0]?.addressOSM || null,
        )}
      />
    );
  },
};

// The longest name of the language that the Storybook shows: the card stops
// at its largest width (the width of the drawer on a phone), and the name
// wraps.
export const LongestName: StoryObj = {
  render: () => {
    const { name, category } = tableRow(inLanguage(LONGEST_NAME));
    return <MarkerTip items={[{ name, category }]} />;
  },
};
