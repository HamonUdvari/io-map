import clsx from "clsx";
import { query, pinnedOrgs, clearPins } from "../lib/state.js";
import { categoryList } from "../lib/categories.js";
import { settingsVersion } from "../lib/settings.js";
import { t } from "../lib/i18n.js";
import DismissChip from "./DismissChip";

// A chip is never shorter than this number of characters, also when the
// category labels are short names: "Filter: " and some letters must show.
const MIN_CHARS = 16;

// Island: the chips that remove what is on (Figma "DismissChips"), beside
// the category chips. They bind the signals of the site:
// - the name filter: "Filter: geneva". The field of the filter is in the
//   list. When an organisation is open, the list does not show, and the
//   filter still acts on the map: this chip then shows it and removes it
//   (issue #52). It removes only the name filter: the category chips stay;
// - the pins: one chip for all of them. It removes all pins.
// With no name filter and no pin, the island has no element: the navigation
// has no empty row.
//
// A chip is not longer than the longest category label: the group gives the
// number of characters of that label to the stylesheet (--chip-chars). The
// chip of the name filter starts at half of this length and grows with its
// text.
export default function DismissChips({ class: className }: { class?: string }) {
  // the labels are settings: the tuning panel (?tune) can change them
  void settingsVersion.value;
  const text = query.value.trim();
  const pins: string[] = pinnedOrgs.value;
  if (text === "" && pins.length === 0) return null;

  const chars = Math.max(
    MIN_CHARS,
    ...categoryList().map((c) => [...c.label].length),
  );
  const filterText = t("chipFilter", { text });
  const pinsText = t("chipPins", { count: pins.length });
  return (
    <div
      class={clsx("dismiss-chips", className)}
      role="group"
      aria-label={t("chipsLegend")}
      style={{ "--chip-chars": chars }}
    >
      {text !== "" && (
        <DismissChip
          text={filterText}
          name={t("chipRemove", { label: filterText })}
          onDismiss={() => (query.value = "")}
          grows
        />
      )}
      {pins.length > 0 && (
        <DismissChip
          text={pinsText}
          name={t("chipRemove", { label: pinsText })}
          onDismiss={clearPins}
        />
      )}
    </div>
  );
}
