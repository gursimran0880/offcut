import { describe, expect, it } from 'vitest';
import { outputSize, placePicture, wrapText } from '../../src/core/layout.ts';
import { resampleInto } from '../../src/engine/resample.ts';

describe('resampleInto', () => {
  const tone = (hz: number, rate: number, length: number) =>
    Float32Array.from({ length }, (_, i) => Math.sin((2 * Math.PI * hz * i) / rate));
  const peak = (samples: Float32Array) => samples.reduce((max, x) => Math.max(max, Math.abs(x)), 0);

  it('copies exactly when the rates match', () => {
    const out = new Float32Array(4);
    resampleInto(out, Float32Array.of(1, 2, 3, 4, 5, 6), 10, 11, 48_000, 48_000);
    expect([...out]).toEqual([2, 3, 4, 5]);
  });
  it('reads silence outside the source', () => {
    const out = new Float32Array(3);
    resampleInto(out, Float32Array.of(1, 1), 0, -1, 48_000, 48_000);
    expect([...out]).toEqual([0, 1, 1]);
  });
  it('turns 44.1 kHz into 48 kHz with error under 0.1%', () => {
    const out = new Float32Array(4800);
    resampleInto(out, tone(1000, 44_100, 8000), 0, 1000, 44_100, 48_000);
    const at = 1000 / 44_100;
    const wanted = out.map((_, k) => Math.sin(2 * Math.PI * 1000 * (at + k / 48_000)));
    expect(peak(out.map((x, i) => x - wanted[i]!))).toBeLessThan(0.001);
  });
  it('gives the same result in one block or many', () => {
    const source = tone(440, 44_100, 8000);
    const whole = new Float32Array(960);
    resampleInto(whole, source, 0, 500, 44_100, 48_000);
    const parts = new Float32Array(960);
    for (let k = 0; k < 960; k += 160) {
      resampleInto(parts.subarray(k, k + 160), source, 0, 500 + (k * 44_100) / 48_000, 44_100, 48_000);
    }
    expect(peak(whole.map((x, i) => x - parts[i]!))).toBeLessThan(1e-5);
  });
  it('removes sound the lower rate cannot carry', () => {
    const out = new Float32Array(1600);
    resampleInto(out, tone(12_000, 48_000, 9600), 0, 1000, 48_000, 16_000);
    expect(peak(out)).toBeLessThan(0.01);
  });
});

describe('layout', () => {
  it('gives even pixel sizes for every shape', () => {
    expect(outputSize('landscape', 1080)).toEqual({ width: 1920, height: 1080 });
    expect(outputSize('vertical', 720)).toEqual({ width: 720, height: 1280 });
    expect(outputSize('square', 720)).toEqual({ width: 720, height: 720 });
  });
  it('fits or fills without stretching', () => {
    const frame = { width: 1080, height: 1080 };
    expect(placePicture({ width: 1920, height: 1080 }, frame, 'contain')).toEqual({ x: 0, y: 236.25, width: 1080, height: 607.5 });
    expect(placePicture({ width: 1920, height: 1080 }, frame, 'cover')).toEqual({ x: -420, y: 0, width: 1920, height: 1080 });
  });
  it('wraps words and never loses one', () => {
    const lines = wrapText('a bb ccc extraordinarily d', 6, (s) => s.length);
    expect(lines).toEqual(['a bb', 'ccc', 'extraordinarily', 'd']);
  });
});
