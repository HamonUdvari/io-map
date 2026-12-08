import type { ComponentChildren } from "preact";
import clsx from "clsx";
import PinButton from "./PinButton";

export type TableRow = {
  /** stable identifier (uniqueName); rows without one are identified by name */
  id?: string;
  /** display name (the organisation's name in the viewed year) */
  name: string;
  /** pr | ngo | io | special; null/undefined = categoryless (dark dot) */
  category?: string | null;
  /** optional status of the row, on its own line below the name ("not on
      the map in 1930") */
  status?: ComponentChildren;
  /** optional right-side info, short (a distance, "same addr.") */
  right?: ComponentChildren;
  /** pinned for comparison (shown only when the table offers pinning) */
  pinned?: boolean;
};

// One striped table row (Figma "table-item"): category dot, wrapping name,
// optional status line below the name, optional right-aligned info. With
// onClick the row turns interactive (keyboard-operable button semantics).
// With onTogglePin the row gets a pin button at its end; the row's own
// button role then moves to an inner element, because a button cannot
// contain another button. On a device with a pointer the pin shows on the
// row under the pointer, on keyboard focus, and on a pinned row (CSS).
//
// The two places for a text beside the name (issue #102):
// - `status` is a sentence about the row. It is always on its own line below
//   the name, with its left edge at the left edge of the name. A reader thus
//   finds it in the same place in each row, and a long name has the full
//   width of the row.
// - `right` is a short info (a distance). It stays at the right of the name,
//   on the first line.
export default function TableItem({
  name,
  category,
  status,
  right,
  pinned = false,
  onClick,
  onPointerEnter,
  onTogglePin,
  class: className,
}: TableRow & {
  onClick?: () => void;
  onPointerEnter?: () => void;
  onTogglePin?: () => void;
  class?: string;
}) {
  // an empty text gives no element: it would take a gap of the row
  const hasText = (text: ComponentChildren) => text != null && text !== "";
  const button = onClick != null && {
    role: "button" as const,
    tabIndex: 0,
    onClick,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onClick();
      }
    },
  };
  // The status is inside the control of the row, after the name: a screen
  // reader says the name and then the status.
  const cells = (
    <>
      <span
        class="table-item-dot"
        data-category={category ?? undefined}
        aria-hidden="true"
      ></span>
      <span class="table-item-text">
        <span class="table-item-name">{name}</span>
        {hasText(status) && <span class="table-item-status">{status}</span>}
      </span>
      {hasText(right) && <span class="table-item-right">{right}</span>}
    </>
  );

  if (onTogglePin != null) {
    return (
      <li class={clsx("table-item", className)} onPointerEnter={onPointerEnter}>
        <div class="table-item-main" {...button}>
          {cells}
        </div>
        <PinButton
          class="table-item-pin"
          pinned={pinned}
          name={name}
          onToggle={onTogglePin}
        />
      </li>
    );
  }

  return (
    <li
      class={clsx("table-item", className)}
      onPointerEnter={onPointerEnter}
      {...button}
    >
      {cells}
    </li>
  );
}
