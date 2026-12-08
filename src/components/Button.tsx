import type { ComponentChildren } from "preact";
import type { AnchorHTMLAttributes } from "preact";
import clsx from "clsx";

export type ButtonProps = {
  children: ComponentChildren;
  href?: string;
  /** the button cannot act now: it says so, and a click does nothing */
  disabled?: boolean;
  class?: string;
} & AnchorHTMLAttributes<HTMLAnchorElement>;

// A click on a button that cannot act: nothing occurs.
const ignore = (event: Event) => event.preventDefault();

// `disabled` gives the state aria-disabled, not the attribute "disabled". The
// attribute takes a button out of the focus order: a button that becomes
// disabled while it has the keyboard focus loses the focus (the "Zoom in"
// that reaches the deepest level). With the state, the focus stays, a screen
// reader says that the button is not available, and the stylesheet shows it
// (control-disabled in global.css).
// A link that cannot act has no address: it then cannot open, also with the
// middle button of the mouse, and on a page that has no script for it. The
// role keeps the name "link" for a screen reader.
export default function Button({
  children,
  href,
  disabled = false,
  onClick,
  class: className,
  ...props
}: ButtonProps) {
  const Tag = (href ? "a" : "button") as any;

  return (
    <Tag
      href={disabled ? undefined : href}
      role={href && disabled ? "link" : undefined}
      class={clsx("button", className)}
      aria-disabled={disabled ? "true" : undefined}
      onClick={disabled ? ignore : onClick}
      {...props}
    >
      {children}
    </Tag>
  );
}
