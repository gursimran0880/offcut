import type { ReactNode } from 'react';

interface FieldProps {
  label: string;
  hint?: string;
  /** Label and control on one line. */
  inline?: boolean;
  /** One form control. Groups such as Segmented carry their own label, so pass `group`. */
  children: ReactNode;
  group?: boolean;
}

/** A label tied to a control, with optional help below it. */
export function Field({ label, hint, inline, group, children }: FieldProps) {
  const Wrapper = group ? 'div' : 'label';
  return (
    <div className="field" data-inline={inline || undefined}>
      <Wrapper className="field-row">
        <span className="field-label">{label}</span>
        {children}
      </Wrapper>
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}
