import { categories } from "../lib/state.js";
import { settingsVersion } from "../lib/settings.js";
import CategoryFilter from "./CategoryFilter";

// Island binding the global selected-categories signal to CategoryFilter.
export default function CategoryFilters({
  class: className,
}: {
  class?: string;
}) {
  // the labels are settings: the tuning panel (?tune) can change them
  void settingsVersion.value;
  const toggle = (id: string) => {
    categories.value = categories.value.includes(id)
      ? categories.value.filter((c: string) => c !== id)
      : [...categories.value, id];
  };
  return (
    <CategoryFilter
      selected={categories.value}
      onToggle={toggle}
      class={className}
    />
  );
}
