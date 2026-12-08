import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useEffect, useRef } from "preact/hooks";
import { useSignal } from "@preact/signals";
import Timeline, { YEAR_FIRST, YEAR_LAST } from "./Timeline";

const meta = {
  title: "UI/Timeline",
  component: Timeline,
  argTypes: {
    // wired to the story-local signal, not the args — hide the dead controls
    value: { table: { disable: true } },
    onChange: { table: { disable: true } },
  },
} satisfies Meta<typeof Timeline>;

export default meta;
type Story = StoryObj<typeof meta>;

// Bound to a story-local signal: drag the thumb, click the track, or focus the
// thumb and use arrows / PageUp / PageDown / Home / End.
// `start`: the year at the start. `dragging`: the story puts the mark of a
// drag on the track (the component does it while the pointer is down), so
// the look of the thumb during a drag shows with no pointer.
function Bound({
  start = 1965,
  dragging = false,
  ...props
}: {
  min?: number;
  max?: number;
  start?: number;
  dragging?: boolean;
}) {
  const value = useSignal(start);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (dragging)
      root.current
        ?.querySelector(".timeline-track")
        ?.setAttribute("data-dragging", "");
  }, [dragging]);
  return (
    <div ref={root}>
      <Timeline
        {...props}
        value={value.value}
        onChange={(v) => (value.value = v)}
      />
    </div>
  );
}

export const Interactive: Story = {
  args: { min: YEAR_FIRST, max: YEAR_LAST, value: 1965, onChange: () => {} },
  render: (args) => <Bound min={args.min} max={args.max} />,
};

// The two ends of the range: the thumb stops at the edge of the track,
// beside the year of that end.
export const FirstYear: Story = {
  ...Interactive,
  render: (args) => <Bound min={args.min} max={args.max} start={args.min} />,
};

export const LastYear: Story = {
  ...Interactive,
  render: (args) => <Bound min={args.min} max={args.max} start={args.max} />,
};

// The thumb while the pointer drags it: dark, as a control that is pressed.
// A real drag in this story ends the look.
export const Dragging: Story = {
  ...Interactive,
  render: (args) => <Bound min={args.min} max={args.max} dragging />,
};

// A small phone (the viewport of 320px): the slider takes the full width,
// and the track is short. One px of the track is then more than one year
// for some years.
export const Phone: Story = {
  ...Interactive,
  globals: { viewport: { value: "mobile1", isRotated: false } },
};
