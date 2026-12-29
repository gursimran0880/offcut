import { clipLength, sourceFrameAt } from './timeline.ts';
import type { Clip } from './types.ts';

/** A run of source frames to play from `at` on the timeline. */
export interface Segment {
  assetId: string;
  in: number;
  /** May be a fraction when the speed is not 1. */
  out: number;
  at: number;
  /** Set only when the speed is not 1. */
  speed?: number;
}

export const segmentLength = ({ in: start, out, speed = 1 }: Segment) => Math.round((out - start) / speed);

/**
 * Flattens clips into the fewest continuous source runs. Two halves of an unedited
 * split become one run again, so the cut costs no extra seek and makes no click.
 */
export function toSegments(clips: readonly Clip[], from = 0, to = Infinity): Segment[] {
  const segments: Segment[] = [];
  let at = 0;
  for (const clip of clips) {
    const length = clipLength(clip);
    const start = Math.max(from, at);
    const end = Math.min(to, at + length);
    if (end > start) {
      const inFrame = sourceFrameAt(clip, start - at);
      const outFrame = sourceFrameAt(clip, end - at);
      const speed = clip.speed ?? 1;
      const last = segments.at(-1);
      if (speed === 1 && last && !last.speed && last.assetId === clip.assetId && last.out === inFrame) last.out = outFrame;
      else segments.push({ assetId: clip.assetId, in: inFrame, out: outFrame, at: start, ...(speed !== 1 && { speed }) });
    }
    at += length;
  }
  return segments;
}
