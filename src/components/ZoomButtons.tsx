import clsx from "clsx";
import { zoomIn, zoomOut, zoomToFit } from "../lib/state.js";
import Button from "./Button";

// The name of the action that moves the map until all the organisations that
// the filters let through are in the view. One name in the two places that
// offer it: the button here, and the button of an empty list (ListEmpty).
// "Zoom" says that only the map changes; "results" says that the filters
// count.
export const ZOOM_TO_RESULTS = "Zoom to results";

// Island: the desktop camera controls (Figma "Desktop Zoom Buttons") —
// zoom out, zoom in, and "Zoom to results" (fit every visible marker).
// Desktop-only visibility is layout's business (index.astro hides it below
// desktop).
export default function ZoomButtons({ class: className }: { class?: string }) {
  return (
    <div class={clsx("zoom-buttons", className)}>
      <Button class="button-round" aria-label="Zoom out" onClick={zoomOut}>
        −
      </Button>
      <Button class="button-round" aria-label="Zoom in" onClick={zoomIn}>
        +
      </Button>
      <Button class="text-io-sm" onClick={zoomToFit}>
        {ZOOM_TO_RESULTS}
      </Button>
    </div>
  );
}
