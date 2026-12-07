import clsx from "clsx";
import { t } from "../lib/i18n.js";

// Name filter (Figma "TextFilter"): a pill field with an outline, a funnel
// icon and a text input. The icon is a funnel, not a magnifier: the field
// filters the list, it does not search. The funnel is in the family of the
// round pin: a head with soft corners on a short stem.
// Pure presentational: value in, event out. No signals, no state — the
// binding happens in the island/story that renders it, so it can live in the
// drawer, the nav, or anywhere else.
export default function TextFilter({
  value,
  onInput,
  placeholder = t("textFilter"),
  class: className,
}: {
  value: string;
  onInput: (value: string) => void;
  placeholder?: string;
  class?: string;
}) {
  return (
    <label class={clsx("text-filter", className)}>
      <svg
        class="text-filter-icon"
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linejoin="round"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <path d="M5 4.25H15A1 1 0 0 1 15.74 5.923L10.74 11.423A1 1 0 0 1 9.26 11.423L4.26 5.923A1 1 0 0 1 5 4.25Z" />
        <path d="M10 11.75V15.75" />
      </svg>
      {/* a name is not prose: no correction, no capital letter, no spelling
          check */}
      <input
        type="search"
        class="text-filter-input"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        autocorrect="off"
        autocapitalize="none"
        spellcheck={false}
        onInput={(e) => onInput((e.target as HTMLInputElement).value)}
      />
    </label>
  );
}
