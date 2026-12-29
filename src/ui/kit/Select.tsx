import { Chevron } from '../icons.tsx';
import { Field } from './Field.tsx';

interface SelectProps<T extends string> {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange(value: NoInfer<T>): void;
  disabled?: boolean;
}

/** The browser's own list, so it works with every keyboard, touch screen and screen reader. */
export function Select<T extends string>({ label, value, options, onChange, disabled }: SelectProps<T>) {
  return (
    <Field label={label} inline>
      <span className="select">
        <select value={value} disabled={disabled} onChange={(event) => onChange(event.target.value as T)}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <Chevron />
      </span>
    </Field>
  );
}
