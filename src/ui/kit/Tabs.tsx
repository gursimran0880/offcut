import { useRef, type ComponentType } from 'react';
import { stepTo } from './Segmented.tsx';

export interface TabItem<T extends string> {
  value: T;
  label: string;
  icon?: ComponentType;
}

interface TabsProps<T extends string> {
  label: string;
  value: T;
  items: readonly TabItem<T>[];
  onChange(value: NoInfer<T>): void;
  /** `rail` is the tall column of icons with labels. `line` is a row of words. */
  variant?: 'line' | 'rail';
  /** The id of the element with role="tabpanel" that these switch. */
  controls: string;
}

export function Tabs<T extends string>({ label, value, items, onChange, variant = 'line', controls }: TabsProps<T>) {
  const list = useRef<HTMLDivElement>(null);
  const upright = variant === 'rail';
  return (
    <div
      ref={list}
      className="tabs"
      role="tablist"
      aria-label={label}
      aria-orientation={upright ? 'vertical' : 'horizontal'}
      data-variant={variant}
      onKeyDown={(event) => {
        const at = items.findIndex((item) => item.value === value);
        const keys = upright ? { next: ['ArrowDown'], back: ['ArrowUp'] } : { next: ['ArrowRight'], back: ['ArrowLeft'] };
        const next = stepTo(event, at, items.length, keys);
        if (next === null) return;
        event.preventDefault();
        onChange(items[next]!.value);
        list.current!.querySelectorAll<HTMLElement>('[role=tab]')[next]!.focus();
      }}
    >
      {items.map(({ value: own, label: name, icon: Icon }) => (
        <button key={own} type="button" role="tab" aria-selected={own === value} aria-controls={controls} tabIndex={own === value ? 0 : -1} onClick={() => onChange(own)}>
          {Icon && <Icon />}
          <span>{name}</span>
        </button>
      ))}
    </div>
  );
}
