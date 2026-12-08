// The sign of a round zoom button: a plus or a minus, as a drawing and not as
// a letter. The font decides where the ink of a letter is, so a letter is
// never exactly in the centre of the circle. A drawing has its centre in the
// centre of its box, and the button puts the box in its centre.
//
// A 16px box, as the other small icons of the site. The lines are 2px, not
// the 1.5px of the icons in the drawer: these signs are beside a bold label
// ("Zoom to results"), and a 2px line on a whole pixel is sharp and has the
// same space on its two sides on each screen. The plus is the minus with one
// more line, so the two signs have the same width.
//
// The name of the button says what it does (aria-label), so assistive
// technology does not get the drawing.
export default function ZoomIcon({ sign }: { sign: "plus" | "minus" }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <path d="M2 8h12" />
      {sign === "plus" && <path d="M8 2v12" />}
    </svg>
  );
}
