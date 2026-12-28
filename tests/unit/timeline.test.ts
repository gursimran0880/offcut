import { describe, expect, it } from 'vitest';
import { toSegments } from '../../src/core/segments.ts';
import { clipAt, deleteClip, moveClip, splitAt, timelineLength, trimClip } from '../../src/core/timeline.ts';
import type { Clip, MediaAsset } from '../../src/core/types.ts';

const clip = (id: string, start: number, end: number, assetId = 'x'): Clip => ({ id, assetId, in: start, out: end });
const asset = (id: string, frames: number): MediaAsset => ({ id, name: id, size: 1, frames, width: 16, height: 9, hasAudio: true });
const assets = { x: asset('x', 100), y: asset('y', 100) };
const clips = [clip('a', 0, 30), clip('b', 50, 60), clip('c', 0, 100, 'y')];

describe('clipAt', () => {
  it('gives a cut to the clip that starts there', () => {
    expect(clipAt(clips, 29)?.clip.id).toBe('a');
    expect(clipAt(clips, 30)?.clip.id).toBe('b');
    expect(clipAt(clips, 40)?.clip.id).toBe('c');
  });
  it('finds nothing past the end', () => expect(clipAt(clips, 140)).toBeUndefined());
});

describe('splitAt', () => {
  it('cuts in source time and keeps the total length', () => {
    const next = splitAt(clips, 34, 'new');
    expect(next[1]).toEqual(clip('b', 50, 54));
    expect(next[2]).toEqual(clip('new', 54, 60));
    expect(timelineLength(next)).toBe(timelineLength(clips));
  });
  it('does nothing on an existing cut or outside the timeline', () => {
    for (const frame of [0, 30, 140, -1]) expect(splitAt(clips, frame, 'new')).toBe(clips);
  });
});

describe('trimClip', () => {
  it('moves either edge', () => {
    expect(trimClip(clips, 'b', 'in', 45, assets)[1]).toEqual(clip('b', 45, 60));
    expect(trimClip(clips, 'b', 'out', 70, assets)[1]).toEqual(clip('b', 50, 70));
  });
  it('stops at the ends of the source', () => {
    expect(trimClip(clips, 'b', 'in', -5, assets)[1]!.in).toBe(0);
    expect(trimClip(clips, 'b', 'out', 500, assets)[1]!.out).toBe(100);
  });
  it('always leaves one frame', () => {
    expect(trimClip(clips, 'b', 'in', 99, assets)[1]).toEqual(clip('b', 59, 60));
    expect(trimClip(clips, 'b', 'out', 0, assets)[1]).toEqual(clip('b', 50, 51));
  });
  it('returns the same list when nothing changes', () => expect(trimClip(clips, 'b', 'in', 50, assets)).toBe(clips));
});

describe('moveClip and deleteClip', () => {
  const order = (list: Clip[]) => list.map((c) => c.id).join('');
  it('puts the clip at the requested place', () => {
    expect(order(moveClip(clips, 'a', 2))).toBe('bca');
    expect(order(moveClip(clips, 'c', 0))).toBe('cab');
    expect(order(moveClip(clips, 'a', 1))).toBe('bac');
    expect(order(moveClip(clips, 'b', 99))).toBe('acb');
  });
  it('leaves the original untouched', () => {
    moveClip(clips, 'a', 2);
    expect(order(clips)).toBe('abc');
  });
  it('deletes by id and ignores unknown ids', () => {
    expect(order(deleteClip(clips, 'b'))).toBe('ac');
    expect(deleteClip(clips, 'zzz')).toBe(clips);
  });
});

describe('toSegments', () => {
  it('rejoins an unedited split into one run', () => {
    expect(toSegments(splitAt(clips, 10, 'new'))).toEqual(toSegments(clips));
  });
  it('keeps a run apart once frames are missing', () => {
    expect(toSegments([clip('a', 0, 10), clip('b', 11, 20)])).toHaveLength(2);
  });
  it('cuts out a window of the timeline', () => {
    expect(toSegments(clips, 20, 45)).toEqual([
      { assetId: 'x', in: 20, out: 30, at: 20 },
      { assetId: 'x', in: 50, out: 60, at: 30 },
      { assetId: 'y', in: 0, out: 5, at: 40 },
    ]);
  });
});
