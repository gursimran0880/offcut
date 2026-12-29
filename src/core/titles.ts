import type { Title } from './types.ts';

/** Frames a title spends appearing, and again disappearing. */
const EASE_FRAMES = 9;

export const titlesAt = (titles: readonly Title[] | undefined, frame: number) =>
  titles?.filter((title) => frame >= title.from && frame < title.to) ?? [];

/** 0 while hidden and 1 when fully shown. Very short titles skip the easing. */
export function titlePresence(title: Title, frame: number): number {
  const ease = Math.min(EASE_FRAMES, Math.floor((title.to - title.from) / 3));
  if (ease < 1) return 1;
  const t = Math.max(0, Math.min(1, (frame - title.from + 1) / ease, (title.to - frame) / ease));
  return t * t * (3 - 2 * t);
}

/** Moves a title, or one of its ends, keeping it on the timeline and at least `EASE_FRAMES` long. */
export function placeTitle(titles: readonly Title[], id: string, part: 'move' | 'from' | 'to', frame: number): Title[] {
  return titles.map((title) => {
    if (title.id !== id) return title;
    const at = Math.max(0, Math.round(frame));
    if (part === 'move') return { ...title, from: at, to: at + title.to - title.from };
    return part === 'from'
      ? { ...title, from: Math.min(at, title.to - EASE_FRAMES) }
      : { ...title, to: Math.max(at, title.from + EASE_FRAMES) };
  });
}
