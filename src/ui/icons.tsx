import type { ReactNode } from 'react';

const icon = (children: ReactNode) => () => (
  <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export const Play = icon(<path d="M6 4l10 6-10 6z" fill="currentColor" />);
export const Pause = icon(<path d="M7 4v12M13 4v12" strokeWidth="3" />);
export const Undo = icon(<path d="M7 4L3 8l4 4M3 8h9a4.5 4.5 0 010 9H8" />);
export const Redo = icon(<path d="M13 4l4 4-4 4M17 8H8a4.5 4.5 0 000 9h4" />);
export const Split = icon(<path d="M10 2v16M3 6h4v8H3M17 6h-4v8h4" />);
export const Trash = icon(<path d="M3.5 5.5h13M8 5V3h4v2M5 5.5l.8 11h8.4l.8-11" />);
export const Plus = icon(<path d="M10 4v12M4 10h12" />);
export const Minus = icon(<path d="M4 10h12" />);
export const Close = icon(<path d="M5 5l10 10M15 5L5 15" />);
export const Keyboard = icon(<path d="M2.5 5.5h15v9h-15zM6 8.5h.01M9 8.5h.01M12 8.5h.01M15 8.5h.01M7 11.5h6" />);
export const Start = icon(<path d="M4 4v12M16 4l-8 6 8 6z" />);
export const End = icon(<path d="M16 4v12M4 4l8 6-8 6z" />);
export const Fit = icon(<path d="M3 5v10M17 5v10M6 10h8M8 8l-2 2 2 2M12 8l2 2-2 2" />);
