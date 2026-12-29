import { useId, useState, type ReactNode } from 'react';
import { Chevron } from '../icons.tsx';

/** Remembered while the page is open, so a closed section stays closed on the next clip. */
const closed = new Map<string, boolean>();

interface SectionProps {
  title: string;
  /** Starts closed until the person opens it. */
  startClosed?: boolean;
  /** A small control beside the title, such as a reset button. */
  action?: ReactNode;
  children: ReactNode;
}

export function Section({ title, startClosed = false, action, children }: SectionProps) {
  const id = useId();
  const [open, setOpen] = useState(!(closed.get(title) ?? startClosed));
  return (
    <section className="section" data-open={open}>
      <div className="section-head">
        <h3>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => {
              closed.set(title, open);
              setOpen(!open);
            }}
          >
            <Chevron />
            {title}
          </button>
        </h3>
        {action}
      </div>
      <div id={id} className="section-body" hidden={!open}>
        {children}
      </div>
    </section>
  );
}

/** Facts in two columns: what it is, and its value. */
export function Details({ rows }: { rows: readonly (readonly [term: string, value: ReactNode])[] }) {
  return (
    <dl className="details">
      {rows.map(([term, value]) => (
        <div key={term}>
          <dt>{term}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
