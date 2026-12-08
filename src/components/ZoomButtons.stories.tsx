import type { Meta, StoryObj } from "@storybook/preact-vite";
import ZoomButtons from "./ZoomButtons";
import { zoomCommand } from "../lib/state.js";
import { useSiteState } from "./stories-site";

// The island has no props: each button writes a camera command for the map
// (zoomCommand in src/lib/state.js). There is no map here to take the
// command, so the story shows the last one under the buttons.
function Bound({ narrow = false }: { narrow?: boolean }) {
  useSiteState({});
  const command = zoomCommand.value;
  return (
    <div
      class={`background flex flex-col items-start gap-4 p-4 ${narrow ? "w-48" : ""}`}
    >
      <ZoomButtons />
      <p class="text-io-sm text-io-neutral-50">
        Last camera command: {command == null ? "none" : command.action}
      </p>
    </div>
  );
}

const meta = {
  title: "UI/ZoomButtons",
  component: ZoomButtons,
  argTypes: {
    class: { table: { disable: true } },
  },
} satisfies Meta<typeof ZoomButtons>;

export default meta;
type Story = StoryObj<typeof meta>;

// The camera controls of the desktop layout, on the ground of the map: zoom
// out, zoom in, and "Zoom to results". The states of the pointer are those
// of all buttons: a light tint under the pointer, dark while it is pressed.
export const Interactive: Story = {
  render: () => <Bound />,
};

// Less width than the three buttons need (the French label is the longest):
// the label of "Zoom to results" takes two lines, and the button becomes
// higher. The round buttons keep their size.
export const Narrow: Story = {
  render: () => <Bound narrow />,
};
