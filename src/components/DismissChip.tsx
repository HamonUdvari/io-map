import clsx from "clsx";

// Dismiss chip (Figma "DismissChip"): a chip for a thing that is on, with an
// X at its end. It has the size, the ground and the text of a category chip.
// Only the X removes the thing: it is the button. The rest of the chip is
// text, so a click beside the X removes nothing by accident (the chip of the
// pins removes all of them). Only the X has the states of the pointer.
//
// The text stays in the page in full: a screen reader, a search in the page
// and a copy get all of it. The stylesheet shortens what shows, to the
// longest length that the group gives (.dismiss-chips). The tooltip shows the
// full text to a pointer.
//
// `grows`: the chip starts at half of its longest length and grows with its
// text. A chip with a text that the reader types (the name filter) then
// keeps its size for the first letters, and the row moves less.
//
// Pure presentational: texts in, event out. The island that renders it binds
// the signals (DismissChips).
export default function DismissChip({
  text,
  name,
  onDismiss,
  grows = false,
  class: className,
}: {
  /** what is on: "Filter: geneva", "Pins" */
  text: string;
  /** the name of the X button: the text and what it does ("…, remove") */
  name: string;
  onDismiss: () => void;
  /** the chip starts at half of its longest length */
  grows?: boolean;
  class?: string;
}) {
  return (
    <span
      class={clsx("dismiss-chip", grows && "dismiss-chip-grows", className)}
    >
      <span class="dismiss-chip-text" title={text}>
        {text}
      </span>
      <button
        type="button"
        class="dismiss-chip-x"
        aria-label={name}
        onClick={onDismiss}
      >
        {/* the X of the close button of the drawer */}
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M3 3l10 10M13 3L3 13"
            stroke="currentColor"
            stroke-width="1.5"
          />
        </svg>
      </button>
    </span>
  );
}
