import type { ComponentChildren } from "preact";
import clsx from "clsx";

// Aside (Figma "Aside"): a note in the flow of the content. An "i" icon, a
// bold title and a short text on a light card. It explains what the user
// sees; it is not a control, so it has no outline.
export default function Aside({
  title,
  children,
  class: className,
}: {
  title: string;
  /** the text of the note: one or two sentences */
  children: ComponentChildren;
  class?: string;
}) {
  return (
    <div class={clsx("aside", className)} role="note">
      <svg
        class="aside-icon"
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <circle cx="10" cy="10" r="7.25" />
        <path d="M10 9.5V14" />
        <path d="M10 6.25V6.26" />
      </svg>
      <div class="aside-content">
        <p class="aside-title">{title}</p>
        <p class="aside-text">{children}</p>
      </div>
    </div>
  );
}
