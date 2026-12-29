import type { ReactNode } from 'react';

interface PresetTileProps {
  name: string;
  selected: boolean;
  onSelect(): void;
  /** The preview: an image, a canvas or styled text. It fills a 16:9 box. */
  children: ReactNode;
  disabled?: boolean;
}

/** One look to pick from a grid, such as a filter or a caption style. */
export function PresetTile({ name, selected, onSelect, children, disabled }: PresetTileProps) {
  return (
    <button type="button" className="preset" aria-pressed={selected} disabled={disabled} onClick={onSelect}>
      <span className="preset-picture" aria-hidden="true">
        {children}
      </span>
      <span className="preset-name">{name}</span>
    </button>
  );
}

export const PresetGrid = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="preset-grid" role="group" aria-label={label}>
    {children}
  </div>
);
