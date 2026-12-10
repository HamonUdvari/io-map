import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useEffect } from "preact/hooks";
import { useGlobals } from "storybook/preview-api";
import { useComputed, useSignal } from "@preact/signals";
import MapCanvas from "./MapCanvas";
import YearTimeline from "./YearTimeline";
import CategoryFilters from "./CategoryFilters";
import DismissChips from "./DismissChips";
import Organisations from "./Organisations";
import ZoomButtons from "./ZoomButtons";
import Button from "./Button";
import { YEAR_FIRST, YEAR_LAST } from "./Timeline";
import {
  highlight as siteHighlight,
  type Highlight,
} from "../lib/highlight.js";
import { centerOn, year as siteYear } from "../lib/state.js";
import { pointsIn, nameOf, YEAR_START } from "../lib/orgs.js";
import { t, compareNames, locale } from "../lib/i18n.js";
import { LOCALES, LOCALE_NAMES } from "../lib/locale.js";
import { CATEGORY_ORDER } from "../lib/categories.js";
import { useSiteState, type SiteState } from "./stories-site";
import {
  FOURTH_CATEGORY,
  MOST_NEIGHBOURS,
  STATUS_CASES,
  TITLE_MOST_LINES,
} from "./stories-data";

type Args = SiteState & {
  /** how many organisations are in the highlight (the first ones of the list) */
  highlighted?: number;
};

// The whole page in one story: the live map and the islands of the site on
// the real dataset, in the layout of the page
// (src/pages/[...lang]/index.astro). The islands read the state of the site,
// and the story gives it (stories-site.ts): the controls set the year, the
// filters, the open organisation and the pins, and all that the page does
// works after that.
//
// The markup around the islands (the navigation and the two grids) is in the
// page file, not in a component. It is the same here: keep the two in step.
// Two things are not as on the site:
// - the title opens no About text (the text is an Astro component);
// - the language button changes the language switch of the Storybook. On the
//   site it is a link to the page of the other language.
//
// `highlighted`: how many organisations are in the highlight of the map (the
// first ones of the list). The map shows them in front of a veil
// (src/lib/highlight.js). A highlight of the site wins over them: the row
// under the pointer, and the pins while the tab "Pinned" shows.
function SitePage({
  highlighted = 0,
  onLanguage,
  ...state
}: Args & { onLanguage: (language: string) => void }) {
  useSiteState(state);
  // the year of the site, not the year of the controls: the year slider of
  // the page changes it, and the highlight follows the list
  const year = siteYear.value;

  const first = useSignal<string[]>([]);
  const ids: string[] = pointsIn(year)
    .sort((a: any, b: any) => compareNames(nameOf(a), nameOf(b)))
    .slice(0, highlighted)
    .map((d: any) => d.uniqueName);
  useEffect(() => {
    first.value = ids;
  }, [ids.join("\n")]);
  const highlight = useComputed<Highlight | null>(
    () =>
      siteHighlight.value ??
      (first.value.length > 0 ? { source: "story", ids: first.value } : null),
  );

  // the map does not move to an organisation that a control opens: the story
  // sends the camera command that a click on a row of the list sends
  useEffect(() => {
    const point = pointsIn(siteYear.peek()).find(
      (d: any) => d.uniqueName === state.selected,
    );
    if (point != null) centerOn([point.long, point.lat]);
  }, [state.selected, state.year]);

  const title = t("siteTitle");
  const other: string =
    LOCALES.find((language: string) => language !== locale.value) ??
    locale.value;

  return (
    <div class="grid grid-cols-1 grid-rows-1">
      <MapCanvas
        class="col-start-1 col-end-1 row-start-1 row-end-1"
        highlight={highlight}
      />

      <div class="pointer-events-none z-10 col-start-1 col-end-1 row-start-1 row-end-1 grid h-dvh grid-rows-[auto_1fr] overflow-clip">
        <nav class="nav">
          <h1 class="nav-title inline-block">
            <Button
              class="button-title"
              type="button"
              aria-label={t("aboutOpen", { title })}
            >
              {title}
            </Button>
          </h1>

          <Button
            class="nav-lang"
            type="button"
            lang={other}
            aria-label={(LOCALE_NAMES as Record<string, string>)[other]}
            onClick={() => onLanguage(other)}
          >
            {other.toUpperCase()}
          </Button>

          <div class="nav-controls">
            <YearTimeline class="nav-timeline" />
            <CategoryFilters class="nav-filters" />
            <DismissChips class="nav-dismiss" />
          </div>
        </nav>

        <Organisations class="col-start-1 row-start-2" />

        <ZoomButtons class="col-start-1 row-start-2 mr-(--page-px) mb-(--page-py) hidden self-end justify-self-end desktop:flex" />
      </div>
    </div>
  );
}

const meta = {
  title: "Page/Site",
  parameters: { layout: "fullscreen" },
  argTypes: {
    year: {
      control: { type: "range", min: YEAR_FIRST, max: YEAR_LAST, step: 1 },
    },
    categories: { control: "inline-check", options: CATEGORY_ORDER },
    query: { control: "text" },
    selected: { control: "text" },
    pinned: { control: "object" },
    highlighted: { control: { type: "range", min: 0, max: 40, step: 1 } },
  },
  render: (args) => {
    const [, updateGlobals] = useGlobals();
    return (
      <SitePage
        {...args}
        onLanguage={(language) => updateGlobals({ locale: language })}
      />
    );
  },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

const start: Args = {
  year: YEAR_START,
  categories: [],
  query: "",
  selected: null,
  pinned: [],
  highlighted: 0,
};

const phone = { viewport: { value: "mobile1", isRotated: false } };

// The page as it starts: the map, the navigation, the list of the
// organisations in the view of the map, and (on desktop) the zoom buttons.
export const Site: Story = {
  args: start,
};

// The highlight of the map: the first organisations of the list show in front
// of the veil. Move the pointer over a row of the list: that organisation
// alone is then in front. 0 organisations: no veil, and a row under the
// pointer brings it back.
export const Veil: Story = {
  args: { ...start, highlighted: 5 },
};

// An open organisation: the information box in the drawer, and the selected
// marker on the map (the map moves to it). The close cross and a click on
// the map go back to the list.
export const OpenOrganisation: Story = {
  args: {
    ...start,
    selected: STATUS_CASES.present.name,
    year: STATUS_CASES.present.year,
  },
};

// Three pinned organisations, and the tab "Pinned" (the story selects it):
// the list shows only them, and the map shows them in front of the veil. The
// chip of one category is on: the pinned organisations of the other
// categories stay on the map.
export const Pinned: Story = {
  args: {
    ...start,
    categories: ["special"],
    pinned: [
      STATUS_CASES.present.name,
      FOURTH_CATEGORY.name,
      MOST_NEIGHBOURS.name,
    ],
  },
  play: async ({ canvasElement }) => {
    canvasElement
      .querySelector<HTMLInputElement>('.tabs input[value="pinned"]')
      ?.click();
  },
};

// The page on a small phone (320px): the navigation in three rows, and the
// drawer as a bottom sheet at its half detent.
export const Phone: Story = {
  args: start,
  globals: phone,
};

// The same, with the title that has the most lines on a phone open. The
// closed sheet shows the whole title: drag the sheet down to see it.
export const PhoneWithLongestTitle: Story = {
  args: {
    ...start,
    selected: TITLE_MOST_LINES.name,
    year: TITLE_MOST_LINES.year,
  },
  globals: phone,
};
