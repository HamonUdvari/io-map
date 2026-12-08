import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useArgs } from "storybook/preview-api";
import ZoomButtons from "./ZoomButtons";
import { zoomCommand } from "../lib/state.js";
import { useSiteState } from "./stories-site";

type States = {
  zoomOutDisabled?: boolean;
  zoomInDisabled?: boolean;
  zoomToResultsDisabled?: boolean;
};

// The buttons with the commands of the site: each button writes a camera
// command for the map (zoomCommand in src/lib/state.js). There is no map
// here to take the command, so the story shows the last one under the
// buttons.
//
// A story gives the three states. With no state props the buttons read the
// state of the map (cameraCan in src/lib/state.js), and with no map all
// three are disabled.
function Bound({ narrow = false, ...states }: States & { narrow?: boolean }) {
  useSiteState({});
  const command = zoomCommand.value;
  return (
    <div
      class={`background flex flex-col items-start gap-4 p-4 ${narrow ? "w-48" : ""}`}
    >
      <ZoomButtons {...states} />
      <p class="text-io-sm text-io-neutral-50">
        Last camera command: {command == null ? "none" : command.action}
      </p>
    </div>
  );
}

const meta = {
  title: "UI/ZoomButtons",
  component: ZoomButtons,
  args: {
    zoomOutDisabled: false,
    zoomInDisabled: false,
    zoomToResultsDisabled: false,
  },
  argTypes: {
    class: { table: { disable: true } },
    onZoomOut: { table: { disable: true } },
    onZoomIn: { table: { disable: true } },
    onZoomToResults: { table: { disable: true } },
  },
  render: (args) => <Bound {...args} />,
} satisfies Meta<typeof ZoomButtons>;

export default meta;
type Story = StoryObj<typeof meta>;

// The camera controls of the desktop layout, on the ground of the map: zoom
// out, zoom in, and "Zoom to results". All three commands can change the
// view. The states of the pointer are those of all buttons: a light tint
// under the pointer, dark while it is pressed. The controls set the state of
// each button.
export const Interactive: Story = {};

// Less width than the three buttons need (the French label is the longest):
// the label of "Zoom to results" takes two lines, and the button becomes
// higher. The round buttons keep their size.
export const Narrow: Story = {
  render: (args) => <Bound narrow {...args} />,
};

// The first view of the site (issue #100): the map is at the zoom-out stop,
// and it shows the view of "Zoom to results". The two buttons are disabled:
// the label is in the muted grey, the pointer gives no tint, and a click
// does nothing. They keep the keyboard focus (aria-disabled, not the
// attribute "disabled").
export const FirstView: Story = {
  args: { zoomOutDisabled: true, zoomToResultsDisabled: true },
};

// No state props: the buttons read the state of the map (cameraCan). This
// story has no map, so all three are disabled. On the site, the buttons show
// this state until the map is ready.
export const NoMap: Story = {
  args: {
    zoomOutDisabled: undefined,
    zoomInDisabled: undefined,
    zoomToResultsDisabled: undefined,
  },
};

// At the zoom-out stop, after the user moved the map.
export const AtZoomOutStop: Story = {
  args: { zoomOutDisabled: true },
};

// At the deepest zoom level.
export const AtDeepestLevel: Story = {
  args: { zoomInDisabled: true },
};

// A map with five zoom levels, to try the states: "Zoom out" is disabled at
// level 0, "Zoom in" at level 4, and "Zoom to results" goes to level 0.
export const FiveLevels: Story = {
  render: (args) => {
    const [{ level = 0 }, updateArgs] = useArgs();
    return (
      <div class="background flex flex-col items-start gap-4 p-4">
        <ZoomButtons
          {...args}
          zoomOutDisabled={level <= 0}
          zoomInDisabled={level >= 4}
          zoomToResultsDisabled={level === 0}
          onZoomOut={() => updateArgs({ level: level - 1 })}
          onZoomIn={() => updateArgs({ level: level + 1 })}
          onZoomToResults={() => updateArgs({ level: 0 })}
        />
        <p class="text-io-sm text-io-neutral-50">Zoom level: {level}</p>
      </div>
    );
  },
  argTypes: {
    zoomOutDisabled: { table: { disable: true } },
    zoomInDisabled: { table: { disable: true } },
    zoomToResultsDisabled: { table: { disable: true } },
  },
};
