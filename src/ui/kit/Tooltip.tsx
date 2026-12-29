import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export type Side = 'top' | 'bottom' | 'right';

const DELAY = 450;
const GAP = 8;
const EDGE = 8;

interface TooltipProps {
  text?: string;
  shortcut?: string;
  side?: Side;
  children: ReactNode;
}

/**
 * A short label on hover and keyboard focus. It only repeats what the control already tells
 * a screen reader, so it is hidden from them.
 */
export function Tooltip({ text, shortcut, side = 'bottom', children }: TooltipProps) {
  const host = useRef<HTMLSpanElement>(null);
  const timer = useRef(0);
  const [open, setOpen] = useState(false);
  const hide = () => {
    clearTimeout(timer.current);
    setOpen(false);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <span
      ref={host}
      className="tooltip-host"
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse' && !event.buttons) timer.current = window.setTimeout(() => setOpen(true), DELAY);
      }}
      onPointerLeave={hide}
      onPointerDown={hide}
      onKeyDown={hide}
      onFocus={(event) => event.target.matches(':focus-visible') && setOpen(true)}
      onBlur={hide}
    >
      {children}
      {open && <Bubble host={host} side={side} text={text} shortcut={shortcut} />}
    </span>
  );
}

function Bubble({ host, side, text, shortcut }: { host: React.RefObject<HTMLSpanElement | null>; side: Side; text?: string; shortcut?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const bubble = ref.current!;
    const target = host.current!.firstElementChild!.getBoundingClientRect();
    // The top layer, so no panel or dialog can cut it off.
    bubble.showPopover();
    const { width, height } = bubble.getBoundingClientRect();
    let left = target.left + (target.width - width) / 2;
    let top = side === 'top' ? target.top - height - GAP : target.bottom + GAP;
    if (side === 'right') {
      left = target.right + GAP;
      top = target.top + (target.height - height) / 2;
    } else if (top < EDGE) top = target.bottom + GAP;
    else if (top + height > innerHeight - EDGE) top = target.top - height - GAP;
    bubble.style.left = `${Math.max(EDGE, Math.min(left, innerWidth - width - EDGE))}px`;
    bubble.style.top = `${top}px`;
  }, [host, side]);
  return (
    <span ref={ref} className="tooltip" popover="manual" aria-hidden="true">
      {text}
      {shortcut && <Keys>{shortcut}</Keys>}
    </span>
  );
}

/** A keyboard shortcut, written as people read it: "Ctrl + Z". */
export const Keys = ({ children }: { children: string }) => <kbd className="keys">{children}</kbd>;
