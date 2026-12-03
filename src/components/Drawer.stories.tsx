import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useSignal } from "@preact/signals";
import Drawer from "./Drawer";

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
    children: { table: { disable: true } },
  },
} satisfies Meta<typeof Drawer>;

export default meta;
type Story = StoryObj<typeof meta>;

const rows = Array.from({ length: 40 }, (_, i) => (
  <div class="table-item p-2">Organisation {i + 1}</div>
));

// On the page the drawer fills the 1fr row of the viewport-high overlay grid;
// the story recreates that container, clipped like the overlay.
export const Interactive: Story = {
  render: () => (
    <div class="grid h-dvh grid-rows-[auto_1fr] overflow-clip">
      <div class="p-2 text-io-sm">(nav row)</div>
      <Drawer header={<span>Organisations (44/200)</span>}>{rows}</Drawer>
    </div>
  ),
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

// An organisation is open (Figma "Drawer", onClose=true): the header row ends
// with the close cross. As on the site, the cross returns to the list.
function ClosableDrawer() {
  const selected = useSignal(true);
  return (
    <div class="grid h-dvh grid-rows-[auto_1fr] overflow-clip">
      <div class="p-2 text-io-sm">(nav row)</div>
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
        <Drawer header={<span>Organisations (44/200)</span>}>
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
    </div>
  );
}

export const WithClose: Story = {
  render: () => <ClosableDrawer />,
  globals: { viewport: { value: "mobile1", isRotated: false } },
};
