import { describe, expect, it } from 'vitest';
import { findSpeech } from '../../src/core/speech.ts';

const RATE = 16_000;

/** A recording with a tone wherever [from, to, loudness] says, over optional steady noise. */
function recording(seconds: number, sounds: [number, number, number][], noise = 0) {
  let seed = 1;
  return Float32Array.from({ length: seconds * RATE }, (_, i) => {
    seed = (seed * 16807) % 2147483647;
    const hiss = noise * ((seed / 2147483647) * 2 - 1);
    const sound = sounds.find(([from, to]) => i >= from * RATE && i < to * RATE);
    return hiss + (sound ? sound[2] * Math.sin((i * 2 * Math.PI * 200) / RATE) : 0);
  });
}
const rounded = (samples: Float32Array) => findSpeech(samples, RATE).map(({ from, to }) => [Math.round(from * 10) / 10, Math.round(to * 10) / 10]);

describe('findSpeech', () => {
  it('skips long silences and leaves room around speech', () => {
    expect(rounded(recording(20, [[2, 4, 0.3], [12, 15, 0.3]]))).toEqual([[1.6, 4.4], [11.6, 15.4]]);
  });
  it('keeps short pauses inside one piece', () => {
    expect(findSpeech(recording(10, [[1, 3, 0.3], [4.5, 6, 0.3]]), RATE)).toHaveLength(1);
  });
  it('finds speech over background noise', () => {
    expect(rounded(recording(20, [[2, 4, 0.3], [12, 15, 0.3]], 0.02))).toEqual([[1.6, 4.4], [11.6, 15.4]]);
  });
  it('keeps a quiet speaker next to a loud one', () => {
    expect(findSpeech(recording(20, [[2, 4, 0.5], [12, 15, 0.04]], 0.002), RATE)).toHaveLength(2);
  });
  it('hears everything when the sound is steady, as with music', () => {
    expect(rounded(recording(10, [[0, 10, 0.3]]))).toEqual([[0, 10]]);
  });
  it('ignores clicks, silence and empty recordings', () => {
    expect(findSpeech(recording(10, [[5, 5.06, 0.5]]), RATE)).toEqual([]);
    expect(findSpeech(recording(10, []), RATE)).toEqual([]);
    expect(findSpeech(new Float32Array(0), RATE)).toEqual([]);
  });
});
