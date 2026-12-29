import { useId, type CSSProperties } from 'react';

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  /** Double-click returns here. The coloured part of the track also grows from here. */
  initial?: number;
  format?(value: number): string;
  /** Every movement. */
  onChange(value: number): void;
  /** The end of one adjustment, so a drag can become a single undo step. */
  onCommit?(): void;
  disabled?: boolean;
  /** Only the track. The label is still read out. */
  bare?: boolean;
}

export function Slider({ label, value, min, max, step = 1, initial, format = String, onChange, onCommit, disabled, bare }: SliderProps) {
  const id = useId();
  const part = (n: number) => (Math.min(max, Math.max(min, n)) - min) / (max - min || 1);
  const origin = part(initial !== undefined && min < 0 ? initial : min);
  const at = part(value);
  const reset = () => {
    if (initial === undefined || disabled) return;
    onChange(initial);
    onCommit?.();
  };
  return (
    <div className="slider" data-bare={bare || undefined} data-disabled={disabled || undefined} onDoubleClick={reset}>
      {!bare && (
        <div className="slider-head">
          <label htmlFor={id}>{label}</label>
          <output htmlFor={id}>{format(value)}</output>
        </div>
      )}
      <input
        id={id}
        type="range"
        aria-label={bare ? label : undefined}
        aria-valuetext={format(value)}
        aria-description={initial === undefined ? undefined : 'Double-click to reset'}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        style={{ '--from': Math.min(origin, at), '--to': Math.max(origin, at) } as CSSProperties}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        onPointerUp={onCommit}
        onKeyUp={onCommit}
        onBlur={onCommit}
      />
    </div>
  );
}
