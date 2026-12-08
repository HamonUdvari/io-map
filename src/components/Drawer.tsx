import { useEffect, useId, useRef } from "preact/hooks";
import { useSignal } from "@preact/signals";
import type { ComponentChildren } from "preact";
import clsx from "clsx";
import { t } from "../lib/i18n.js";

export type DrawerState = "closed" | "half" | "open";

// From this width (= --breakpoint-desktop) the drawer is a static side panel.
// Below it, the drawer is a bottom sheet.
export const DRAWER_PANEL_QUERY = "(min-width: 80rem)";

// The drawer sends this event on its element when the height of the half
// detent changes (the counts of the list have a label on two lines, or no
// more). See sheetRestHeight.
export const DRAWER_REST_EVENT = "drawer-rest-change";

// The height of the sheet that shows at a detent, in px, from sizes that do
// not change with the content: the half detent (a fixed height, or the height
// of the counts of the list when that is more), and the smallest header for
// the closed detent (the real header is taller with a wrapped title). For
// code that must not follow the sheet while it moves or while its header
// grows, such as the limits of the map. The open detent counts as half: the
// sheet then covers the map, and a change between half and open must change
// nothing.
export const sheetRestHeight = (
  el: HTMLElement,
  state: DrawerState = el.dataset.state as DrawerState,
) => {
  const header = el.querySelector(".drawer-header");
  if (state === "closed" && header != null)
    return parseFloat(getComputedStyle(header).minHeight) || 0;
  const half = parseFloat(
    getComputedStyle(el).getPropertyValue("--drawer-half"),
  );
  return Math.min(el.clientHeight, half || 0);
};

const useMediaQuery = (query: string) => {
  const match = useSignal(matchMedia(query).matches);
  useEffect(() => {
    const mq = matchMedia(query);
    const onChange = () => (match.value = mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);
  return match.value;
};

// Non-modal bottom sheet with three detents (Figma "Drawer", layout=sheet):
// closed = header peek, half = header + a few table rows (the default, so
// mobile shows what is inside), open = fills the grid row. Container only —
// header and children are slots, contents stay uncoupled.
//
// From the desktop breakpoint it is a static panel instead (Figma 47-10512):
// always expanded, no drag, no grabber, never inert. This is a deliberate JS
// branch — inert and the pointer handlers are DOM concerns CSS cannot switch,
// and a resize across the breakpoint must self-heal (a sheet left collapsed
// at tablet width would otherwise stay inert when widened). What CSS can
// switch, CSS switches: the grabber is always in the markup, and CSS hides
// it on the desktop panel.
//
// Mechanics: the grid places the END state (expanded); .drawer positions the
// detents with translate-y (the CSS translate property — Tailwind v4
// translate-y-* compiles to it, so the drag must write style.translate, not
// transform). Dragging the header first freezes the sheet at its current
// visual offset (it may be mid-transition), then follows the pointer with the
// transition off (data-dragging); release hands back to CSS, which animates
// to the nearest detent. The grabber button (keyboard, screen readers) and a
// plain tap on the header jump between the extremes (closed <-> open), never
// the middle detent.
//
// Card gestures (the map-app convention the partners asked for):
// - a quick flick moves one detent in its direction, however short;
// - the content drags the sheet too: below the open detent every touch on it
//   moves the sheet (it cannot scroll there anyway), and at the open detent a
//   pull down from the top of the scroll collapses it. Touch events, because a
//   pointer gesture is lost to the browser as soon as native scrolling starts.
//
// End-of-drag runs on pointerup, pointercancel, or lostpointercapture —
// whichever comes first. Chrome can release the capture before firing
// pointercancel, so none of them may guard on hasPointerCapture; the drag ref
// (with its pointerId) is the single source of truth, and settle() nulls it
// so the late duplicates become no-ops. Without this, a cancelled drag
// strands the sheet between detents.
export default function Drawer({
  state: controlled,
  onStateChange,
  onClose,
  header,
  titleId,
  headerEnd,
  children,
  class: className,
}: {
  /** controlled detent; omit and the drawer manages its own */
  state?: DrawerState;
  onStateChange?: (state: DrawerState) => void;
  /** renders a close (×) button at the end of the header row, on all
      layouts (Figma "Drawer/Close") */
  onClose?: () => void;
  /** the header slot: the title of an organisation, or the counts of the
      list. The closed sheet shows the header down to the element with the
      mark data-drawer-peek; with no mark, the whole header */
  header?: ComponentChildren;
  /** the id of the element in the header that names the grabber button.
      Without it, the whole header slot is the name: give it when the slot
      holds more than a title */
  titleId?: string;
  /** a control at the end of the header row, before the close cross (the
      pin button of an open organisation) */
  headerEnd?: ComponentChildren;
  children?: ComponentChildren;
  class?: string;
}) {
  const root = useRef<HTMLElement>(null);
  const headerEl = useRef<HTMLDivElement>(null);
  const contentEl = useRef<HTMLDivElement>(null);
  const contentId = useId();
  const slotId = useId();

  // The closed sheet shows the header: measure it and write --drawer-peek on
  // the drawer. The CSS translate calc and the drag stops both read the
  // variable, so a title that wraps to two lines is never clipped. When an
  // element of the header has the mark data-drawer-peek (the heading row of
  // the counts of the list), the closed sheet shows the header only down to
  // the end of that element.
  //
  // The half detent shows the header down to the end of the element with the
  // mark data-drawer-rest (the counts of the list): write that height as
  // --drawer-rest. The CSS takes it when it is more than the fixed height of
  // the detent (a label of the counts on two lines). A header with no mark
  // (an open organisation) keeps the last value, so the sheet does not move
  // when an organisation opens. (A page that starts with an open organisation
  // has no value yet: the sheet takes its place when the list shows.) The
  // first measure puts the sheet at its place with no slide: the page does
  // not start with a sheet that moves. A change of the value changes no size
  // that an observer can see, so the drawer sends the event
  // DRAWER_REST_EVENT: code that reads the rest height (the limits of the
  // map) reads it again.
  useEffect(() => {
    const el = root.current;
    const head = headerEl.current;
    if (el == null || head == null) return;
    let first = true;
    const ro = new ResizeObserver(() => {
      if (first) el.style.transition = "none";
      // the boxes move with the sheet, so their differences do not
      const top = head.getBoundingClientRect().top;
      const mark = head.querySelector("[data-drawer-peek]");
      const peek =
        mark == null
          ? head.offsetHeight
          : mark.getBoundingClientRect().bottom - top;
      el.style.setProperty("--drawer-peek", `${peek}px`);
      const rest = head.querySelector("[data-drawer-rest]");
      if (rest != null) {
        const height = `${rest.getBoundingClientRect().bottom - top}px`;
        if (el.style.getPropertyValue("--drawer-rest") !== height) {
          el.style.setProperty("--drawer-rest", height);
          el.dispatchEvent(new CustomEvent(DRAWER_REST_EVENT));
        }
      }
      if (first) {
        // the read makes the browser apply the place before the transition
        // comes back
        void el.offsetHeight;
        el.style.transition = "";
        first = false;
      }
    });
    ro.observe(head);
    return () => ro.disconnect();
  }, []);
  const internal = useSignal<DrawerState>("half");
  const isStatic = useMediaQuery(DRAWER_PANEL_QUERY);
  const state = isStatic ? "open" : (controlled ?? internal.value);
  const set = (next: DrawerState) => {
    internal.value = next;
    onStateChange?.(next);
  };

  // active drag; px offsets measure from the expanded position (0 = open).
  // `from` is the detent the drag started at; (lastY, lastT, velocity) track
  // the finger speed in px/ms (positive = downwards) for the flick.
  const drag = useRef<{
    id: number;
    y: number;
    base: number;
    offset: number;
    stops: Record<DrawerState, number>;
    moved: boolean;
    from: DrawerState;
    lastY: number;
    lastT: number;
    velocity: number;
  } | null>(null);

  // resizing across the breakpoint mid-drag removes the handlers — finish
  // the drag here or the inline offset would strand the panel
  useEffect(() => {
    if (isStatic && drag.current) {
      drag.current = null;
      root.current!.style.translate = "";
      root.current!.removeAttribute("data-dragging");
    }
  }, [isStatic]);

  const nearest = (offset: number, stops: Record<DrawerState, number>) =>
    (["open", "half", "closed"] as const).reduce((a, b) =>
      Math.abs(offset - stops[a]) <= Math.abs(offset - stops[b]) ? a : b,
    );

  // where a released drag lands: a flick (fast release) moves one detent in
  // its direction from where the drag started; a slow release snaps to the
  // nearest detent
  const FLICK = 0.5; // px/ms
  const ORDER = ["open", "half", "closed"] as const; // top to bottom
  const landing = (d: NonNullable<typeof drag.current>) => {
    // a finger that rested before lifting is not flicking: move events stop
    // while it is still, so the last measured speed would be stale
    const resting = performance.now() - d.lastT > 80;
    if (resting || Math.abs(d.velocity) < FLICK)
      return nearest(d.offset, d.stops);
    const i = ORDER.indexOf(d.from) + (d.velocity > 0 ? 1 : -1);
    return ORDER[Math.min(ORDER.length - 1, Math.max(0, i))];
  };

  const stopsOf = (el: HTMLElement) => {
    const cs = getComputedStyle(el);
    const px = (v: string) => parseFloat(cs.getPropertyValue(v)); // @property-registered -> computed px
    return {
      open: 0,
      half: Math.max(0, el.clientHeight - px("--drawer-half")),
      closed: Math.max(0, el.clientHeight - px("--drawer-peek")),
    };
  };

  // start following a pointer/finger from the sheet's current visual offset
  const begin = (id: number, clientY: number) => {
    const el = root.current!;
    // freeze at the current visual offset — mid-transition grabs must not
    // jump. Measured geometrically: rect.top includes the live translate,
    // offsetTop is the layout (expanded) position. Parsing cs.translate
    // fails at rest — its computed value keeps calc(100% - …) unresolved.
    // Assumes the offsetParent chain starts at the unscrolled viewport top
    // (true in the overlay grid and the Storybook decorator).
    const y = el.getBoundingClientRect().top - el.offsetTop;
    drag.current = {
      id,
      y: clientY,
      base: y,
      offset: y,
      stops: stopsOf(el),
      moved: false,
      from: state,
      lastY: clientY,
      lastT: performance.now(),
      velocity: 0,
    };
    el.style.translate = `0 ${y}px`;
    el.setAttribute("data-dragging", "");
  };

  const follow = (clientY: number) => {
    const d = drag.current!;
    const dy = clientY - d.y;
    if (Math.abs(dy) > 4) d.moved = true;
    const now = performance.now();
    if (now > d.lastT) {
      // smoothed: one late sample must not decide the flick
      d.velocity =
        0.6 * ((clientY - d.lastY) / (now - d.lastT)) + 0.4 * d.velocity;
      d.lastY = clientY;
      d.lastT = now;
    }
    d.offset = Math.min(d.stops.closed, Math.max(0, d.base + dy));
    root.current!.style.translate = `0 ${d.offset}px`;
  };

  const settle = (next: DrawerState) => {
    drag.current = null;
    root.current!.style.translate = "";
    root.current!.removeAttribute("data-dragging");
    set(next); // last — a throwing onStateChange must not skip the cleanup
  };

  const onPointerDown = (e: PointerEvent) => {
    // no isPrimary guard: a finger resting elsewhere (holding the phone, on
    // the map) must not turn the header dead; drag.current serializes drags
    if (e.button !== 0 || drag.current) return;
    // controls keep their native click — capturing would retarget it. Today
    // that is the close button; the header slot can hold other controls
    // (the grabber lets pointers through, so it never is the target)
    if ((e.target as Element).closest("button, a, input, select, textarea"))
      return;
    e.preventDefault(); // no text selection while dragging
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    begin(e.pointerId, e.clientY);
  };

  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    follow(e.clientY);
  };

  const onPointerUp = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    // moved: flick or snap (landing); plain tap: jump to the far extreme
    settle(d.moved ? landing(d) : state === "open" ? "closed" : "open");
  };

  const onPointerCancel = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    settle(nearest(d.offset, d.stops));
  };

  // Touch on the content moves the sheet (see the header comment). The
  // listeners live for the component's life, so they reach the current
  // render's functions and detent through this ref.
  const live = useRef({ state, begin, follow, settle, landing });
  live.current = { state, begin, follow, settle, landing };
  useEffect(() => {
    const el = contentEl.current;
    if (el == null || isStatic) return;
    // touch ids live in their own (negative) range of drag ids — a pointer
    // drag on the header and a touch on the content never answer each other
    const dragId = (t: Touch) => -1 - t.identifier;
    let pending: { id: number; y: number } | null = null;
    const mine = (e: TouchEvent) =>
      [...e.changedTouches].find((t) => t.identifier === pending?.id);
    const start = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      pending =
        drag.current == null && e.touches.length === 1
          ? { id: t.identifier, y: t.clientY }
          : null; // a second finger voids the gesture
    };
    const move = (e: TouchEvent) => {
      const t = mine(e);
      if (t == null || pending == null) return;
      if (drag.current == null) {
        const dy = t.clientY - pending.y;
        if (Math.abs(dy) < 3) return; // not a drag yet
        // open: the content scrolls; only a pull DOWN from the top of the
        // scroll takes the sheet. Below open, every drag takes it.
        if (live.current.state === "open" && !(dy > 0 && el.scrollTop <= 0)) {
          pending = null;
          return;
        }
        live.current.begin(dragId(t), pending.y);
      }
      if (drag.current?.id !== dragId(t)) return;
      if (e.cancelable) e.preventDefault(); // the sheet moves — nothing scrolls
      live.current.follow(t.clientY);
    };
    const end = (e: TouchEvent) => {
      const t = mine(e);
      if (t == null) return;
      pending = null;
      const d = drag.current;
      if (d == null || d.id !== dragId(t)) return;
      live.current.settle(
        e.type === "touchcancel"
          ? nearest(d.offset, d.stops)
          : live.current.landing(d),
      );
    };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    return () => {
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
    };
  }, [isStatic]);

  return (
    <section class={clsx("drawer", className)} ref={root} data-state={state}>
      <div
        class="drawer-header"
        ref={headerEl}
        onPointerDown={isStatic ? undefined : onPointerDown}
        onPointerMove={isStatic ? undefined : onPointerMove}
        onPointerUp={isStatic ? undefined : onPointerUp}
        onPointerCancel={isStatic ? undefined : onPointerCancel}
        onLostPointerCapture={isStatic ? undefined : onPointerCancel}
      >
        {/* grabber (Figma "Drawer/Grabber"): the first item of the header,
            in the layout flow. It shows that the sheet can move. For the
            keyboard and for screen readers it is the button that opens and
            closes the sheet; pointers pass through it (CSS), so a drag can
            start on it. CSS hides it on the desktop panel.
            Its name is the visible title, and aria-expanded gives the state:
            a name that changes with the state ("Expand" / "Collapse") says
            the state twice, and at the half detent it said "Expand,
            expanded". aria-label is the name when the header slot is empty */}
        <button
          type="button"
          class="drawer-grabber"
          aria-expanded={state !== "closed"}
          aria-controls={contentId}
          aria-labelledby={titleId ?? slotId}
          aria-label={t("panel")}
          onClick={() => set(state === "open" ? "closed" : "open")}
        />
        <div class="drawer-header-row">
          {/* the header slot (Figma "Drawer header title", or the counts of
              the list). It names the grabber button, unless titleId gives
              one element of it */}
          <div class="drawer-header-title" id={slotId}>
            {header}
          </div>
          {headerEnd}
          {onClose != null && (
            <button
              type="button"
              class="drawer-close"
              aria-label={t("close")}
              onClick={onClose}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3 3l10 10M13 3L3 13"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
              </svg>
            </button>
          )}
        </div>
      </div>

      <div
        class="drawer-content"
        ref={contentEl}
        id={contentId}
        inert={state === "closed"}
        // at half most content sits below the viewport and nothing can
        // scroll it into view — expand when focus moves there (keyboard tab)
        onFocusIn={() => state === "half" && set("open")}
      >
        {children}
      </div>
    </section>
  );
}
