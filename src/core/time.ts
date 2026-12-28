import { FPS } from './types.ts';

const pad = (n: number) => String(n).padStart(2, '0');

/** Minutes, seconds and frames, as in 01:05:12. */
export function timecode(frame: number): string {
  const seconds = Math.floor(frame / FPS);
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}:${pad(Math.floor(frame % FPS))}`;
}

/** Minutes and seconds, as in 1:05. */
export function shortTime(frame: number): string {
  const seconds = Math.round(frame / FPS);
  return `${Math.floor(seconds / 60)}:${pad(seconds % 60)}`;
}
