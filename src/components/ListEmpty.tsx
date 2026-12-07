import clsx from "clsx";
import Aside from "./Aside";
import Button from "./Button";
import { t } from "../lib/i18n.js";

/**
 * Why a list has no rows:
 * - "in-view": no organisation in the map view matches the filters
 * - "pinned": no organisation is pinned
 * - "pinned-filtered": the name filter hides all the pinned organisations
 */
export type ListEmptyKind = "in-view" | "pinned" | "pinned-filtered";

// The texts of the notes, as the keys of the settings (the group "list" in
// src/data/text.en.json: the team changes the words in the CMS). A note names
// the buttons that follow it, in the words of their labels.
const NOTES: Record<ListEmptyKind, { title: string; text: string }> = {
  "in-view": { title: "emptyViewTitle", text: "emptyViewText" },
  pinned: { title: "emptyPinsTitle", text: "emptyPinsText" },
  "pinned-filtered": {
    title: "emptyPinsMatchTitle",
    text: "emptyPinsMatchText",
  },
};

// What a list shows when it has no rows (Figma "List/Empty"): a note, and
// the buttons that bring rows back.
//
// The list always renders this component, also with rows (kind null). The
// element with role="status" is thus on the page before its text comes, and
// a screen reader says the note at the moment the list becomes empty. The
// buttons are outside of that element, so that it says only the note.
export default function ListEmpty({
  kind,
  onZoomToResults,
  onClearFilters,
  class: className,
}: {
  /** null: the list has rows, the component shows nothing */
  kind: ListEmptyKind | null;
  onZoomToResults?: () => void;
  onClearFilters?: () => void;
  class?: string;
}) {
  const note = kind != null ? NOTES[kind] : null;
  return (
    <div class={clsx("list-empty", className)}>
      <div class="list-empty-note" role="status">
        {note != null && <Aside title={t(note.title)}>{t(note.text)}</Aside>}
      </div>
      {kind === "in-view" && (
        <Button type="button" class="button-outline" onClick={onZoomToResults}>
          {t("zoomToResults")}
        </Button>
      )}
      {(kind === "in-view" || kind === "pinned-filtered") && (
        <Button type="button" class="button-outline" onClick={onClearFilters}>
          {t("clearFilters")}
        </Button>
      )}
    </div>
  );
}
