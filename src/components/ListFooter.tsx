import clsx from "clsx";
import Button from "./Button";
import { t } from "../lib/i18n.js";

// The end of the pinned list (Figma "List/Footer"): the button that removes
// all pins. It is after the rows, so that the user sees what the button
// clears before the button itself.
export default function ListFooter({
  onClearPins,
  class: className,
}: {
  onClearPins: () => void;
  class?: string;
}) {
  return (
    <div class={clsx("list-footer", className)}>
      <Button type="button" class="button-outline" onClick={onClearPins}>
        {t("clearPins")}
      </Button>
    </div>
  );
}
