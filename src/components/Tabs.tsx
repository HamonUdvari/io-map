import { useId } from "preact/hooks";
import clsx from "clsx";

export type TabOption<T extends string = string> = {
  value: T;
  label: string;
};

// Tabs (Figma "Tabs", "Tabs/Item"): choices side by side in one frame with
// round ends. Each choice has the same width, and one is always selected.
//
// The choices are native radio buttons in a fieldset. The arrow keys thus
// move the selection, the group is one Tab stop, and a screen reader says
// the name of the group and "1 of 2", all with no script. The look comes
// from the checked input (CSS), so the look and the state cannot disagree.
//
// The legend is the name of the group. It is not on the screen: a heading
// above the tabs says it already.
export default function Tabs<T extends string>({
  legend,
  options,
  value,
  onChange,
  class: className,
}: {
  /** the name of the group, for screen readers */
  legend: string;
  options: TabOption<T>[];
  /** the selected choice */
  value: T;
  onChange: (value: T) => void;
  class?: string;
}) {
  const name = useId();
  return (
    <fieldset class={clsx("tabs", className)}>
      <legend class="sr-only">{legend}</legend>
      {options.map((option) => (
        <label class="tabs-item" key={option.value}>
          <input
            type="radio"
            class="sr-only"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          <span class="tabs-item-label">{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}
