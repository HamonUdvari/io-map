import clsx from "clsx";
import Aside from "./Aside";
import Button from "./Button";
import { ZOOM_TO_RESULTS } from "./ZoomButtons";

/**
 * Why a list has no rows:
 * - "in-view": no organisation in the map view matches the filters
 * - "pinned": no organisation is pinned
 * - "pinned-filtered": the name filter hides all the pinned organisations
 */
export type ListEmptyKind = "in-view" | "pinned" | "pinned-filtered";

const CLEAR_FILTERS = "Clear all filters";

// The texts of the notes: change them here. A note names the buttons that
// follow it, in the words of their labels.
const NOTES: Record<ListEmptyKind, { title: string; text: string }> = {
  "in-view": {
    title: "No organisations in view",
    text: "Nothing in this part of the map matches the filters. Zoom to results to bring all that match into view, or clear all filters.",
  },
  pinned: {
    title: "No pinned organisations",
    text: "A pin keeps an organisation on the map and in this list, also when a filter hides it. To pin one, open it and press the pin button.",
  },
  "pinned-filtered": {
    title: "No pinned organisations match",
    text: "The name filter hides all the organisations that you pinned. Clear all filters to see them.",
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
        {note != null && <Aside title={note.title}>{note.text}</Aside>}
      </div>
      {kind === "in-view" && (
        <Button type="button" class="button-outline" onClick={onZoomToResults}>
          {ZOOM_TO_RESULTS}
        </Button>
      )}
      {(kind === "in-view" || kind === "pinned-filtered") && (
        <Button type="button" class="button-outline" onClick={onClearFilters}>
          {CLEAR_FILTERS}
        </Button>
      )}
    </div>
  );
}
