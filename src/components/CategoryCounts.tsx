import clsx from "clsx";
import { t } from "../lib/i18n.js";

export type Count = {
  /** the organisations in the list */
  count: number;
  /** the organisations that the list can show at most */
  total: number;
};

export type CategoryCount = Count & {
  /** the category, for the colour of the dot (pr, ngo, io, special) */
  category: string;
  /** the label of the category */
  label: string;
};

// The two numbers of a row (Figma "CategoryCounts/Count"): the organisations
// in the list, a slash, and all organisations of the year. From row to row
// the numbers stand in columns: see .count-pair. A screen reader gets
// "30 of 200" in place of the three parts.
function CountPair({ count, total }: Count) {
  return (
    <span class="count-pair">
      <span class="count-shown" aria-hidden="true">
        {count}
      </span>
      <span class="count-slash" aria-hidden="true">
        /
      </span>
      <span class="count-total" aria-hidden="true">
        {total}
      </span>
      <span class="sr-only">{t("countOf", { count, total })}</span>
    </span>
  );
}

// How many organisations a list shows, of how many (Figma "CategoryCounts"):
// a heading row with the title of the list and the count of all, then one row
// for each category with the dot of its colour. Request of the partners:
// "Organisations: 85/400; PR: 30; NGO: 45; IO: 10". Presentational: the
// caller counts.
//
// The rows have the spacing of the rows of the table (TableItem), so the
// dots, the labels and the right edges line up with the list below.
//
// In the header of the drawer the heading row is what the closed sheet
// shows: it has the mark data-drawer-peek. The half sheet shows all rows: the
// list has the mark data-drawer-rest (see Drawer).
//
// The numbers change with each move of the map, so this is not a live region.
export default function CategoryCounts({
  title,
  titleId,
  all,
  counts,
  lines = false,
}: {
  /** the title of the list, in the heading row */
  title: string;
  /** the id of the title element (the drawer names its grabber with it) */
  titleId?: string;
  all: Count;
  counts: CategoryCount[];
  /** a line under each row (Figma property "lines") */
  lines?: boolean;
}) {
  return (
    <ul
      class={clsx("category-counts", lines && "category-counts-lines")}
      role="list"
      data-drawer-rest
    >
      <li class="category-count category-count-heading" data-drawer-peek>
        <span class="category-count-label" id={titleId}>
          {title}
        </span>
        <CountPair count={all.count} total={all.total} />
      </li>
      {counts.map((c) => (
        <li class="category-count" key={c.category}>
          <span
            class="category-counts-dot"
            data-category={c.category}
            aria-hidden="true"
          ></span>
          <span class="category-count-label">{c.label}</span>
          <CountPair count={c.count} total={c.total} />
        </li>
      ))}
    </ul>
  );
}
