import type { Meta, StoryObj } from "@storybook/preact-vite";
import type { ComponentChildren } from "preact";
import clsx from "clsx";
import { MARKER_PARAMS } from "../lib/markers.js";
import { SETTINGS } from "../lib/settings.js";
import { LARGEST_CLUSTER } from "./stories-data";

// The marker of the map (Figma "Marker", issue #54). It is not a component:
// d3 draws the circles on the map (joinClusters and joinDots in
// src/lib/markers.js), and the stylesheet gives the look (.marker in
// src/styles/global.css). The stories here draw the same SVG elements, with
// the same classes, the same sizes and the same layers. So each state of a
// marker shows without the map. Keep the function Marker below in step with
// those two functions. The stories "UI/MapCanvas" show the real markers.
//
// The pointer state is the real one: put the pointer on a marker, and it
// becomes solid.

type Category = "pr" | "ngo" | "io" | "special" | "cluster" | "neutral";
type State = "none" | "pinned" | "hint" | "selected";

const CATEGORIES: Category[] = [
  "pr",
  "ngo",
  "io",
  "special",
  "cluster",
  "neutral",
];

// the class of each state, as markers.js writes it
const STATE_CLASS: Record<State, string> = {
  none: "",
  pinned: "marker-pinned",
  hint: "marker-hint",
  selected: "marker-selected",
};

// One marker: a dot for one organisation, or a cluster circle with its
// number for two or more. The sizes are those of the map: the setting
// dotRadius, and clusterRadiusFor.
function Marker({
  category,
  state = "none",
  count = 1,
  x,
  y,
}: {
  category: Category;
  state?: State;
  count?: number;
  x: number;
  y: number;
}) {
  const look = clsx(
    "marker",
    `marker-${category}`,
    "cursor-pointer",
    STATE_CLASS[state],
  );
  if (count > 1) {
    return (
      <g class="cluster" transform={`translate(${x},${y})`}>
        <circle class={look} r={MARKER_PARAMS.clusterRadiusFor(count)} />
        <text class="marker-count" text-anchor="middle" dy="0.35em">
          {count}
        </text>
      </g>
    );
  }
  return (
    <circle
      class={clsx("org", look)}
      r={SETTINGS.markers.dotRadius}
      cx={x}
      cy={y}
    />
  );
}

// The veil of the map, as drawFront of markers.js draws it: one rectangle in
// the ground tone of the basemap. The stylesheet shows it while data-on is
// there.
function Veil({
  width,
  height,
  on,
}: {
  width: number;
  height: number;
  on: boolean;
}) {
  const tone = Math.round(SETTINGS.basemap.backgroundTone * 255);
  return (
    <rect
      class="map-veil"
      width={width}
      height={height}
      fill={`rgb(${tone}, ${tone}, ${tone})`}
      data-on={on ? "" : undefined}
    />
  );
}

// A piece of the map: the ground colour of the page behind the basemap, and
// an SVG with one unit for each px, as the map has.
function Ground({
  width,
  height,
  children,
}: {
  width: number;
  height: number;
  children: ComponentChildren;
}) {
  return (
    <svg
      class="background block"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
    >
      {children}
    </svg>
  );
}

type Args = {
  category: Category;
  state: State;
  count: number;
  inFront: boolean;
  veil: boolean;
};

const meta = {
  title: "UI/Marker",
  argTypes: {
    category: { control: "select", options: CATEGORIES },
    state: {
      control: "inline-radio",
      options: ["none", "pinned", "hint", "selected"],
    },
    count: {
      control: { type: "range", min: 1, max: LARGEST_CLUSTER, step: 1 },
    },
  },
} satisfies Meta<Args>;

export default meta;

// One marker. `count`: 1 is the dot of one organisation, and a larger number
// is a cluster (only a dot can be pinned). `inFront`: the marker is in the
// front layer, above the veil. `veil`: the veil shows below it.
export const Interactive: StoryObj<Args> = {
  args: {
    category: "pr",
    state: "none",
    count: 1,
    inFront: false,
    veil: false,
  },
  render: (args) => (
    <Ground width={160} height={120}>
      <g class="layer-dots">
        <Marker category="ngo" x={40} y={60} />
        {!args.inFront && <Marker {...args} x={80} y={60} />}
      </g>
      <g class="layer-veil">
        <Veil width={160} height={120} on={args.veil} />
      </g>
      <g class="layer-front">
        {args.inFront && <Marker {...args} x={80} y={60} />}
      </g>
    </Ground>
  ),
};

const STATES: { label: string; state: State; inFront?: boolean }[] = [
  { label: "As a rule", state: "none" },
  { label: "Pinned", state: "pinned" },
  { label: "Row under the pointer", state: "hint" },
  { label: "Selected", state: "selected" },
  { label: "In front of the veil", state: "none", inFront: true },
];

// Each state of a dot, for each colour. A marker is a little transparent as
// a rule (the setting markerOpacity). It is solid in all the other columns,
// and under the pointer. Pinned and in front of the veil: the thick light
// line. The row under the pointer and the selection: larger, with the thick
// light line. The last row is a dot with no category.
export const States: StoryObj = {
  render: () => (
    <table class="background text-io-sm text-io-neutral-50">
      <thead>
        <tr>
          <th></th>
          {STATES.map((column) => (
            <th class="w-24 p-2 font-normal" key={column.label}>
              {column.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {CATEGORIES.filter((category) => category !== "cluster").map(
          (category) => (
            <tr key={category}>
              <th class="p-2 text-left font-normal">{category}</th>
              {STATES.map((column) => (
                <td class="p-2" key={column.label}>
                  <svg
                    class="mx-auto block"
                    width="32"
                    height="32"
                    viewBox="0 0 32 32"
                  >
                    <g class={column.inFront ? "layer-front" : "layer-dots"}>
                      <Marker
                        category={category}
                        state={column.state}
                        x={16}
                        y={16}
                      />
                    </g>
                  </svg>
                </td>
              ))}
            </tr>
          ),
        )}
      </tbody>
    </table>
  ),
};

// The numbers of the organisations in the clusters of this story: the
// smallest cluster, some steps, the number from which a cluster has its
// largest size (the setting clusterFullCount), and the largest number that
// the data can give (stories-data.ts).
// A setting can be equal to one of the fixed numbers: each number is there
// one time, from small to large.
const COUNTS = [
  ...new Set([
    2,
    3,
    5,
    10,
    SETTINGS.markers.clusterFullCount,
    99,
    LARGEST_CLUSTER,
  ]),
].sort((a, b) => a - b);

// The cluster circles: the size grows with the number, and the number has
// one, two or three digits. The grey row is a cluster of more than one
// category: the map shows it only when the setting clusterByCategory is off.
// The last column is a selected cluster (the cluster that holds the open
// organisation).
export const Clusters: StoryObj = {
  render: () => (
    <Ground width={COUNTS.length * 56 + 80} height={5 * 56 + 16}>
      <g class="layer-clusters">
        {CATEGORIES.filter((category) => category !== "neutral").map(
          (category, row) => (
            <g key={category}>
              {COUNTS.map((count, column) => (
                <Marker
                  key={count}
                  category={category}
                  count={count}
                  x={column * 56 + 36}
                  y={row * 56 + 36}
                />
              ))}
              <Marker
                category={category}
                state="selected"
                count={10}
                x={COUNTS.length * 56 + 36}
                y={row * 56 + 36}
              />
            </g>
          ),
        )}
      </g>
    </Ground>
  ),
};

// The highlight of the map: the veil is above the markers of the two lower
// layers, and the front layer draws the markers of the highlight again above
// it. Here: a dot, a pinned dot and a cluster in front, and the selected
// organisation, which is in front while the veil shows. The control `veil`
// takes the veil away: the markers in front keep the thick line.
export const InFrontOfTheVeil: StoryObj<{ veil: boolean }> = {
  args: { veil: true },
  render: (args) => (
    <Ground width={320} height={200}>
      <g class="layer-clusters">
        <Marker category="pr" count={12} x={60} y={60} />
        <Marker category="ngo" count={40} x={250} y={150} />
        <Marker category="io" count={4} x={170} y={50} />
      </g>
      <g class="layer-dots">
        <Marker category="pr" x={110} y={120} />
        <Marker category="ngo" x={130} y={90} />
        <Marker category="special" x={200} y={110} />
        <Marker category="io" state="pinned" x={90} y={160} />
        <Marker category="ngo" x={280} y={60} />
      </g>
      <g class="layer-veil">
        <Veil width={320} height={200} on={args.veil} />
      </g>
      <g class="layer-front">
        <Marker category="io" count={4} x={170} y={50} />
        <Marker category="ngo" x={130} y={90} />
        <Marker category="io" state="pinned" x={90} y={160} />
        <Marker category="special" state="selected" x={200} y={110} />
      </g>
    </Ground>
  ),
};
