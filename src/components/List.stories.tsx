import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useMemo } from "preact/hooks";
import { useSignal } from "@preact/signals";
import CategoryCounts from "./CategoryCounts";
import { categoryList } from "../lib/categories.js";
import Drawer, { type DrawerState } from "./Drawer";
import ListControls, { type ListTab } from "./ListControls";
import ListEmpty, { type ListEmptyKind } from "./ListEmpty";
import ListFooter from "./ListFooter";
import Table from "./Table";
import { pointsIn, categoryKey, nameMatches, nameOf } from "../lib/orgs.js";
import { t, compareNames } from "../lib/i18n.js";

// The list of the drawer in one story, composed as on the site: the counts,
// the section "Showing" (name filter and tabs), the rows, and what an empty
// list shows. All the state is local to the story: the filter, the tabs and
// the pins work, with 40 organisations of the real dataset. There is no map
// here: all 40 are in view. An empty tab "In view" thus means that no
// organisation matches the name filter (the note "no-match", which has no
// button "Zoom to results").
function ListExample({
  startTab = "in-view",
  startQuery = "",
  startPinned = false,
}: {
  startTab?: ListTab;
  startQuery?: string;
  startPinned?: boolean;
}) {
  // the first 40 organisations by their English name: the same ones in the
  // two languages. The list shows them by their name in the language of the
  // Storybook.
  const first = useMemo(
    () =>
      pointsIn(2025)
        .sort((a: any, b: any) => a.nameEN.localeCompare(b.nameEN))
        .slice(0, 40),
    [],
  );
  const all = [...first].sort((a: any, b: any) =>
    compareNames(nameOf(a), nameOf(b)),
  );
  const drawer = useSignal<DrawerState>("open");
  const query = useSignal(startQuery);
  const tab = useSignal<ListTab>(startTab);
  const pins = useSignal<string[]>(
    startPinned ? [3, 5, 10].map((i) => first[i].uniqueName) : [],
  );

  const showPinned = tab.value === "pinned";
  const visible = all.filter(
    (d: any) =>
      nameMatches(d, query.value) &&
      (!showPinned || pins.value.includes(d.uniqueName)),
  );
  let empty: ListEmptyKind | null = null;
  if (visible.length === 0 && !showPinned) empty = "no-match";
  if (visible.length === 0 && showPinned && pins.value.length === 0)
    empty = "pinned";
  if (visible.length === 0 && showPinned && pins.value.length > 0)
    empty = "pinned-filtered";

  const titleId = "story-list-example-title";
  const inCategory = (rows: any[], id: string) =>
    rows.filter((d: any) => categoryKey(d) === id).length;

  return (
    <div class="grid h-dvh grid-rows-[auto_1fr] overflow-clip bg-io-neutral-500">
      <div class="p-2 text-io-sm text-io-neutral-50">(the map)</div>
      <Drawer
        state={drawer.value}
        onStateChange={(next) => (drawer.value = next)}
        titleId={titleId}
        header={
          <CategoryCounts
            title={t("listTitle")}
            titleId={titleId}
            all={{ count: visible.length, total: all.length }}
            counts={categoryList().map((c) => ({
              category: c.id,
              label: c.label,
              count: inCategory(visible, c.id),
              total: inCategory(all, c.id),
            }))}
          />
        }
      >
        <ListControls
          query={query.value}
          onQuery={(next) => (query.value = next)}
          tab={tab.value}
          onTab={(next) => (tab.value = next)}
          pinnedCount={pins.value.length}
        />
        <Table
          items={visible.map((d: any) => ({
            id: d.uniqueName,
            name: nameOf(d),
            category: categoryKey(d),
            pinned: pins.value.includes(d.uniqueName),
          }))}
          onSelect={() => {}}
          onTogglePin={(row) => {
            const id = row.id ?? row.name;
            pins.value = pins.value.includes(id)
              ? pins.value.filter((p) => p !== id)
              : [...pins.value, id];
          }}
        />
        <ListEmpty
          kind={empty}
          year={2025}
          onZoomToResults={() => {}}
          onClearFilters={() => (query.value = "")}
        />
        {showPinned && pins.value.length > 0 && (
          <ListFooter onClearPins={() => (pins.value = [])} />
        )}
      </Drawer>
    </div>
  );
}

const meta = {
  title: "Page/List",
  parameters: { layout: "fullscreen" },
  globals: { viewport: { value: "mobile1", isRotated: false } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

// The tab "In view" with rows. Three organisations are pinned. On a device
// with a pointer, the pin of a row shows under the pointer.
export const InView: Story = {
  render: () => <ListExample startPinned />,
};

// The tab "Pinned" with three pinned organisations, and "Clear all pins" at
// the end of the list. The button leads to the story "NoPins".
export const Pinned: Story = {
  render: () => <ListExample startTab="pinned" startPinned />,
};

// The tab "Pinned" with no pins: the note explains the pin.
export const NoPins: Story = {
  render: () => <ListExample startTab="pinned" />,
};

// A name that matches nothing: the note, and "Clear all filters", which
// brings the rows back. The button "Zoom to results" does not show: no
// organisation matches (issue #106). The story keeps its first identifier.
export const NoneInView: Story = {
  name: "No Match",
  render: () => <ListExample startQuery="Atlantis" />,
};

// The name filter hides all the pinned organisations.
export const PinnedFiltered: Story = {
  render: () => (
    <ListExample startTab="pinned" startQuery="Atlantis" startPinned />
  ),
};
