import { useEffect, useLayoutEffect, useRef, useState, type ComponentType, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { ariaKeys, IconButton } from './Button.tsx';
import { stepTo } from './Segmented.tsx';
import { Keys } from './Tooltip.tsx';

export interface MenuAction {
  label: string;
  icon?: ComponentType;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  onSelect(): void;
}
/** A null draws a dividing line. */
export type MenuItems = readonly (MenuAction | null)[];

interface MenuProps {
  label: string;
  items: MenuItems;
  /** The top left corner in window pixels. It moves to stay on screen. */
  at: { x: number; y: number };
  onClose(): void;
  /** Presses on this element do not close the menu, so a button can close its own. */
  opener?: RefObject<HTMLElement | null>;
}

const EDGE = 8;

/** Opens at a point, for right-click menus. MenuButton is the usual way in. */
export function Menu({ label, items, at, onClose, opener }: MenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useLayoutEffect(() => {
    const menu = ref.current!;
    const before = document.activeElement as HTMLElement | null;
    menu.showPopover();
    const { width, height } = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(EDGE, Math.min(at.x, innerWidth - width - EDGE))}px`;
    menu.style.top = `${Math.max(EDGE, Math.min(at.y, innerHeight - height - EDGE))}px`;
    menu.querySelector<HTMLElement>('[role=menuitem]:enabled')?.focus();
    return () => {
      if (before?.isConnected) before.focus();
    };
  }, [at.x, at.y]);

  useEffect(() => {
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!ref.current?.contains(target) && !opener?.current?.contains(target)) close.current();
    };
    const leave = () => close.current();
    window.addEventListener('pointerdown', outside, true);
    window.addEventListener('blur', leave);
    window.addEventListener('resize', leave);
    return () => {
      window.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('blur', leave);
      window.removeEventListener('resize', leave);
    };
  }, [opener]);

  return (
    <div
      ref={ref}
      className="menu"
      role="menu"
      aria-label={label}
      popover="manual"
      onPointerDown={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        // The editor's own shortcuts must not fire behind an open menu.
        event.stopPropagation();
        if (event.key === 'Escape' || event.key === 'Tab') {
          event.preventDefault();
          return onClose();
        }
        const all = [...ref.current!.querySelectorAll<HTMLElement>('[role=menuitem]:enabled')];
        const next = stepTo(event, all.indexOf(document.activeElement as HTMLElement), all.length, { next: ['ArrowDown'], back: ['ArrowUp'] });
        if (next === null) return;
        event.preventDefault();
        all[next]?.focus();
      }}
    >
      {items.map((item, index) =>
        item ? (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            tabIndex={-1}
            disabled={item.disabled}
            data-danger={item.danger || undefined}
            aria-keyshortcuts={ariaKeys(item.shortcut)}
            onClick={() => {
              // Closed first, because closing gives the focus back, and a clip selects itself on focus.
              flushSync(onClose);
              item.onSelect();
            }}
          >
            <span className="menu-icon">{item.icon && <item.icon />}</span>
            <span>{item.label}</span>
            {item.shortcut && <Keys>{item.shortcut}</Keys>}
          </button>
        ) : (
          <hr key={index} />
        ),
      )}
    </div>
  );
}

/** An icon button that opens a menu below it. */
export function MenuButton({ label, icon, items }: { label: string; icon: ComponentType; items: MenuItems }) {
  const host = useRef<HTMLSpanElement>(null);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  return (
    <span ref={host} className="menu-host">
      <IconButton
        label={label}
        icon={icon}
        pressed={undefined}
        onClick={() => {
          const box = host.current!.getBoundingClientRect();
          setAt(at ? null : { x: box.left, y: box.bottom + 4 });
        }}
      />
      {at && <Menu label={label} items={items} at={at} opener={host} onClose={() => setAt(null)} />}
    </span>
  );
}
