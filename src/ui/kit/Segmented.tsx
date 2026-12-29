import { useRef, type ComponentType, type KeyboardEvent } from 'react';
import { Tooltip } from './Tooltip.tsx';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: ComponentType;
  hint?: string;
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange(value: NoInfer<T>): void;
  /** Shows only the icons. Each label becomes its tooltip. */
  iconsOnly?: boolean;
  /** Fills the width of its container. */
  wide?: boolean;
}

/** The option an arrow key moves to, or null for any other key. */
export function stepTo(event: KeyboardEvent, at: number, count: number, keys: { next: string[]; back: string[] }): number | null {
  if (event.altKey || event.ctrlKey || event.metaKey) return null;
  if (keys.next.includes(event.key)) return (at + 1) % count;
  if (keys.back.includes(event.key)) return (at - 1 + count) % count;
  if (event.key === 'Home') return 0;
  if (event.key === 'End') return count - 1;
  return null;
}

/** One choice out of a few, all in view. For more than about four options use Select. */
export function Segmented<T extends string>({ label, value, options, onChange, iconsOnly, wide }: SegmentedProps<T>) {
  const group = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={group}
      className="segmented"
      role="radiogroup"
      aria-label={label}
      data-wide={wide || undefined}
      onKeyDown={(event) => {
        const at = options.findIndex((option) => option.value === value);
        const next = stepTo(event, at, options.length, { next: ['ArrowRight', 'ArrowDown'], back: ['ArrowLeft', 'ArrowUp'] });
        if (next === null) return;
        event.preventDefault();
        onChange(options[next]!.value);
        group.current!.querySelectorAll<HTMLElement>('[role=radio]')[next]!.focus();
      }}
    >
      {options.map(({ value: own, label: name, icon: Icon, hint }) => {
        const button = (
          <button
            key={own}
            type="button"
            role="radio"
            aria-checked={own === value}
            aria-label={iconsOnly ? name : undefined}
            aria-description={hint}
            tabIndex={own === value ? 0 : -1}
            onClick={() => onChange(own)}
          >
            {Icon && <Icon />}
            {!iconsOnly && name}
          </button>
        );
        return iconsOnly || hint ? (
          <Tooltip key={own} text={hint ?? name} side="top">
            {button}
          </Tooltip>
        ) : (
          button
        );
      })}
    </div>
  );
}
