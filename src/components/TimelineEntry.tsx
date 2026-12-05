import clsx from "clsx";

export type TimelineEvent = {
  /** humanized headline; null = untitled (a plain yearly mention) */
  title?: string | null;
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
  onSelect,
  class: className,
}: {
  year: number;
  events: TimelineEvent[];
  /** the target of a link to this year (the status row of the infobox) */
  id?: string;
  /** with it, the year is a button: a click shows the map in this year */
  onSelect?: () => void;
  class?: string;
}) {
  return (
    <li class={clsx("timeline-entry", className)} id={id}>
      <h4 class="timeline-entry-year">
        {/* an action, not a navigation: a button, with the look of a link */}
        {onSelect != null && (
          <button
            type="button"
            onClick={onSelect}
            aria-label={`Show the map in ${year}`}
          >
            {year}
          </button>
        )}
        {onSelect == null && year}
      </h4>
      <div class="timeline-entry-events">
        {events.map((event, i) => (
          <div class="timeline-entry-event" key={i}>
            {event.title != null && (
              <h5 class="timeline-entry-title">{event.title}</h5>
            )}
            {event.note != null && <p>{event.note}</p>}
          </div>
        ))}
      </div>
    </li>
  );
}
