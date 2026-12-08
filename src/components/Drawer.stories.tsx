import type { Meta, StoryObj } from "@storybook/preact-vite";
import type { ComponentChildren } from "preact";
import { useArgs } from "storybook/preview-api";
import { useSignal } from "@preact/signals";
import Aside from "./Aside";
import Button from "./Button";
import CategoryCounts from "./CategoryCounts";
import Drawer, { type DrawerState } from "./Drawer";
import InfoBox from "./InfoBox";
import PinButton from "./PinButton";
import Tabs from "./Tabs";
import ZoomIcon from "./ZoomIcon";
import { categoryList } from "../lib/categories.js";
import { t } from "../lib/i18n.js";
import { orgInfo, orgStatus, eventGroups, nearestTo } from "../lib/org-info.js";
import {
  inLanguage,
  LONGEST_NAME,
  STATUS_CASES,
  TITLE_MOST_LINES,
  type Case,
} from "./stories-data";

const meta = {
  title: "UI/Drawer",
  component: Drawer,
  parameters: { layout: "fullscreen" },
  argTypes: {
    // uncontrolled in the story; header/children are slots — hide the controls
    state: { table: { disable: true } },
    onStateChange: { table: { disable: true } },
    onClose: { table: { disable: true } },
    header: { table: { disable: true } },
    headerEnd: { table: { disable: true } },
    titleId: { table: { disable: true } },
    children: { table: { disable: true } },
  },
} satisfies Meta<typeof Drawer>;

export default meta;
type Story = StoryObj<typeof meta>;

const phone = { viewport: { value: "mobile1", isRotated: false } };

const rows = Array.from({ length: 40 }, (_, i) => (
  <div class="table-item p-2">Organisation {i + 1}</div>
));

// The header of the list, as on the site: the counts, with the title of the
// list in their heading row (the numbers of the Figma component). The drawer
// names its grabber with the title element. The words are those of the
// language of the Storybook.
const listTitleId = "story-list-title";
function ListHeader() {
  return (
    <CategoryCounts
      title={t("listTitle")}
      titleId={listTitleId}
      all={{ count: 44, total: 200 }}
      counts={categoryList().map((c, i) => ({
        category: c.id,
        label: c.label,
        count: [22, 14, 7, 1][i],
        total: [105, 60, 34, 1][i],
      }))}
    />
  );
}

// On the page the drawer fills the 1fr row of the viewport-high overlay grid;
// the story recreates that container, clipped like the overlay.
function Frame({ children }: { children: ComponentChildren }) {
  return (
    <div class="grid h-dvh grid-rows-[auto_1fr] overflow-clip">
      <div class="p-2 text-io-sm">(nav row)</div>
      {children}
    </div>
  );
}

export const Interactive: Story = {
  render: () => (
    <Frame>
      <Drawer header={<ListHeader />} titleId={listTitleId}>
        {rows}
      </Drawer>
    </Frame>
  ),
  globals: phone,
};

// An organisation is open (Figma "Drawer", onClose=true): the header row ends
// with the close cross. As on the site, the cross returns to the list.
function ClosableDrawer() {
  const selected = useSignal(true);
  return (
    <Frame>
      {selected.value && (
        <Drawer
          class="drawer-tinted-pr"
          onClose={() => (selected.value = false)}
          header={<h2 class="drawer-title">[PR] Afghanistan</h2>}
        >
          <p class="p-2">(infobox)</p>
        </Drawer>
      )}
      {!selected.value && (
        <Drawer header={<ListHeader />} titleId={listTitleId}>
          <button
            type="button"
            class="table-item w-full p-2 text-left"
            onClick={() => (selected.value = true)}
          >
            Afghanistan
          </button>
          {rows}
        </Drawer>
      )}
    </Frame>
  );
}

export const WithClose: Story = {
  render: () => <ClosableDrawer />,
  globals: phone,
};

// The three detents of the sheet, from a control: closed (the header shows),
// half (the default) and open. A drag of the header, a tap on it and the
// grabber change the control too. From the desktop width the drawer is a
// panel that is always open: the control has no effect there.
export const Detents: Story = {
  args: { state: "half" },
  argTypes: {
    state: {
      table: { disable: false },
      control: "inline-radio",
      options: ["closed", "half", "open"],
    },
  },
  render: (args) => {
    const [, updateArgs] = useArgs();
    return (
      <Frame>
        <Drawer
          state={args.state}
          onStateChange={(state) => updateArgs({ state })}
          header={<ListHeader />}
          titleId={listTitleId}
        >
          {rows}
        </Drawer>
      </Frame>
    );
  },
  globals: phone,
};

// static strings: the scanner of Tailwind cannot see composed class names
const TINTS: Record<string, string> = {
  pr: "drawer-tinted-pr",
  ngo: "drawer-tinted-ngo",
  io: "drawer-tinted-io",
  special: "drawer-tinted-special",
};

// The three slots, each with a component of the site, as for an open
// organisation: `header` has the title, `headerEnd` has the pin button, and
// `children` has the information box. The drawer adds the grabber and the
// close cross. `state`: the detent at the start.
function OpenOrganisation({
  name,
  year,
  state,
}: Case & { state?: DrawerState }) {
  const pinned = useSignal(false);
  const detent = useSignal<DrawerState>(state ?? "half");
  const info = orgInfo(name, year);
  if (info == null) return <p class="p-2">No such organisation.</p>;
  return (
    <Frame>
      <Drawer
        class={TINTS[info.key ?? ""]}
        state={detent.value}
        onStateChange={(next) => (detent.value = next)}
        onClose={() => {}}
        header={
          <h2 class="drawer-title">
            {info.prefix != null && `[${info.prefix}] `}
            {info.name}
          </h2>
        }
        headerEnd={
          <PinButton
            class="drawer-pin"
            pinned={pinned.value}
            name={info.name}
            onToggle={() => (pinned.value = !pinned.value)}
          />
        }
      >
        <InfoBox
          info={info}
          status={orgStatus(name, year)!}
          groups={eventGroups(info.history)}
          nearest={nearestTo(name, year)}
          onJump={() => (detent.value = "open")}
        />
      </Drawer>
    </Frame>
  );
}

export const Slots: Story = {
  render: () => <OpenOrganisation {...STATUS_CASES.present} />,
  globals: phone,
};

// The slots take any content: the drawer does not know what is in them.
// Here: tabs in `header`, a round button in `headerEnd`, and a note in
// `children`. The header has no title, so the story gives the name of the
// grabber with titleId.
export const OtherContent: Story = {
  render: () => (
    <Frame>
      <Drawer
        titleId="story-other-title"
        onClose={() => {}}
        header={
          <div class="py-2">
            <span class="sr-only" id="story-other-title">
              Period
            </span>
            <Tabs
              legend="Period"
              options={[
                { value: "day", label: "Day" },
                { value: "year", label: "Year" },
              ]}
              value="day"
              onChange={() => {}}
            />
          </div>
        }
        headerEnd={
          <Button class="button-round" aria-label="Add">
            <ZoomIcon sign="plus" />
          </Button>
        }
      >
        <div class="p-4">
          <Aside title="Any content">
            The drawer gives the sheet, the grabber, the detents and the scroll.
            The content comes from the slots.
          </Aside>
        </div>
      </Drawer>
    </Frame>
  ),
  globals: phone,
};

// The title with the most lines on a phone, at the closed detent: the closed
// sheet shows the whole header, so no line of the title is cut. The pin and
// the cross stay at the top, beside the first line.
export const TitleWithMostLines: Story = {
  render: () => <OpenOrganisation {...TITLE_MOST_LINES} state="closed" />,
  globals: phone,
};

// The longest name of the language that the Storybook shows, at the half
// detent.
export const LongestName: Story = {
  render: () => <OpenOrganisation {...inLanguage(LONGEST_NAME)} />,
  globals: phone,
};

// No header and no close cross: the grabber alone, with the name "Panel" for
// a screen reader.
export const NoHeader: Story = {
  render: () => (
    <Frame>
      <Drawer>{rows}</Drawer>
    </Frame>
  ),
  globals: phone,
};
