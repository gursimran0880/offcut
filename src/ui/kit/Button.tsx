import type { ComponentType, ReactNode } from 'react';
import { Tooltip, type Side } from './Tooltip.tsx';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ControlSize = 's' | 'm' | 'l';

interface ButtonProps {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ControlSize;
  icon?: ComponentType;
  /** Fills the width of its container. */
  wide?: boolean;
  disabled?: boolean;
  /** Extra help shown on hover and keyboard focus. */
  hint?: string;
  shortcut?: string;
  onClick?(): void;
  /** With a link, the button is an anchor. `download` names the file to save. */
  href?: string;
  download?: string;
}

/** Browsers and screen readers want "Control+Z" where people read "Ctrl + Z". */
export const ariaKeys = (shortcut?: string) => shortcut?.replace('Ctrl', 'Control').replaceAll(' ', '');

export function Button({ children, variant = 'secondary', size = 'm', icon: Icon, wide, disabled, hint, shortcut, onClick, href, download }: ButtonProps) {
  const look = { className: 'button', 'data-variant': variant, 'data-size': size, 'data-wide': wide || undefined };
  const inside = (
    <>
      {Icon && <Icon />}
      {children}
    </>
  );
  const button = href ? (
    <a {...look} href={href} download={download}>
      {inside}
    </a>
  ) : (
    <button {...look} type="button" disabled={disabled} aria-description={hint} aria-keyshortcuts={ariaKeys(shortcut)} onClick={onClick}>
      {inside}
    </button>
  );
  if (!hint && !shortcut) return button;
  return (
    <Tooltip text={hint} shortcut={shortcut}>
      {button}
    </Tooltip>
  );
}

interface IconButtonProps {
  /** The accessible name, and the tooltip unless `hint` says it better. */
  label: string;
  icon: ComponentType;
  hint?: string;
  shortcut?: string;
  size?: ControlSize;
  variant?: 'ghost' | 'secondary' | 'primary';
  /** Makes it a toggle. */
  pressed?: boolean;
  disabled?: boolean;
  side?: Side;
  onClick(): void;
}

export function IconButton({ label, icon: Icon, hint, shortcut, size = 'm', variant = 'ghost', pressed, disabled, side, onClick }: IconButtonProps) {
  return (
    <Tooltip text={hint ?? label} shortcut={shortcut} side={side}>
      <button
        type="button"
        className="icon-button"
        data-size={size}
        data-variant={variant}
        aria-label={label}
        aria-pressed={pressed}
        aria-keyshortcuts={ariaKeys(shortcut)}
        disabled={disabled}
        onClick={onClick}
      >
        <Icon />
      </button>
    </Tooltip>
  );
}
