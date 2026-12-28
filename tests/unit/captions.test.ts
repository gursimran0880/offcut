import { describe, expect, it } from 'vitest';
import { cueTextAt, placeCues, setCueText, setCueTime, usedRanges, wordsToCues } from '../../src/core/captions.ts';
import { splitAt } from '../../src/core/timeline.ts';
import type { Clip, Cue, CueWord } from '../../src/core/types.ts';

const clip = (id: string, start: number, end: number, assetId = 'x'): Clip => ({ id, assetId, in: start, out: end });
const words: CueWord[] = [
  { text: 'one', start: 1, end: 1.4 },
  { text: 'two', start: 1.5, end: 1.9 },
  { text: 'three', start: 2, end: 2.4 },
];
const cue: Cue = { id: 'c', assetId: 'x', start: 1, end: 2.4, text: 'one two three', words };

describe('placeCues', () => {
  it('follows its clip when clips move', () => {
    const [first] = placeCues([clip('a', 0, 90)], [cue]);
    const [moved] = placeCues([clip('b', 0, 60, 'y'), clip('a', 0, 90)], [cue]);
    expect([first!.from, first!.to]).toEqual([30, 72]);
    expect([moved!.from, moved!.to]).toEqual([90, 132]);
  });
  it('is unchanged by a split alone', () => {
    const clips = [clip('a', 0, 90)];
    expect(placeCues(splitAt(clips, 45, 'n'), [cue])).toEqual(placeCues(clips, [cue]));
  });
  it('keeps only the words still heard after a trim', () => {
    expect(placeCues([clip('a', 44, 90)], [cue])[0]!.text).toBe('two three');
    expect(placeCues([clip('a', 0, 44)], [cue])[0]!.text).toBe('one');
  });
  it('shows twice when the same footage is used twice', () => {
    expect(placeCues([clip('a', 0, 90), clip('b', 0, 90)], [cue])).toHaveLength(2);
  });
  it('disappears with its footage', () => {
    expect(placeCues([clip('a', 80, 120)], [cue])).toEqual([]);
    expect(placeCues([clip('a', 0, 90, 'y')], [cue])).toEqual([]);
  });
  it('is found by frame, ending exactly on its last frame', () => {
    const placed = placeCues([clip('a', 0, 90)], [cue]);
    expect(cueTextAt(placed, 29)).toBeNull();
    expect(cueTextAt(placed, 30)).toBe('one two three');
    expect(cueTextAt(placed, 72)).toBeNull();
  });
});

describe('wordsToCues', () => {
  let n = 0;
  const make = (list: CueWord[]) => wordsToCues(list, 'x', () => `${n++}`);
  const word = (text: string, start: number, end = start + 0.3): CueWord => ({ text, start, end });

  it('breaks after a sentence and at a pause', () => {
    const texts = make([word('Hi.', 0), word('We', 0.4), word('go', 0.8), word('now', 3)]).map((c) => c.text);
    expect(texts).toEqual(['Hi.', 'We go', 'now']);
  });
  it('keeps captions short', () => {
    const many = Array.from({ length: 40 }, (_, i) => word('wording', i * 0.35));
    for (const c of make(many)) expect(c.text.length).toBeLessThanOrEqual(38);
  });
  it('does not strand the last word of a long sentence', () => {
    const sentence = 'Thirty-five years ago they flew the wide Atlantic.'.split(' ').map((w, i) => word(w, i * 0.35));
    const cues = make(sentence);
    expect(cues).toHaveLength(2);
    for (const c of cues) expect(c.text.split(' ').length).toBeGreaterThan(2);
  });
  it('never overlaps the next caption', () => {
    const cues = make([word('Hi.', 0), word('There', 0.35)]);
    expect(cues[0]!.end).toBeLessThanOrEqual(cues[1]!.start);
  });
});

describe('editing a caption', () => {
  it('rewriting drops word timings, so a trim keeps the rewritten text', () => {
    const [edited] = setCueText([cue], 'c', 'uno dos tres');
    expect(edited!.words).toBeUndefined();
    expect(placeCues([clip('a', 44, 90)], [edited!])[0]!.text).toBe('uno dos tres');
  });
  it('cannot end before it starts', () => {
    const [start] = setCueTime([cue], 'c', 'start', 99);
    const [end] = setCueTime([cue], 'c', 'end', -5);
    expect(start!.start).toBeLessThan(start!.end);
    expect(end!.end).toBeGreaterThan(end!.start);
  });
});

it('usedRanges merges overlapping and touching clips per asset', () => {
  expect(usedRanges([clip('a', 30, 60), clip('b', 0, 30), clip('c', 90, 120), clip('d', 0, 30, 'y')])).toEqual([
    { assetId: 'x', start: 0, end: 2 },
    { assetId: 'x', start: 3, end: 4 },
    { assetId: 'y', start: 0, end: 1 },
  ]);
});
