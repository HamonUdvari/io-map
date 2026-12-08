import { useEffect, useRef } from "preact/hooks";
import clsx from "clsx";
import TimelineEntry, { type TimelineEvent } from "./TimelineEntry";
import Table, { type TableRow } from "./Table";
import { t } from "../lib/i18n.js";

export type OrgInfo = {
  /** stable identifier (uniqueName) */
  id?: string;
  /** the name carried in the described year */
  name: string;
  category: string;
  key?: string | null;
  prefix?: string | null;
  /** the region (the column filterRegion), in the language of the page; the
      box shows it in the row "Region" */
  region?: string | null;
  address?: string | null;
  /** the year of the row that gives the address */
  addressYear?: number | null;
  building?: string | null;
  /** the name of the representative, or the sentence for an empty seat */
  representative?: string | null;
  /** the year of the row that gives the representative */
  representativeYear?: number | null;
  /** the seat is empty: `representative` is a state, not a name */
  representativeVacant?: boolean;
  activity: string;
  description?: string | null;
  /** the year the meta describes (latest row <= viewed year) */
  at?: number;
  firstYear?: number;
};

/** where the organisation stands in the viewed year (org-info.js orgStatus) */
export type OrgStatus = {
  kind:
    | "present"
    | "present-no-address"
    | "present-not-on-map"
    | "not-yet"
    | "closed"
    | "ended"
    | "no-information"
    | "gap";
  label: string;
  year: number;
};

// the id of the timeline entry of a year: the target of a year link
const timelineYearId = (year: number) => `infobox-year-${year}`;

// Selected organisation detail (Figma component "InfoBox"), rendered in the drawer's
// content slot on the category-tinted surface; the title lives in the drawer
// header. Pure presentational: data in via props (org-info.js derivations),
// photo/url render only when provided — the client columns for those come
// later.
export default function InfoBox({
  info,
  status,
  groups,
  nearest,
  onSelectNearest,
  onHoverNearest,
  onJump,
  yearAction,
  onSelectOrg,
  onHoverOrg,
  photo,
  url,
  class: className,
}: {
  info: OrgInfo;
  status: OrgStatus;
  groups: { year: number; events: TimelineEvent[] }[];
  nearest: TableRow[];
  /** row click in Nearest Organisations (jump to that organisation) */
  onSelectNearest?: (item: TableRow) => void;
  /** row hover in Nearest Organisations (marker echo on the map) */
  onHoverNearest?: (item: TableRow | null) => void;
  /** in-page anchor chip click. At the sheet's half detent the scroller's
      lower part is below the fold and max-scroll can't reach the last
      sections — the host expands the sheet here (Safari doesn't focus links
      on click, so the focusin-expand path never fires there). */
  onJump?: () => void;
  /** what a click on a year of the timeline does (the host shows the map in
      that year); undefined for a year, or no function at all: the year is
      plain text */
  yearAction?: (year: number) => (() => void) | undefined;
  /** click on the name of another entry in the timeline (an entry before or
      after this one): the host opens that entry (identifier = uniqueName) */
  onSelectOrg?: (id: string) => void;
  /** the pointer or the focus is on such a name (null: it left): the host
      shows the marker of that entry, as for a row of Nearest Organisations */
  onHoverOrg?: (id: string | null) => void;
  photo?: { src: string; alt: string; credit?: string } | null;
  url?: string | null;
  class?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  // a freshly opened organisation starts reading from the top — the drawer's
  // scroller is the same element across selections and keeps its position
  useEffect(() => {
    root.current
      ?.closest(".drawer-content")
      ?.scrollTo({ top: 0, behavior: "instant" });
  }, [info.id ?? info.name]);

  const hasNearest = nearest.length > 0;

  // The entry of the timeline that is valid in the year that the map shows:
  // the last one up to that year. It is the place of the map on the
  // timeline, and it has a mark. Before the first entry there is none.
  const currentEntry = groups.findLast((group) => group.year <= status.year);

  // a value from a row of an earlier year is the last known one, with the
  // year of that row
  const current = (year?: number | null) => year === status.year;
  // before the first mention there IS no known state — showing the future
  // first row's address/people as current would be wrong
  const known = status.kind !== "not-yet";
  // The row of the representative. An empty seat ("vacant since") is a state
  // of an organisation that is in Geneva in the viewed year. In a year in
  // which the organisation is not there (closed, ended, a gap in the
  // sources) the sentence would say a past thing in the present: the row is
  // left out then. A last known name still shows.
  const inGeneva = status.kind.startsWith("present");
  const showRepresentative =
    known &&
    info.representative != null &&
    (inGeneva || !info.representativeVacant);
  // a year in the status text links to its entry in the timeline, when the
  // timeline has one (a year without an event or a note has no entry)
  const timelineYears = new Set(groups.map((group) => group.year));

  return (
    <div class={clsx("infobox", className)} ref={root} id="infobox-top">
      {photo != null && (
        <figure class="infobox-photo">
          <img
            src={photo.src}
            alt={photo.alt}
            loading="lazy"
            decoding="async"
          />
          {photo.credit != null && <figcaption>{photo.credit}</figcaption>}
        </figure>
      )}

      {info.description != null && (
        <p class="infobox-about">{info.description}</p>
      )}

      {/* the facts are name and value pairs: a description list, in two
          columns so that the values line up (global.css .infobox-meta) */}
      <dl class="infobox-meta">
        <dt>{t("factYear")}</dt>
        <dd>{status.year}</dd>
        <dt>{t("factStatus")}</dt>
        {/* data-status carries the kind for the styling: a status other
            than "present" is bold (global.css) */}
        <dd class="infobox-status" data-status={status.kind}>
          {status.label.split(/(\d{4})/).map((part, i) => {
            const linked = /^\d{4}$/.test(part) && timelineYears.has(+part);
            return (
              <span key={i}>
                {linked && (
                  <a href={`#${timelineYearId(+part)}`} onClick={onJump}>
                    {part}
                  </a>
                )}
                {!linked && part}
              </span>
            );
          })}
        </dd>
        <dt>{t("factCategory")}</dt>
        <dd>{info.category}</dd>
        {/* The region is a column of its own in the dataset (filterRegion):
            it has a row of its own, with its name (issue #56). Only the
            permanent representations have a region. */}
        {info.region != null && (
          <>
            <dt>{t("factRegion")}</dt>
            <dd>{info.region}</dd>
          </>
        )}
        {known && info.address != null && (
          <>
            <dt>
              {current(info.addressYear)
                ? t("factAddress")
                : t("factLastAddress", { year: info.addressYear ?? "" })}
            </dt>
            <dd>{info.address}</dd>
          </>
        )}
        {known && info.building != null && (
          <>
            <dt>{t("factBuilding")}</dt>
            <dd>{info.building}</dd>
          </>
        )}
        <dt>{t("factSources")}</dt>
        <dd>{info.activity}</dd>
        {showRepresentative && (
          <>
            {/* an empty seat is a state, not a last known name: the value
                says since which year, and the label has no year */}
            <dt>
              {info.representativeVacant || current(info.representativeYear)
                ? t("factRepresentative")
                : t("factLastRepresentative", {
                    year: info.representativeYear ?? "",
                  })}
            </dt>
            <dd>{info.representative}</dd>
          </>
        )}
      </dl>

      {/* The chips are plain jump buttons, and they always show. They have
          no state: a chip that follows the scroll, and chips that show only
          in a long box, changed the box when its content changed (the year,
          a picture that loads), and the chip that was on could be the wrong
          one. */}
      <h3 class="infobox-anchors-title">{t("anchorsTitle")}</h3>
      <nav class="infobox-anchors" aria-label={t("anchorsLabel")}>
        {/* the chips stay in view while the box scrolls: this one goes back
            to the start of the box */}
        <a href="#infobox-top">{t("anchorTop")}</a>
        <a href="#infobox-timeline" onClick={onJump}>
          {t("anchorTimeline")}
        </a>
        {hasNearest && (
          <a href="#infobox-nearest" onClick={onJump}>
            {t("anchorNearest")}
          </a>
        )}
        {url != null && (
          <a href={url} target="_blank" rel="noreferrer">
            {t("anchorUrl")} <span aria-hidden="true">↗</span>
          </a>
        )}
      </nav>

      <section class="infobox-section" id="infobox-timeline">
        <h3>{t("timelineTitle")}</h3>
        <ul class="timeline-entries" role="list">
          {groups.map((group) => (
            <TimelineEntry
              key={group.year}
              id={timelineYearId(group.year)}
              year={group.year}
              events={group.events}
              current={group === currentEntry}
              onSelect={yearAction?.(group.year)}
              onSelectOrg={onSelectOrg}
              onHoverOrg={onHoverOrg}
            />
          ))}
        </ul>
      </section>

      {/* an empty nearest list (absent year, unmapped address, or filters
          excluding everything) renders no section at all */}
      {nearest.length > 0 && (
        <section class="infobox-section infobox-nearest" id="infobox-nearest">
          <h3>{t("nearestTitle")}</h3>
          <Table
            items={nearest}
            onSelect={onSelectNearest}
            onHover={onHoverNearest}
          />
        </section>
      )}
    </div>
  );
}
