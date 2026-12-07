import { useId } from "preact/hooks";
import clsx from "clsx";
import Tabs from "./Tabs";
import TextFilter from "./TextFilter";
import { t } from "../lib/i18n.js";

/** what the list shows: the organisations in the map view, or the pinned ones */
export type ListTab = "in-view" | "pinned";

// The head of a list (Figma "List/Controls"): the heading, the name filter
// and the tabs "In view" and "Pinned", on the grey ground of the table. The
// rows follow it. The controls act on the rows, so they are one group with
// them, apart from the counts above.
//
// Pure presentational: values in, events out. The island that renders it
// binds the signals.
export default function ListControls({
  heading = t("showing"),
  query,
  onQuery,
  tab,
  onTab,
  pinnedCount,
  class: className,
}: {
  heading?: string;
  /** the text of the name filter */
  query: string;
  onQuery: (value: string) => void;
  tab: ListTab;
  onTab: (tab: ListTab) => void;
  /** how many organisations are pinned: the number in the second tab */
  pinnedCount: number;
  class?: string;
}) {
  const headingId = useId();
  return (
    // search: the landmark for controls that filter (HTML element "search")
    <search
      class={clsx("list-controls", className)}
      aria-labelledby={headingId}
    >
      <h2 class="list-controls-heading" id={headingId}>
        {heading}
      </h2>
      <TextFilter value={query} onInput={onQuery} />
      <Tabs<ListTab>
        legend={heading}
        options={[
          { value: "in-view", label: t("inView") },
          { value: "pinned", label: t("pinned", { count: pinnedCount }) },
        ]}
        value={tab}
        onChange={onTab}
      />
    </search>
  );
}
