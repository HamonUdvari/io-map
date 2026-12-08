import { useEffect, useId, useRef } from "preact/hooks";
import { useSignal } from "@preact/signals";
import clsx from "clsx";
import {
  year,
  categories,
  query,
  mapBbox,
  selectedOrg,
  hoveredOrg,
  centerOn,
  pinnedOrgs,
  togglePin,
  clearPins,
  zoomToFit,
  setHighlight,
} from "../lib/state.js";
import {
  pointsIn,
  presentIn,
  filteredPoints,
  categoryKey,
  nameMatches,
  nameOf,
  orgNameIn,
  nearestPresentYear,
} from "../lib/orgs.js";
import { t, compareNames } from "../lib/i18n.js";
import { orgInfo, orgStatus, eventGroups, nearestTo } from "../lib/org-info.js";
import { settingsVersion } from "../lib/settings.js";
import Drawer, { type DrawerState } from "./Drawer";
import { YEAR_FIRST, YEAR_LAST } from "./Timeline";
import InfoBox from "./InfoBox";
import PinButton from "./PinButton";
import Table from "./Table";
import ListControls, { type ListTab } from "./ListControls";
import ListEmpty, { type ListEmptyKind } from "./ListEmpty";
import ListFooter from "./ListFooter";
import CategoryCounts from "./CategoryCounts";
import { categoryList } from "../lib/categories.js";

// static strings — Tailwind's scanner cannot see composed class names
const TINTS: Record<string, string> = {
  pr: "drawer-tinted-pr",
  ngo: "drawer-tinted-ngo",
  io: "drawer-tinted-io",
  special: "drawer-tinted-special",
};

// Island: the organisations drawer. Two modes on one Drawer:
// - no selection: the counts, then the section "Showing": the name filter,
//   the tabs and the rows. The tab "In view" shows the organisations the map
//   shows (year + category + name filters + current viewport), sorted A–Z;
//   a pinned organisation shows in addition, also when a filter would hide
//   it. The tab "Pinned (n)" shows only the pinned organisations. A list
//   with no rows shows a note and the buttons that bring rows back. The
//   note says why: organisations match and none is in the map view, or no
//   organisation matches at all.
// - an organisation selected (marker click): the category-tinted InfoBox;
//   clicking the map background clears the selection and restores the table
// `class` reaches the Drawer root — the page passes its grid placement.
export default function Organisations({
  class: className,
}: {
  class?: string;
}) {
  const drawer = useSignal<DrawerState>("half");
  // the title of the list is inside the counts: the drawer names its grabber
  // with this element
  const listTitleId = useId();
  // what the list shows: the tab "In view" or the tab "Pinned (n)". The tab
  // stays when the last pin goes: the list then shows the note about pins
  const tab = useSignal<ListTab>("in-view");
  const pins: string[] = pinnedOrgs.value;
  // a changed setting (tuning panel) can change the nearest list
  void settingsVersion.value;
  const selected = selectedOrg.value;
  const points = pointsIn(year.value);

  // the selection SURVIVES years where the org doesn't exist (closed years,
  // gaps, before the first mention): the infobox stays and its status line
  // says where the organisation stands, so scrubbing across a gap keeps
  // tracking it (org-info.js orgStatus)

  // follow the selected organisation through time: scrubbing the year pans
  // the map to its address of that year whenever it moved, so relocations
  // can be tracked. Selecting only records the position (marker clicks must
  // not pan; table clicks center via selectRow).
  const selPoint =
    selected != null
      ? (points.find((d: any) => d.uniqueName === selected) ?? null)
      : null;
  const lastPos = useRef<{ name: string; lat: number; long: number } | null>(
    null,
  );
  useEffect(() => {
    if (selected == null) {
      lastPos.current = null;
      return;
    }
    // absent year: keep the trail so scrubbing across a gap pans to the
    // reappearance address
    if (selPoint == null) return;
    const prev = lastPos.current;
    if (
      prev != null &&
      prev.name === selPoint.uniqueName &&
      (prev.lat !== selPoint.lat || prev.long !== selPoint.long)
    ) {
      centerOn([selPoint.long, selPoint.lat]);
    }
    lastPos.current = {
      name: selPoint.uniqueName,
      lat: selPoint.lat,
      long: selPoint.long,
    };
  }, [selected, selPoint?.uniqueName, selPoint?.lat, selPoint?.long]);

  // selection does NOT move the sheet: it keeps its current detent and only
  // the content swaps (mobile wish — no sliding); desktop is always open
  const info = selected != null ? orgInfo(selected, year.value) : null;

  // The source "pins" of the highlight of the map (src/lib/highlight.js):
  // the pinned organisations, while the tab "Pinned" of the list shows. The
  // reader then looks at the pins, so the map can put them in front. With an
  // open organisation the tab does not show, and the source has nothing.
  // A setting switches the source (veilPins).
  const pinsShow = info == null && tab.value === "pinned";
  useEffect(() => {
    setHighlight("pins", pinsShow ? pins : []);
  }, [pinsShow, pins.join("\n")]);
  useEffect(() => () => setHighlight("pins"), []);

  // row hover (both tables): echo the row's marker on the map
  const hoverRow = (row: { id?: string; name: string } | null) =>
    (hoveredOrg.value = row?.id ?? row?.name ?? null);

  // row click (main table and the infobox's nearest list): select the org
  // and pan the map to it at the current zoom
  const selectRow = (row: { id?: string; name: string }) => {
    const id = row.id ?? row.name;
    hoveredOrg.value = null; // the list is about to unmount — no stale echo
    selectedOrg.value = id;
    const point = points.find((d: any) => d.uniqueName === id);
    if (point) centerOn([point.long, point.lat]);
  };

  // the name of another entry in the timeline (an entry before or after this
  // one, issue #68): open it. An entry that is not present in the viewed year
  // has no marker, so the year changes to the nearest year in which it is
  // present: its last year for an entry that ended, its first year for one
  // that comes later.
  const selectRelated = (id: string) => {
    const target = nearestPresentYear(id, year.value, YEAR_FIRST, YEAR_LAST);
    hoveredOrg.value = null;
    if (target != null) year.value = target;
    selectedOrg.value = id;
    const point = pointsIn(year.value).find((d: any) => d.uniqueName === id);
    if (point) centerOn([point.long, point.lat]);
  };

  if (info != null) {
    return (
      <Drawer
        state={drawer.value}
        onStateChange={(next) => (drawer.value = next)}
        onClose={() => (selectedOrg.value = null)}
        class={clsx(className, info.key != null && TINTS[info.key])}
        header={
          <h2 class="drawer-title">
            {info.prefix != null && `[${info.prefix}] `}
            {info.name}
          </h2>
        }
        headerEnd={
          <PinButton
            class="drawer-pin"
            pinned={pins.includes(info.id)}
            name={info.name}
            onToggle={() => togglePin(info.id)}
          />
        }
      >
        <InfoBox
          info={info}
          status={orgStatus(info.id, year.value)!}
          groups={eventGroups(info.history)}
          nearest={nearestTo(info.id, year.value, {
            cats: categories.value,
          })}
          onSelectNearest={selectRow}
          onHoverNearest={hoverRow}
          onSelectOrg={selectRelated}
          onHoverOrg={(id) => (hoveredOrg.value = id)}
          onJump={() => (drawer.value = "open")}
          yearAction={(y) =>
            y >= YEAR_FIRST && y <= YEAR_LAST
              ? () => (year.value = y)
              : undefined
          }
        />
      </Drawer>
    );
  }

  const cats = categories.value;
  const bbox = mapBbox.value;
  const showPinned = tab.value === "pinned";
  // The results: the organisations that the map shows in the year, in its
  // whole area (the filtered organisations, and the pinned ones in
  // addition). "Zoom to results" moves the map to them.
  const results = filteredPoints(year.value, cats, query.value, pins);
  const visible = (
    showPinned
      ? // only the pinned organisations, wherever they are on the map; the
        // name filter still narrows them
        points.filter(
          (d: any) =>
            pins.includes(d.uniqueName) && nameMatches(d, query.value),
        )
      : // the results in the part of the map that is in view
        results.filter(
          (d: any) =>
            bbox === null ||
            (d.long >= bbox[0] &&
              d.lat >= bbox[1] &&
              d.long <= bbox[2] &&
              d.lat <= bbox[3]),
        )
  ).sort((a: any, b: any) => compareNames(nameOf(a), nameOf(b)));
  // "Pinned (n)": a pinned organisation without a map point this year (not
  // present, or no known address) stays in the list, so a pin does not go
  // away while the year moves
  const absentPins = showPinned
    ? pins.filter((id) => !points.some((d: any) => d.uniqueName === id))
    : [];
  const rows = [
    ...visible.map((d: any) => ({
      id: d.uniqueName,
      name: nameOf(d),
      category: categoryKey(d),
      pinned: pins.includes(d.uniqueName),
    })),
    ...absentPins.map((id) => ({
      id,
      // the name of the entry in this year, in the language of the page:
      // the identifier is not a name (it is English, and it can differ)
      name: orgNameIn(id, year.value),
      pinned: true,
      // the status of the row: its own line below the name (issue #102)
      status: t("notOnMap", { year: year.value }),
    })),
  ];
  // Why the list has no rows; null when it has rows. The tab "In view" has
  // two reasons (issue #106):
  // - results exist, and none is in the map view: "Zoom to results" brings
  //   them into view;
  // - there is no result at all: the map has nothing to go to.
  let empty: ListEmptyKind | null = null;
  if (rows.length === 0 && !showPinned && results.length > 0) empty = "in-view";
  if (rows.length === 0 && !showPinned && results.length === 0)
    empty = "no-match";
  if (rows.length === 0 && showPinned && pins.length === 0) empty = "pinned";
  if (rows.length === 0 && showPinned && pins.length > 0)
    empty = "pinned-filtered";
  const clearFilters = () => {
    query.value = "";
    categories.value = [];
  };

  // How many organisations the list shows, of all that are present in the
  // year: for all categories, and for each one. A category that the chips
  // exclude shows 0 of its total. The totals include the organisations
  // without a place on the map, which the list cannot show.
  const present = presentIn(year.value);
  const inCategory = (rows: any[], id: string) =>
    rows.filter((d: any) => categoryKey(d) === id).length;
  const counts = categoryList().map((c) => ({
    category: c.id,
    label: c.label,
    count: inCategory(visible, c.id),
    total: inCategory(present, c.id),
  }));

  return (
    <Drawer
      state={drawer.value}
      onStateChange={(next) => (drawer.value = next)}
      class={className}
      titleId={listTitleId}
      header={
        <CategoryCounts
          title={t("listTitle")}
          titleId={listTitleId}
          all={{ count: visible.length, total: present.length }}
          counts={counts}
        />
      }
    >
      <ListControls
        query={query.value}
        onQuery={(next) => (query.value = next)}
        tab={tab.value}
        onTab={(next) => (tab.value = next)}
        pinnedCount={pins.length}
      />
      <Table
        items={rows}
        onSelect={selectRow}
        onHover={hoverRow}
        onTogglePin={(row) => togglePin(row.id ?? row.name)}
      />
      <ListEmpty
        kind={empty}
        year={year.value}
        filtersOn={cats.length > 0 || query.value !== ""}
        onZoomToResults={zoomToFit}
        onClearFilters={clearFilters}
      />
      {showPinned && pins.length > 0 && <ListFooter onClearPins={clearPins} />}
    </Drawer>
  );
}
