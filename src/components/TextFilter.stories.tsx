import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useSignal } from "@preact/signals";
import TextFilter from "./TextFilter";
import { inLanguage, tableRow, LONGEST_NAME } from "./stories-data";

const meta = {
  title: "UI/TextFilter",
  component: TextFilter,
  argTypes: {
    // wired to the story-local signal — hide the dead controls
    value: { table: { disable: true } },
    onInput: { table: { disable: true } },
  },
} satisfies Meta<typeof TextFilter>;

export default meta;
type Story = StoryObj<typeof meta>;

// Bound to a local signal so typing works; state stays story-local.
// `start`: the text in the field when the story starts.
function Bound({
  placeholder,
  start = "",
}: {
  placeholder?: string;
  start?: string;
}) {
  const value = useSignal(start);
  return (
    <TextFilter
      placeholder={placeholder}
      value={value.value}
      onInput={(next) => (value.value = next)}
    />
  );
}

// The empty field. With no `placeholder`, the field shows the word of the
// site, in the language of the Storybook.
export const Interactive: Story = {
  args: { value: "", onInput: () => {} },
  render: (args) => <Bound placeholder={args.placeholder} />,
};

// a name in the field: the text is dark, and the browser adds its cross
export const WithText: Story = {
  ...Interactive,
  render: (args) => <Bound placeholder={args.placeholder} start="Atlantis" />,
};

// A text that is longer than the field, in a box of 288px: the longest name
// of the language that the Storybook shows. The field keeps its size, and
// the text scrolls in it.
export const LongText: Story = {
  ...Interactive,
  render: (args) => {
    const { name } = tableRow(inLanguage(LONGEST_NAME));
    // the key: a change of the language starts the field again with the
    // name of that language
    return <Bound key={name} placeholder={args.placeholder} start={name} />;
  },
  decorators: [(Story) => <div class="w-72">{Story()}</div>],
};
