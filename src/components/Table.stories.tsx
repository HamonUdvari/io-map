import type { Decorator, Meta, StoryObj } from "@storybook/preact-vite";
import { useSignal } from "@preact/signals";
import Table from "./Table";
import {
  pointsIn,
  categoryKey,
  nameOf,
  YEAR_FIRST,
  YEAR_LAST,
  YEAR_START,
} from "../lib/orgs.js";
import { nearestTo } from "../lib/org-info.js";
import { compareNames, t } from "../lib/i18n.js";
import {
  longestNames,
  tableRow,
  FOURTH_CATEGORY,
  SAME_ADDRESS,
  STATUS_CASES,
  YEAR_FEWEST,
} from "./stories-data";

const meta = {
  title: "UI/Table",
  component: Table,
} satisfies Meta<typeof Table>;

export default meta;

// the width of the drawer on a phone: a long name wraps as in the list
const drawerWidth: Decorator[] = [
  (Story) => <div class="max-w-[24.375rem]">{Story()}</div>,
];

// the organisations on the map in a year, by name, in the language of the
// Storybook
type Row = { id: string; name: string; category: string | null };
const rowsIn = (year: number): Row[] =>
  pointsIn(year)
    .sort((a: any, b: any) => compareNames(nameOf(a), nameOf(b)))
    .map((d: any) => ({
      id: d.uniqueName as string,
      name: nameOf(d) as string,
      category: categoryKey(d) as string | null,
    }));

// Real dataset rows: the geocoded organisations active in `year`, like the
// site's drawer. `distances` demoes the optional right-side info column.
export const Interactive: StoryObj<{ year: number; distances: boolean }> = {
  args: { year: YEAR_START, distances: false },
  argTypes: {
    year: {
      control: { type: "range", min: YEAR_FIRST, max: YEAR_LAST, step: 1 },
    },
    distances: { name: "right-side info (demo)" },
  },
  render: (args) => (
    <Table
      items={rowsIn(args.year).map((row, i) => ({
        ...row,
        right: args.distances ? `${(i % 5) * 100 || 50} m` : undefined,
      }))}
    />
  ),
};

// The rows as in the list of the site: a row opens its organisation (here:
// nothing), and each row has a pin. On a device with a pointer the pin shows
// on the row under the pointer; a pinned row always shows it. The last row
// is a pinned organisation that is not on the map in the year: its dot has
// no category colour, and the row says "not on the map in 2025" on its own
// line below the name.
function Pinnable() {
  const year = 2025;
  const absent = tableRow({ ...STATUS_CASES.ended, year });
  const pins = useSignal<string[]>([
    STATUS_CASES.present.name,
    FOURTH_CATEGORY.name,
    absent.id,
  ]);
  const items = [
    ...rowsIn(year)
      .slice(0, 12)
      .map((row) => ({ ...row, pinned: pins.value.includes(row.id) })),
    ...(pins.value.includes(absent.id)
      ? [
          {
            id: absent.id,
            name: absent.name,
            pinned: true,
            status: t("notOnMap", { year }),
          },
        ]
      : []),
  ];
  return (
    <Table
      items={items}
      onSelect={() => {}}
      onTogglePin={(row) => {
        const id = row.id ?? row.name;
        pins.value = pins.value.includes(id)
          ? pins.value.filter((p) => p !== id)
          : [...pins.value, id];
      }}
    />
  );
}

export const WithPins: StoryObj = {
  render: () => <Pinnable />,
  decorators: drawerWidth,
};

// The list "Nearest organisations" of the information box, for the
// organisation with the most neighbours at its own address: 24 rows say
// "same addr.", and the other rows have a distance.
export const Nearest: StoryObj = {
  render: () => (
    <Table
      items={nearestTo(SAME_ADDRESS.name, SAME_ADDRESS.year)}
      onSelect={() => {}}
    />
  ),
  decorators: drawerWidth,
};

// The ten longest names of the language that the Storybook shows, with a
// pin: the name wraps, and the dot and the pin stay with its first line.
export const LongestNames: StoryObj = {
  render: () => (
    <Table
      items={longestNames(10).map((d) => ({
        id: `${d.uniqueName} ${d.year}`,
        name: nameOf(d),
        category: categoryKey(d),
      }))}
      onSelect={() => {}}
      onTogglePin={() => {}}
    />
  ),
  decorators: drawerWidth,
};

// The year with the fewest organisations: the whole list of that year.
export const ShortList: StoryObj = {
  render: () => <Table items={rowsIn(YEAR_FEWEST)} onSelect={() => {}} />,
  decorators: drawerWidth,
};

// No rows: the table is an empty list. The list of the site then shows the
// note of "UI/ListEmpty" after it.
export const Empty: StoryObj = {
  render: () => <Table items={[]} />,
};
