import clsx from "clsx";
import { cameraCan, zoomIn, zoomOut, zoomToFit } from "../lib/state.js";
import Button from "./Button";
import ZoomIcon from "./ZoomIcon";
import { t } from "../lib/i18n.js";

// "Zoom to results" (the text "zoomToResults") is the name of the action that
// moves the map until all the organisations that the filters let through are
// in the view. One name in the two places that offer it: the button here, and
// the button of an empty list (ListEmpty). "Zoom" says that only the map
// changes; "results" says that the filters count.

// Island: the desktop camera controls (Figma "Desktop Zoom Buttons") —
// zoom out, zoom in, and "Zoom to results" (fit every visible marker).
// Desktop-only visibility is layout's business (index.astro hides it below
// desktop).
//
// A button is disabled when its command cannot change the view: "Zoom out"
// at the zoom-out stop, "Zoom in" at the deepest level, and "Zoom to results"
// when the map already shows the view that the command goes to (or when the
// filters let no organisation through). The map says so (cameraCan in
// state.js); with no map on the page, all three are disabled. A story gives
// the three states and the three commands itself.
export default function ZoomButtons({
  zoomOutDisabled = !cameraCan.value.out,
  zoomInDisabled = !cameraCan.value.in,
  zoomToResultsDisabled = !cameraCan.value.fit,
  onZoomOut = zoomOut,
  onZoomIn = zoomIn,
  onZoomToResults = zoomToFit,
  class: className,
}: {
  /** the map is at the zoom-out stop */
  zoomOutDisabled?: boolean;
  /** the map is at the deepest zoom level */
  zoomInDisabled?: boolean;
  /** the map already shows the view of "Zoom to results" */
  zoomToResultsDisabled?: boolean;
  onZoomOut?: () => void;
  onZoomIn?: () => void;
  onZoomToResults?: () => void;
  class?: string;
}) {
  return (
    <div class={clsx("zoom-buttons", className)}>
      <Button
        type="button"
        class="button-round"
        aria-label={t("zoomOut")}
        disabled={zoomOutDisabled}
        onClick={onZoomOut}
      >
        <ZoomIcon sign="minus" />
      </Button>
      <Button
        type="button"
        class="button-round"
        aria-label={t("zoomIn")}
        disabled={zoomInDisabled}
        onClick={onZoomIn}
      >
        <ZoomIcon sign="plus" />
      </Button>
      <Button
        type="button"
        class="text-io-sm"
        disabled={zoomToResultsDisabled}
        onClick={onZoomToResults}
      >
        {t("zoomToResults")}
      </Button>
    </div>
  );
}
