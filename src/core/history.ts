const LIMIT = 200;

export interface History<T> {
  past: readonly T[];
  present: T;
  future: readonly T[];
  /** Edits sharing a tag in a row, such as one drag, undo as a single step. */
  tag: string | null;
}

export const startHistory = <T>(present: T): History<T> => ({ past: [], present, future: [], tag: null });

export function commit<T>(history: History<T>, next: T, tag: string | null = null): History<T> {
  if (next === history.present) return history;
  const merge = tag !== null && tag === history.tag;
  const past = merge ? history.past : [...history.past, history.present].slice(-LIMIT);
  return { past, present: next, future: [], tag };
}

/** Ends a run of merged edits, so the next one starts a new undo step. */
export const seal = <T>(history: History<T>): History<T> => (history.tag === null ? history : { ...history, tag: null });

export function undo<T>(history: History<T>): History<T> {
  const previous = history.past.at(-1);
  if (previous === undefined) return history;
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
    tag: null,
  };
}

export function redo<T>(history: History<T>): History<T> {
  const [next, ...future] = history.future;
  if (next === undefined) return history;
  return { past: [...history.past, history.present], present: next, future, tag: null };
}
