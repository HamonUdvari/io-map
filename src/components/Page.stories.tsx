import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useEffect, useMemo } from "preact/hooks";
import { useSignal } from "@preact/signals";
import { signal } from "@preact/signals-core";
import MapCanvas from "./MapCanvas";
import type { Highlight } from "../lib/highlight.js";
import { YEAR_FIRST, YEAR_LAST } from "./Timeline";
import FilterPanel from "./FilterPanel";
import TextFilter from "./TextFilter";
import Table from "./Table";
import { pointsIn, categoryKey, nameMatches } from "../lib/orgs.js";

// The whole page in one story: the live d3 map plus the UI on the real dataset,
// composed exactly like the site — but every signal is story-local, so the Controls
// panel overrides state: scrubbing the year drives the basemap AND the list.
//
// `highlighted`: how many organisations are in the highlight of the map (the
// first ones of the list). The map shows them in front of a veil
// (src/lib/highlight.js). The row under the pointer wins over them, as on the
// site. The story gives the highlight to the map directly: the switches of
// the sources (the settings of the group "highlight") have no effect here.
function PageView({
  year: yearValue,
  highlighted = 0,
}: {
  year: number;
  highlighted?: number;
}) {
  const year = useMemo(() => signal(yearValue), []);
  useEffect(() => {
    year.value = yearValue;
  }, [yearValue]);

  const query = useSignal("");
  const items = pointsIn(yearValue)
    .filter((d: any) => nameMatches(d, query.value))
    .sort((a: any, b: any) => a.nameEN.localeCompare(b.nameEN))
    .map((d: any) => ({
      id: d.uniqueName as string,
      name: d.nameEN,
      category: categoryKey(d),
    }));

  const hovered = useSignal<string | null>(null);
  const highlight = useSignal<Highlight | null>(null);
  const first: string[] = items
    .slice(0, highlighted)
    .map((item: { id: string }) => item.id);
  useEffect(() => {
    if (hovered.value != null)
      highlight.value = { source: "list-hover", ids: [hovered.value] };
    else if (first.length > 0)
      highlight.value = { source: "story", ids: first };
    else highlight.value = null;
  }, [hovered.value, first.join("\n")]);

  return (
    <div>
      <MapCanvas year={year} hovered={hovered} highlight={highlight} />
      <FilterPanel title="Organisations">
        <TextFilter value={query.value} onInput={(v) => (query.value = v)} />
        <Table
          items={items}
          onHover={(row) => (hovered.value = row?.id ?? null)}
        />
      </FilterPanel>
    </div>
  );
}

const meta = {
  title: "Page/Site",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;

export const Site: StoryObj<{ year: number }> = {
  args: { year: 2025 },
  argTypes: {
    year: {
      control: { type: "range", min: YEAR_FIRST, max: YEAR_LAST, step: 1 },
    },
  },
  render: (args) => <PageView year={args.year} />,
};

// The highlight of the map: the first organisations of the list show in front
// of the veil. Move the pointer over a row of the list: that organisation
// alone is then in front. 0 organisations: no veil, and a row under the
// pointer brings it back.
export const Veil: StoryObj<{ year: number; highlighted: number }> = {
  args: { year: 2025, highlighted: 5 },
  argTypes: {
    year: {
      control: { type: "range", min: YEAR_FIRST, max: YEAR_LAST, step: 1 },
    },
    highlighted: { control: { type: "range", min: 0, max: 40, step: 1 } },
  },
  render: (args) => (
    <PageView year={args.year} highlighted={args.highlighted} />
  ),
};
