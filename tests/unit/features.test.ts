import { describe, expect, it } from 'vitest';
import { cueAt, placeCues, spokenWord } from '../../src/core/captions.ts';
import { fadeAt, gainAt, LOOKS, resolveLook } from '../../src/core/effects.ts';
import { arrangePicture } from '../../src/core/layout.ts';
import { musicGainAt, musicSegments } from '../../src/core/music.ts';
import { segmentLength, toSegments } from '../../src/core/segments.ts';
import { toSubtitles } from '../../src/core/subtitles.ts';
import { changeClip, clipLength, duplicateClip, placeClips, splitAt, timelineLength } from '../../src/core/timeline.ts';
import { placeTitle, titlePresence, titlesAt } from '../../src/core/titles.ts';
import type { Clip, Cue, Music, Title } from '../../src/core/types.ts';

const clip = (id: string, start: number, end: number, more: Partial<Clip> = {}): Clip => ({ id, assetId: 'x', in: start, out: end, ...more });

describe('speed', () => {
  it('changes how long a clip lasts, never below one frame', () => {
    expect(clipLength(clip('a', 0, 90, { speed: 2 }))).toBe(45);
    expect(clipLength(clip('a', 0, 90, { speed: 0.5 }))).toBe(180);
    expect(clipLength(clip('a', 0, 1, { speed: 4 }))).toBe(1);
  });
  it('fills the timeline without gaps at any speed', () => {
    const clips = [0.25, 0.7, 1, 1.3, 4].map((speed, i) => clip(`${i}`, 7, 98, { speed }));
    let at = 0;
    for (const segment of toSegments(clips)) {
      expect(segment.at).toBe(at);
      at += segmentLength(segment);
    }
    expect(at).toBe(timelineLength(clips));
    for (const from of [1, 100, 333, 500]) {
      const parts = toSegments(clips, from);
      expect(parts[0]!.at).toBe(from);
      expect(parts.reduce((sum, s) => sum + segmentLength(s), from)).toBe(at);
    }
  });
  it('splits a fast clip in the right place in its source', () => {
    const [first, second] = splitAt([clip('a', 10, 110, { speed: 2 })], 20, 'n');
    expect([first!.out, second!.in]).toEqual([50, 50]);
  });
  it('moves captions with the sound', () => {
    const cue: Cue = { id: 'c', assetId: 'x', start: 1, end: 2, text: 'hello there' };
    const [placed] = placeCues([clip('a', 0, 90, { speed: 2 })], [cue]);
    expect([placed!.from, placed!.to]).toEqual([15, 30]);
  });
});

describe('fades and loudness', () => {
  const [placed] = placeClips([clip('a', 0, 100, { fadeIn: 10, fadeOut: 20, volume: 0.5 })]);
  it('rises, holds and falls', () => {
    expect([0, 5, 50, 90, 100].map((f) => fadeAt(placed!, f))).toEqual([0, 0.5, 1, 0.5, 0]);
    expect(gainAt(placed!, 50)).toBe(0.5);
  });
  it('stay at the outer ends after a split', () => {
    const [first, second] = splitAt([placed!.clip], 50, 'n');
    expect([first!.fadeIn, first!.fadeOut, second!.fadeIn, second!.fadeOut]).toEqual([10, undefined, undefined, 20]);
  });
});

describe('looks', () => {
  it('adds the person’s own changes to the preset and stays in range', () => {
    expect(resolveLook({ preset: 'mono', saturation: -50 })!.saturation).toBe(-100);
    expect(resolveLook({ preset: 'glow', warmth: 10 })!.warmth).toBe(LOOKS.glow.warmth! + 10);
  });
  it('is nothing at all when nothing changes', () => {
    expect(resolveLook(undefined)).toBeNull();
    expect(resolveLook({ brightness: 0 })).toBeNull();
  });
});

describe('changing clips', () => {
  it('drops a setting that returns to normal', () => {
    const [changed] = changeClip([clip('a', 0, 9, { speed: 2 })], 'a', { speed: undefined });
    expect(changed).toEqual(clip('a', 0, 9));
  });
  it('keeps the same list when nothing changes', () => {
    const clips = [clip('a', 0, 9, { volume: 0.5 })];
    expect(changeClip(clips, 'a', { volume: 0.5 })).toBe(clips);
  });
  it('duplicates in place with every setting', () => {
    const copy = duplicateClip([clip('a', 0, 9, { speed: 2 }), clip('b', 0, 9)], 'a', 'n');
    expect(copy.map((c) => c.id)).toEqual(['a', 'n', 'b']);
    expect(copy[1]!.speed).toBe(2);
  });
});

it('a turned picture still fits the frame', () => {
  const at = arrangePicture({ width: 1280, height: 720 }, { width: 720, height: 1280 }, 'contain', { rotate: 90 });
  expect([at.width, at.height, at.centreX, at.centreY]).toEqual([1280, 720, 360, 640]);
});

describe('titles', () => {
  const title: Title = { id: 't', text: 'Hi', from: 30, to: 90, style: 'plain', size: 100, color: '#ffffff', x: 0.5, y: 0.5 };
  it('show only in their own time and ease in and out', () => {
    expect([29, 30, 89, 90].map((f) => titlesAt([title], f).length)).toEqual([0, 1, 1, 0]);
    expect(titlePresence(title, 60)).toBe(1);
    expect(titlePresence(title, 30)).toBeLessThan(0.1);
    expect(titlePresence(title, 89)).toBeLessThan(0.1);
  });
  it('keep their length when moved and never turn inside out', () => {
    expect(placeTitle([title], 't', 'move', -5)[0]).toMatchObject({ from: 0, to: 60 });
    const [squeezed] = placeTitle([title], 't', 'from', 500);
    expect(squeezed!.from).toBeLessThan(squeezed!.to);
  });
});

describe('music', () => {
  const music: Music = { assetId: 'm', at: 10, in: 5, volume: 0.5, duck: false, loop: true, fadeIn: 10, fadeOut: 10 };
  it('starts over when it runs out', () => {
    expect(musicSegments(music, 45, 0, 100)).toEqual([
      { assetId: 'm', in: 5, out: 45, at: 10 },
      { assetId: 'm', in: 0, out: 45, at: 50 },
      { assetId: 'm', in: 0, out: 5, at: 95 },
    ]);
  });
  it('can start in the middle', () => {
    expect(musicSegments(music, 45, 60, 100)[0]).toEqual({ assetId: 'm', in: 10, out: 45, at: 60 });
  });
  it('plays once when asked, fading where it really ends', () => {
    const once = { ...music, loop: false };
    expect(musicSegments(once, 45, 0, 100)).toHaveLength(1);
    expect(musicGainAt(once, 45, 100, 30)).toBe(0.5);
    expect(musicGainAt(once, 45, 100, 45)).toBe(0.25);
    expect(musicGainAt(once, 45, 100, 60)).toBe(0);
  });
});

describe('spoken words and subtitle files', () => {
  const cue: Cue = {
    id: 'c', assetId: 'x', start: 1, end: 2.4, text: 'one two three',
    words: [{ text: 'one', start: 1, end: 1.4 }, { text: 'two', start: 1.5, end: 1.9 }, { text: 'three', start: 2, end: 2.4 }],
  };
  it('finds the word being said, also after a trim', () => {
    const whole = placeCues([clip('a', 0, 90)], [cue]);
    expect([30, 46, 61].map((f) => spokenWord(cueAt(whole, f)!, f))).toEqual([0, 1, 2]);
    const cut = placeCues([clip('a', 44, 90)], [cue]);
    expect(cueAt(cut, 2)!.text).toBe('two three');
    expect(spokenWord(cueAt(cut, 2)!, 2)).toBe(0);
    expect(spokenWord(cueAt(cut, 18)!, 18)).toBe(1);
  });
  it('shares the time out by word length when there are no timings', () => {
    const typed = placeCues([clip('a', 0, 90)], [{ id: 'c', assetId: 'x', start: 0, end: 3, text: 'extraordinary to me' }]);
    const spoken = Array.from({ length: 90 }, (_, f) => spokenWord(typed[0]!, f));
    expect([spoken[0], spoken[40], spoken[89]]).toEqual([0, 0, 2]);
    expect(spoken).toEqual(spoken.toSorted((a, b) => a - b));
  });
  it('writes SRT and VTT', () => {
    const placed = placeCues([clip('a', 0, 90)], [cue]);
    expect(toSubtitles(placed, 'srt')).toBe('1\n00:00:01,000 --> 00:00:02,400\none two three\n');
    expect(toSubtitles(placed, 'vtt')).toBe('WEBVTT\n\n00:00:01.000 --> 00:00:02.400\none two three\n');
  });
});
