import clsx from "clsx";
import { categoryList } from "../lib/categories.js";
import { t } from "../lib/i18n.js";

export type Category = { id: string; label: string };

// Marker-type filter: native checkboxes (kept accessible via sr-only) inside
// pill labels — Space toggles, state is announced, no hand-written ARIA.
// Without `categories`: the organisation categories (Figma "CategoryFilter"),
// in display order, with their labels from the settings
// (src/lib/categories.js).
export default function CategoryFilter({
  selected,
  onToggle,
  categories = categoryList(),
  class: className,
}: {
  selected: string[];
  onToggle: (id: string) => void;
  categories?: Category[];
  class?: string;
}) {
  return (
    <fieldset class={clsx("category-filter", className)}>
      <legend class="sr-only">{t("filterLegend")}</legend>
      {categories.map((c) => (
        <label class="category-filter-item" key={c.id}>
          <input
            type="checkbox"
            class="sr-only"
            checked={selected.includes(c.id)}
            onChange={() => onToggle(c.id)}
          />
          <span
            class="category-filter-dot"
            data-category={c.id}
            aria-hidden="true"
          ></span>
          {c.label}
        </label>
      ))}
    </fieldset>
  );
}
