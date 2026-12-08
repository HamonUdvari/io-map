import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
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
  region?: string | null;
  address?: string | null;
  /** the year of the row that gives the address */
  addressYear?: number | null;
  building?: string | null;
  representative?: string | null;
  /** the year of the row that gives the representative */
  representativeYear?: number | null;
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

// How far below its place a section can be and still be the section in view
// (px): see sectionInView.
const SECTION_REACH = 120;

// The chip of the section in view. The place of a section is where a click
// on its chip puts it: at the top of the scroll area, below the bar of the
// chips (its scroll-margin-top). The section in view is the last one that is
// at its place, or not more than SECTION_REACH below it. The first chip is
// the start of the box: it is the one in view until the next section comes.
// At the end of the scroll the last section is the one in view: when it is
// short, it cannot come to the top.
//
// CSS can do this alone in some browsers (scroll-target-group and
// :target-current), but its rule cannot be set. In a box with a short scroll
// it shares that short distance between the chips: the last chip then comes
// on when the title of its section is still far down in the box.
function sectionInView(scroller: HTMLElement, chips: HTMLAnchorElement[]) {
  const atEnd =
    scroller.scrollTop > 0 &&
    scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1;
  if (atEnd) return chips.at(-1) ?? null;
  const edge = scroller.getBoundingClientRect().top;
  let inView = chips[0] ?? null;
  for (const chip of chips.slice(1)) {
    const section = document.getElementById(chip.hash.slice(1));
    if (section == null) continue;
    const place =
      section.getBoundingClientRect().top -
      edge -
      parseFloat(getComputedStyle(section).scrollMarginTop);
    if (place <= SECTION_REACH) inView = chip;
  }
  return inView;
}

// How far a box must scroll to get the chips, as a share of its visible
// height: see isLongBox.
const ANCHORS_MIN_SCROLL = 0.5;

// Is the box long? The chips are jump buttons. They help when the box has
// much more content than it shows. In a box that scrolls only a little they
// take space, and a jump goes nearly nowhere: such a box has no chips. A
// scroll alone is thus not sufficient: the scroll distance must be more than
// a margin, a share of the visible height (ANCHORS_MIN_SCROLL).
//
// The measure is the scroll distance of the box without the chips and their
// title (`navSpace`: the height that they take now, 0 when they do not
// show). The answer thus does not change when the chips come or go.
function isLongBox(scroller: HTMLElement, navSpace: number) {
  const distance = scroller.scrollHeight - scroller.clientHeight - navSpace;
  return distance > scroller.clientHeight * ANCHORS_MIN_SCROLL;
}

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

  // The chip of the section in view is on (dark): the chips show where the
  // reader is in the box. The effect finds the section at each scroll step
  // (sectionInView) and the chip gets aria-current: assistive technology
  // reads it, and the stylesheet takes the look from it (global.css
  // .infobox-anchors), so the look and the state cannot disagree.
  //
  // The same effect finds if the box is long (isLongBox). Only a long box
  // has the chips and their title. With no scroll area around the box (a
  // story), the chips show. The first read is before the paint, so a short
  // box does not show the chips for a moment when it opens.
  const anchors = useRef<HTMLElement>(null);
  const anchorsTitle = useRef<HTMLHeadingElement>(null);
  const [chipInView, setChipInView] = useState<string | null>(null);
  const [longBox, setLongBox] = useState(true);
  const hasNearest = nearest.length > 0;
  useLayoutEffect(() => {
    const box = root.current;
    const scroller = box?.closest<HTMLElement>(".drawer-content");
    if (box == null || scroller == null) return;
    const read = () => {
      // the chips and their title come and go: read them at each step
      const nav = anchors.current;
      const title = anchorsTitle.current;
      // the height that the two take in the column of the box: their own
      // heights, one column gap, and the margin of the chips (negative)
      const navSpace =
        nav != null && title != null
          ? title.offsetHeight +
            nav.offsetHeight +
            (parseFloat(getComputedStyle(box).rowGap) || 0) +
            (parseFloat(getComputedStyle(nav).marginTop) || 0)
          : 0;
      setLongBox(isLongBox(scroller, navSpace));
      const chips = [
        ...(nav?.querySelectorAll<HTMLAnchorElement>('a[href^="#"]') ?? []),
      ];
      const chip = sectionInView(scroller, chips);
      setChipInView(chip?.getAttribute("href") ?? null);
    };
    // one read for each frame, also when the browser sends more events
    let frame = 0;
    const readSoon = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
    };
    read();
    scroller.addEventListener("scroll", readSoon, { passive: true });
    // The sections also move with no scroll: the picture loads, or the box
    // gets another width and the text wraps in another way.
    const sizes = new ResizeObserver(readSoon);
    sizes.observe(scroller);
    sizes.observe(box);
    return () => {
      cancelAnimationFrame(frame);
      scroller.removeEventListener("scroll", readSoon);
      sizes.disconnect();
    };
  }, [info.id ?? info.name, hasNearest, groups.length]);
  const inView = (href: string) => (chipInView === href ? "true" : undefined);
  // the link to the website of an organisation is one of the chips: with it,
  // the chips always show
  const showAnchors = longBox || url != null;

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
        <dd>
          {info.category}
          {info.region != null && (
            <>
              <br />
              {info.region}
            </>
          )}
        </dd>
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
        {known && info.representative != null && (
          <>
            <dt>
              {current(info.representativeYear)
                ? t("factRepresentative")
                : t("factLastRepresentative", {
                    year: info.representativeYear ?? "",
                  })}
            </dt>
            <dd>{info.representative}</dd>
          </>
        )}
      </dl>

      {/* only a long box has the chips and their title (isLongBox) */}
      {showAnchors && (
        <>
          <h3 class="infobox-anchors-title" ref={anchorsTitle}>
            {t("anchorsTitle")}
          </h3>
          <nav
            class="infobox-anchors"
            aria-label={t("anchorsLabel")}
            ref={anchors}
          >
            {/* the chips stay in view while the box scrolls: this one goes back
            to the start of the box */}
            <a href="#infobox-top" aria-current={inView("#infobox-top")}>
              {t("anchorTop")}
            </a>
            <a
              href="#infobox-timeline"
              aria-current={inView("#infobox-timeline")}
              onClick={onJump}
            >
              {t("anchorTimeline")}
            </a>
            {hasNearest && (
              <a
                href="#infobox-nearest"
                aria-current={inView("#infobox-nearest")}
                onClick={onJump}
              >
                {t("anchorNearest")}
              </a>
            )}
            {url != null && (
              <a href={url} target="_blank" rel="noreferrer">
                {t("anchorUrl")} <span aria-hidden="true">↗</span>
              </a>
            )}
          </nav>
        </>
      )}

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
