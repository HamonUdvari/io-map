import clsx from "clsx";
import { t } from "../lib/i18n.js";

// The pin button (Figma "PinButton"): a round pin, like the round dots on
// the map. An outline when the organisation is not pinned, filled when it is.
// A pinned organisation always shows on the map, also when a filter would
// hide it.
//
// A toggle button. Its name stays the same and aria-pressed gives the state:
// a name that changes with the state would say the state twice.
//
// The class decides the look (Figma property kind): the icon alone at the end
// of a list row (.table-item-pin), or the icon in a circle in the header of
// an open organisation (.drawer-pin).
export default function PinButton({
  pinned,
  name,
  onToggle,
  class: className,
}: {
  pinned: boolean;
  /** the name of the organisation, for the name of the button */
  name: string;
  onToggle: () => void;
  class?: string;
}) {
  return (
    <button
      type="button"
      class={clsx("pin-button", className)}
      aria-pressed={pinned}
      aria-label={t("pin", { name })}
      onClick={onToggle}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
      >
        <circle
          class="pin-button-head"
          cx="8"
          cy="6"
          r="3.75"
          stroke="currentColor"
          stroke-width="1.5"
        />
        <path
          d="M8 9.75V14"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
        />
      </svg>
    </button>
  );
}
