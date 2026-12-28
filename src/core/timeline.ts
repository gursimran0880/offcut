import type { Clip, MediaAsset } from './types.ts';

/** Clips play back to back, so a clip's position is the total length before it. */

export const clipLength = (clip: Clip) => clip.out - clip.in;

export const timelineLength = (clips: readonly Clip[]) => clips.reduce((sum, clip) => sum + clipLength(clip), 0);

export interface PlacedClip {
  clip: Clip;
  index: number;
  start: number;
  end: number;
}

export function placeClips(clips: readonly Clip[]): PlacedClip[] {
  let start = 0;
  return clips.map((clip, index) => {
    const placed = { clip, index, start, end: start + clipLength(clip) };
    start = placed.end;
    return placed;
  });
}

/** The clip showing at `frame`. A cut belongs to the clip that starts there. */
export function clipAt(clips: readonly Clip[], frame: number): PlacedClip | undefined {
  return placeClips(clips).find((placed) => frame >= placed.start && frame < placed.end);
}

/** Cuts the clip under `frame` in two. Returns the same array if there is nothing to cut. */
export function splitAt(clips: Clip[], frame: number, newId: string): Clip[] {
  const hit = clipAt(clips, frame);
  if (!hit || frame === hit.start) return clips;
  const cut = hit.clip.in + (frame - hit.start);
  return clips.toSpliced(hit.index, 1, { ...hit.clip, out: cut }, { ...hit.clip, id: newId, in: cut });
}

export type Edge = 'in' | 'out';

/** Moves one end of a clip to a source frame, kept inside the source and at least one frame long. */
export function trimClip(
  clips: Clip[],
  id: string,
  edge: Edge,
  sourceFrame: number,
  assets: Readonly<Record<string, MediaAsset>>,
): Clip[] {
  const index = clips.findIndex((clip) => clip.id === id);
  const clip = clips[index];
  if (!clip) return clips;
  const limit = assets[clip.assetId]?.frames ?? clip.out;
  const wanted = Math.round(sourceFrame);
  const value =
    edge === 'in'
      ? Math.min(Math.max(0, wanted), clip.out - 1)
      : Math.max(Math.min(limit, wanted), clip.in + 1);
  return value === clip[edge] ? clips : clips.with(index, { ...clip, [edge]: value });
}

/** Moves a clip so that it ends up at `toIndex` in the result. */
export function moveClip(clips: Clip[], id: string, toIndex: number): Clip[] {
  const from = clips.findIndex((clip) => clip.id === id);
  const to = Math.min(Math.max(0, toIndex), clips.length - 1);
  if (from < 0 || from === to) return clips;
  return clips.toSpliced(from, 1).toSpliced(to, 0, clips[from]!);
}

export function deleteClip(clips: Clip[], id: string): Clip[] {
  return clips.some((clip) => clip.id === id) ? clips.filter((clip) => clip.id !== id) : clips;
}
