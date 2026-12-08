import clsx from "clsx";
import { t } from "../lib/i18n.js";

/** one piece of a title: plain text, or another entry (its name is a link) */
export type TitlePart = string | { id: string; name: string };

export type TimelineEvent = {
  /** humanized headline; null = untitled (a plain yearly mention) */
  title?: string | null;
  /** the title in pieces, when it names other entries: "Split into", then
      the entries (org-info.js eventGroups). Without it, `title` shows. */
  parts?: TitlePart[] | null;
  note?: string | null;
};

// One year of an organisation's history (Figma "TimelineEntry"): the year on
// the left, and on the right one block per event of that year — regrouping
// keeps same-year changes under a single year. The entries go into a list
// with the class "timeline-entries": its two columns line up the years and the
// events of all entries (global.css).
export default function TimelineEntry({
  year,
  events,
  id,
  current = false,
  onSelect,
  onSelectOrg,
  orgHref = "#infobox-top",
  onHoverOrg,
  class: className,
}: {
  year: number;
  events: TimelineEvent[];
  /** the target of a link to this year (the status row of the infobox) */
  id?: string;
  /** the entry that is valid in the year that the map shows: the last one
      up to that year. It has a mark (a thicker line under its year), so the
      reader sees where the map is on the timeline, and assistive technology
      reads it as the current item */
  current?: boolean;
  /** with it, the year is a button: a click shows the map in this year */
  onSelect?: () => void;
  /** with it, the name of another entry in a title is a link: a click
      opens that entry (identifier = uniqueName) */
  onSelectOrg?: (id: string) => void;
  /** the address of such a link: the place where the opened entry shows.
      The default is the start of the infobox. */
  orgHref?: string;
  /** the pointer or the focus is on the name of another entry (null: it
      left): the host shows the marker of that entry, as for a table row */
  onHoverOrg?: (id: string | null) => void;
  class?: string;
}) {
  return (
    <li
      class={clsx("timeline-entry", className)}
      id={id}
      aria-current={current ? "true" : undefined}
    >
      <h4 class="timeline-entry-year">
        {/* an action, not a navigation: a button, with the look of a link */}
        {onSelect != null && (
          <button
            type="button"
            onClick={onSelect}
            aria-label={t("showMapIn", { year })}
          >
            {year}
          </button>
        )}
        {onSelect == null && year}
      </h4>
      <div class="timeline-entry-events">
        {events.map((event, i) => (
          <div class="timeline-entry-event" key={i}>
            {event.title != null && event.parts == null && (
              <h5 class="timeline-entry-title">{event.title}</h5>
            )}
            {event.parts != null && (
              <h5 class="timeline-entry-title">
                {event.parts.map((part, j) => {
                  if (typeof part === "string") return part;
                  // without an action, the name is plain text
                  if (onSelectOrg == null) return part.name;
                  // A link, not a button: a link is text, so a long name
                  // wraps with the sentence (a button is one box). The host
                  // opens the entry; the address of the link is the place
                  // where it shows.
                  return (
                    <a
                      href={orgHref}
                      key={j}
                      onClick={(event) => {
                        event.preventDefault();
                        onSelectOrg(part.id);
                      }}
                      onPointerEnter={() => onHoverOrg?.(part.id)}
                      onPointerLeave={() => onHoverOrg?.(null)}
                      onFocus={() => onHoverOrg?.(part.id)}
                      onBlur={() => onHoverOrg?.(null)}
                    >
                      {part.name}
                    </a>
                  );
                })}
              </h5>
            )}
            {event.note != null && <p>{event.note}</p>}
          </div>
        ))}
      </div>
    </li>
  );
}
