import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useSignal } from "@preact/signals";
import FilterPanel from "./FilterPanel";
import TextFilter from "./TextFilter";
import Table from "./Table";
import { pointsIn, categoryKey, nameMatches, nameOf } from "../lib/orgs.js";
import { compareNames } from "../lib/i18n.js";

// The site does not use this component now: the list is in the drawer
// (Organisations). The stories stay while the component stays.
const meta = {
  title: "UI/FilterPanel",
  component: FilterPanel,
} satisfies Meta<typeof FilterPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithPlainChildren: Story = {
  args: { title: "Organisations", children: <p>Any children compose here.</p> },
};

// The composition case on the real dataset: a text filter and the full 2025 list
// wired through one story-local signal — neither child knows the other.
function ComposedPanel({ title }: { title: string }) {
  const query = useSignal("");
  const items = pointsIn(2025)
    .filter((d: any) => nameMatches(d, query.value))
    .sort((a: any, b: any) => compareNames(nameOf(a), nameOf(b)))
    .map((d: any) => ({ name: nameOf(d), category: categoryKey(d) }));
  return (
    <FilterPanel title={title}>
      <TextFilter value={query.value} onInput={(v) => (query.value = v)} />
      <Table items={items} />
    </FilterPanel>
  );
}

export const FilterWithList: Story = {
  args: { title: "Organisations", children: null },
  render: (args) => <ComposedPanel title={args.title} />,
};
