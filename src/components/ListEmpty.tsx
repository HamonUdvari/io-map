import clsx from "clsx";
import Aside from "./Aside";
import Button from "./Button";
import { t } from "../lib/i18n.js";

/**
 * Why a list has no rows:
 * - "in-view": organisations match the filters, and none of them is in the
 *   map view
 * - "no-match": no organisation on the map matches the filters in the year
 * - "pinned": no organisation is pinned
 * - "pinned-filtered": the name filter hides all the pinned organisations
 */
export type ListEmptyKind =
  "in-view" | "no-match" | "pinned" | "pinned-filtered";

// The texts of the notes, as the keys of the settings (the group "list" in
// src/data/text.en.json: the team changes the words in the CMS). A note names
// the buttons that follow it, in the words of their labels.
const NOTES: Record<ListEmptyKind, { title: string; text: string }> = {
  "in-view": { title: "emptyViewTitle", text: "emptyViewText" },
  "no-match": { title: "emptyMatchTitle", text: "emptyMatchText" },
  pinned: { title: "emptyPinsTitle", text: "emptyPinsText" },
  "pinned-filtered": {
    title: "emptyPinsMatchTitle",
    text: "emptyPinsMatchText",
  },
};

// What a list shows when it has no rows (Figma "List/Empty"): a note, and
// the buttons that bring rows back. A button shows only when it can bring
// rows back (issue #106):
// - "Zoom to results" moves the map to the organisations that match the
//   filters. It shows when such organisations exist ("in-view"). With no
//   match at all, the map has nothing to go to: the button does not show.
// - "Clear all filters" shows when a filter can hide the rows, and a filter
//   is on (`filtersOn`). With no filter on, the button has nothing to clear:
//   the user moved the map to a part with no organisation.
//
// The list always renders this component, also with rows (kind null). The
// element with role="status" is thus on the page before its text comes, and
// a screen reader says the note at the moment the list becomes empty. The
// buttons are outside of that element, so that it says only the note.
export default function ListEmpty({
  kind,
  year,
  filtersOn = true,
  onZoomToResults,
  onClearFilters,
  class: className,
}: {
  /** null: the list has rows, the component shows nothing */
  kind: ListEmptyKind | null;
  /** the year of the map: the note "no-match" names it */
  year?: number;
  /** a category chip is on, or the name filter has text */
  filtersOn?: boolean;
  onZoomToResults?: () => void;
  onClearFilters?: () => void;
  class?: string;
}) {
  const note = kind != null ? NOTES[kind] : null;
  // the values that a text can have: only the note "no-match" names the year
  const values = year != null ? { year } : undefined;
  return (
    <div class={clsx("list-empty", className)}>
      <div class="list-empty-note" role="status">
        {note != null && (
          <Aside title={t(note.title)}>{t(note.text, values)}</Aside>
        )}
      </div>
      {kind === "in-view" && (
        <Button type="button" class="button-outline" onClick={onZoomToResults}>
          {t("zoomToResults")}
        </Button>
      )}
      {filtersOn &&
        (kind === "in-view" ||
          kind === "no-match" ||
          kind === "pinned-filtered") && (
          <Button type="button" class="button-outline" onClick={onClearFilters}>
            {t("clearFilters")}
          </Button>
        )}
    </div>
  );
}
