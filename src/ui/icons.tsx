import type { ReactNode } from 'react';

const icon = (children: ReactNode) => () => (
  <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export const Play = icon(<path d="M6.5 4.6v10.8a.6.6 0 00.9.5l8.6-5.4a.6.6 0 000-1L7.4 4.1a.6.6 0 00-.9.5z" fill="currentColor" />);
export const Pause = icon(<path d="M7 5v10M13 5v10" strokeWidth="3" />);
export const Undo = icon(<path d="M7 4L3 8l4 4M3 8h9a4.5 4.5 0 010 9H8" />);
export const Redo = icon(<path d="M13 4l4 4-4 4M17 8H8a4.5 4.5 0 000 9h4" />);
export const Split = icon(<path d="M10 2.5v15M7 6H4.5A1.5 1.5 0 003 7.5v5A1.5 1.5 0 004.5 14H7M13 6h2.5A1.5 1.5 0 0117 7.5v5a1.5 1.5 0 01-1.5 1.5H13" />);
export const TrimStart = icon(<path d="M5 3v14M8.5 6h7A1.5 1.5 0 0117 7.5v5a1.5 1.5 0 01-1.5 1.5h-7zM12.5 8.3L10.8 10l1.7 1.7" />);
export const TrimEnd = icon(<path d="M15 3v14M11.5 6h-7A1.5 1.5 0 003 7.5v5A1.5 1.5 0 004.5 14h7zM7.5 8.3L9.2 10l-1.7 1.7" />);
export const Trash = icon(<path d="M3.5 5.5h13M8 5.5V3.5h4v2M5 5.5l.7 9.6a1.5 1.5 0 001.5 1.4h5.6a1.5 1.5 0 001.5-1.4l.7-9.6M8.3 8.8v4.4M11.7 8.8v4.4" />);
export const Plus = icon(<path d="M10 4v12M4 10h12" />);
export const Minus = icon(<path d="M4 10h12" />);
export const Close = icon(<path d="M5 5l10 10M15 5L5 15" />);
export const Check = icon(<path d="M4.5 10.5l3.7 3.7 7.3-8.2" />);
export const Chevron = icon(<path d="M6 8l4 4 4-4" />);
export const More = icon(<path d="M4.5 10h.01M10 10h.01M15.5 10h.01" strokeWidth="2.5" />);
export const Keyboard = icon(<path d="M4 5.5h12A1.5 1.5 0 0117.5 7v6a1.5 1.5 0 01-1.5 1.5H4A1.5 1.5 0 012.5 13V7A1.5 1.5 0 014 5.5zM6 8.5h.01M8.7 8.5h.01M11.4 8.5h.01M14 8.5h.01M7 11.5h6" />);
export const Start = icon(<path d="M4.5 4.5v11M15.5 5.2v9.6L8 10z" />);
export const End = icon(<path d="M15.5 4.5v11M4.5 5.2v9.6L12 10z" />);
export const Fit = icon(<path d="M3 5v10M17 5v10M6 10h8M8 8l-2 2 2 2M12 8l2 2-2 2" />);
export const Earlier = icon(<path d="M16 10H4.5M9 5.5L4.5 10 9 14.5" />);
export const Later = icon(<path d="M4 10h11.5M11 5.5l4.5 4.5-4.5 4.5" />);
export const Eye = icon(<path d="M2.5 10S5.2 5 10 5s7.5 5 7.5 5-2.7 5-7.5 5-7.5-5-7.5-5zM10 12a2 2 0 100-4 2 2 0 000 4z" />);
export const EyeOff = icon(<path d="M8 5.2A7.6 7.6 0 0110 5c4.8 0 7.5 5 7.5 5a13 13 0 01-2 2.5M12.5 14.6A7.3 7.3 0 0110 15c-4.8 0-7.5-5-7.5-5A13 13 0 015.6 6.5M3.5 3.5l13 13" />);
export const Media = icon(<path d="M4.5 4h11A1.5 1.5 0 0117 5.5v9a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 013 14.5v-9A1.5 1.5 0 014.5 4zM8.5 7.5v5l4-2.5z" />);
export const Captions = icon(<path d="M4.5 4h11A1.5 1.5 0 0117 5.5v9a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 013 14.5v-9A1.5 1.5 0 014.5 4zM6 9.8h3.5M12 9.8h2M6 12.7h2M10.5 12.7H14" />);
export const Text = icon(<path d="M4 6.5V4.5h12v2M10 4.5v11M7.5 15.5h5" />);
export const Audio = icon(<path d="M7.5 14.5V5l8-1.5V13M7.5 14.5a2 2 0 11-4 0 2 2 0 014 0zM15.5 13a2 2 0 11-4 0 2 2 0 014 0z" />);
export const Filters = icon(<path d="M10 11a4 4 0 100-8 4 4 0 000 8zM6.7 16.5a4 4 0 100-8 4 4 0 000 8zM13.3 16.5a4 4 0 100-8 4 4 0 000 8z" />);
export const Copy = icon(<path d="M8.5 7h7A1.5 1.5 0 0117 8.5v7a1.5 1.5 0 01-1.5 1.5h-7A1.5 1.5 0 017 15.5v-7A1.5 1.5 0 018.5 7zM13 4.5A1.5 1.5 0 0011.5 3h-7A1.5 1.5 0 003 4.5v7A1.5 1.5 0 004.5 13" />);
export const Volume = icon(<path d="M3 8v4h3l4 3.5v-11L6 8zM13 7.5a3.5 3.5 0 010 5M15 5a7 7 0 010 10" />);
export const Muted = icon(<path d="M3 8v4h3l4 3.5v-11L6 8zM13.5 8l4 4M17.5 8l-4 4" />);
export const Turn = icon(<path d="M15.5 10A5.5 5.5 0 1110 4.5h4M11.5 2L14 4.5 11.5 7" />);
export const FlipX = icon(<path d="M10 3v14M7.5 6L3 14.5h4.5zM12.5 6l4.5 8.5h-4.5z" />);
export const FlipY = icon(<path d="M3 10h14M6 7.5L14.5 3v4.5zM6 12.5l8.5 4.5v-4.5z" />);
export const Warning = icon(<path d="M10 3.5l7.2 12.5H2.8zM10 8.5v3.5M10 14h.01" />);
export const Device = icon(<path d="M4.5 4.5h11a1 1 0 011 1V13h-13V5.5a1 1 0 011-1zM2 15.5h16" />);
export const Folder = icon(<path d="M4 4.5h3.6l1.7 2H16A1.5 1.5 0 0117.5 8v6.5A1.5 1.5 0 0116 16H4a1.5 1.5 0 01-1.5-1.5V6A1.5 1.5 0 014 4.5z" />);
export const Export = icon(<path d="M10 12.5V3.5M6.5 6.8L10 3.3l3.5 3.5M4 12v3a1.5 1.5 0 001.5 1.5h9A1.5 1.5 0 0016 15v-3" />);
