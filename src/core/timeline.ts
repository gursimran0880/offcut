import type { Clip, MediaAsset } from './types.ts';

/** Clips play back to back, so a clip's position is the total length before it. */

/** Length on the timeline, in frames. A faster clip is shorter. */
export const clipLength = ({ in: start, out, speed = 1 }: Clip) => Math.max(1, Math.round((out - start) / speed));

/** The source frame a clip shows after playing for `offset` timeline frames. */
export const sourceFrameAt = (clip: Clip, offset: number) => clip.in + offset * (clip.speed ?? 1);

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
  const cut = Math.round(sourceFrameAt(hit.clip, frame - hit.start));
  if (cut <= hit.clip.in || cut >= hit.clip.out) return clips;
  // Each fade stays at the end it belongs to, so the cut itself does not flash.
  const { fadeOut: _, ...first } = hit.clip;
  const { fadeIn: __, ...second } = hit.clip;
  return clips.toSpliced(hit.index, 1, { ...first, out: cut }, { ...second, id: newId, in: cut });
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

/** Puts a copy right after the original. */
export function duplicateClip(clips: Clip[], id: string, newId: string): Clip[] {
  const index = clips.findIndex((clip) => clip.id === id);
  return index < 0 ? clips : clips.toSpliced(index + 1, 0, { ...clips[index]!, id: newId });
}

export type ClipSettings = Omit<Clip, 'id' | 'assetId' | 'in' | 'out'>;

/** Changes how a clip plays or looks. Setting a value to undefined returns it to normal. */
export function changeClip(clips: Clip[], id: string, change: ClipSettings): Clip[] {
  const index = clips.findIndex((clip) => clip.id === id);
  const clip = clips[index];
  if (!clip) return clips;
  const keys = Object.keys(change) as (keyof ClipSettings)[];
  if (keys.every((key) => clip[key] === change[key])) return clips;
  const next: Clip = { ...clip, ...change };
  for (const key of keys) if (next[key] === undefined) delete next[key];
  return clips.with(index, next);
}

export function deleteClip(clips: Clip[], id: string): Clip[] {
  return clips.some((clip) => clip.id === id) ? clips.filter((clip) => clip.id !== id) : clips;
}
