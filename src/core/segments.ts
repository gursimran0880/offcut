import type { Clip } from './types.ts';

/** A run of source frames to play from `at` on the timeline. */
export interface Segment {
  assetId: string;
  in: number;
  out: number;
  at: number;
}

/**
 * Flattens clips into the fewest continuous source runs. Two halves of an unedited
 * split become one run again, so the cut costs no extra seek and makes no click.
 */
export function toSegments(clips: readonly Clip[], from = 0, to = Infinity): Segment[] {
  const segments: Segment[] = [];
  let at = 0;
  for (const clip of clips) {
    const length = clip.out - clip.in;
    const start = Math.max(from, at);
    const end = Math.min(to, at + length);
    if (end > start) {
      const inFrame = clip.in + (start - at);
      const outFrame = clip.in + (end - at);
      const last = segments.at(-1);
      if (last && last.assetId === clip.assetId && last.out === inFrame) last.out = outFrame;
      else segments.push({ assetId: clip.assetId, in: inFrame, out: outFrame, at: start });
    }
    at += length;
  }
  return segments;
}
