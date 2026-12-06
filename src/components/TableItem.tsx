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
  /** optional right-side info (distance, relation, …) */
  right?: ComponentChildren;
  /** pinned for comparison (shown only when the table offers pinning) */
  pinned?: boolean;
};

// One striped table row (Figma "table-item"): category dot, wrapping name,
// optional right-aligned info. With onClick the row turns interactive
// (keyboard-operable button semantics). With onTogglePin the row gets a pin
// button at its end; the row's own button role then moves to an inner
// element, because a button cannot contain another button. On a device with
// a pointer the pin shows on the row under the pointer, on keyboard focus,
// and on a pinned row (CSS).
export default function TableItem({
  name,
  category,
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
  const cells = (
    <>
      <span
        class="table-item-dot"
        data-category={category ?? undefined}
        aria-hidden="true"
      ></span>
      <span class="table-item-name">{name}</span>
      {right != null && <span class="table-item-right">{right}</span>}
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
      onClick={onClick}
      onPointerEnter={onPointerEnter}
      {...(onClick != null && {
        role: "button",
        tabIndex: 0,
        onKeyDown: (e: KeyboardEvent) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick();
          }
        },
      })}
    >
      <span
        class="table-item-dot"
        data-category={category ?? undefined}
        aria-hidden="true"
      ></span>
      <span class="table-item-name">{name}</span>
      {right != null && <span class="table-item-right">{right}</span>}
    </li>
  );
}
