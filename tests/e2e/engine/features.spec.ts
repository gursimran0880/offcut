import { expect, test } from '@playwright/test';
import type { Clip, Music, Title } from '../../../src/core/types.ts';
import { clip, edit, exportFile, FRAME_MS, openHarness } from '../helpers.ts';
import { measurePulses, offsets } from '../measure.ts';
import { ffmpeg } from '../media.ts';

const RATE = 48_000;
const change = (base: Clip, more: Partial<Clip>): Clip => ({ ...base, ...more });

/** Mean colour of a box in one frame. The box is written width:height:x:y. */
async function colour(path: string, frame: number, box: string) {
  const { stdout } = await ffmpeg(['-v', 'error', '-i', path, '-vf', `select=eq(n\\,${frame}),crop=${box},scale=1:1:flags=area,format=rgb24`, '-frames:v', '1', '-f', 'rawvideo', '-']);
  return [stdout[0]!, stdout[1]!, stdout[2]!] as const;
}

async function sound(path: string, filter = 'anull') {
  const { stdout } = await ffmpeg(['-v', 'error', '-i', path, '-vn', '-af', filter, '-ac', '1', '-ar', `${RATE}`, '-f', 'f32le', '-']);
  const samples = new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.byteLength));
  const part = (from: number, to: number) => samples.subarray(from * RATE, to * RATE);
  const loudness = (from: number, to: number) => Math.sqrt(part(from, to).reduce((sum, x) => sum + x * x, 0) / part(from, to).length);
  const pitch = (from: number, to: number) => {
    const wave = part(from, to);
    let rises = 0;
    for (let i = 1; i < wave.length; i++) if (wave[i - 1]! < 0 && wave[i]! >= 0) rises++;
    return rises / (to - from);
  };
  return { loudness, pitch };
}

test('a faster clip stays in sync', async ({ page }) => {
  const project = edit([change(clip('0', 0.5, 10.5), { speed: 2 }), clip('0', 0.5, 2.5)]);
  const found = await measurePulses((await exportFile(page, ['a30.mp4'], project, 'fast.mp4')).path);
  console.log('double speed offsets ms', offsets(found).map((n) => n.toFixed(1)).join(' '));
  expect(found.frames).toBe(210);
  expect(found.flashes).toHaveLength(12);
  expect(found.beeps).toHaveLength(12);
  for (const ms of offsets(found)) expect(Math.abs(ms)).toBeLessThan(FRAME_MS * 1.5);
});

for (const speed of [0.5, 1.5, 3]) {
  test(`speed ${speed} keeps the pitch and an even loudness`, async ({ page }) => {
    const { path } = await exportFile(page, ['tone.mp4'], edit([change(clip('0', 0, 6), { speed })]), `tone${speed}.mp4`);
    const { pitch, loudness } = await sound(path);
    const end = 6 / speed - 0.3;
    const levels = Array.from({ length: 10 }, (_, i) => 0.2 + (i * (end - 0.3)) / 10).map((t) => loudness(t, t + 0.05));
    console.log(`speed ${speed}: pitch ${pitch(0.2, end).toFixed(1)} Hz, loudness ${Math.min(...levels).toFixed(3)} to ${Math.max(...levels).toFixed(3)}`);
    expect(Math.abs(pitch(0.2, end) - 440)).toBeLessThan(5);
    expect(Math.max(...levels) / Math.min(...levels)).toBeLessThan(1.15);
  });
}

test('volume, mute and fades are heard and seen', async ({ page }) => {
  const project = edit([
    clip('0', 0, 1), change(clip('0', 1, 2), { volume: 0.5 }), change(clip('0', 2, 3), { volume: 0 }),
    change(clip('0', 3, 5), { fadeIn: 30, fadeOut: 30 }),
  ]);
  const { path } = await exportFile(page, ['tone.mp4'], project, 'levels.mp4');
  const { loudness } = await sound(path);
  const full = loudness(0.2, 0.8);
  expect(loudness(1.2, 1.8) / full).toBeCloseTo(0.5, 1);
  expect(loudness(2.2, 2.8) / full).toBeLessThan(0.01);
  expect(loudness(3.45, 3.55) / full).toBeCloseTo(0.5, 1);
  const whole = '1280:720:0:0';
  const [black, half, bright] = await Promise.all([90, 105, 119].map(async (f) => Math.max(...(await colour(path, f, whole)))));
  expect(black).toBeLessThan(8);
  expect(half!).toBeGreaterThan(black! + 20);
  expect(bright!).toBeGreaterThan(half! + 20);
});

test('music loops, makes way for sound and stops with the video', async ({ page }) => {
  const music: Music = { assetId: '2', at: 0, in: 0, volume: 0.5, duck: true, loop: true, fadeIn: 0, fadeOut: 0 };
  const project = edit([clip('1', 0, 3), clip('0', 0, 3)], { music });
  const { path } = await exportFile(page, ['tone.mp4', 'mute.mp4', 'music.wav'], project, 'music.mp4');
  const { loudness } = await sound(path, 'highpass=f=2000,highpass=f=2000,highpass=f=2000');
  console.log('music alone', loudness(0.5, 2.5).toFixed(3), 'after its loop', loudness(1.7, 2.7).toFixed(3), 'under sound', loudness(3.5, 5.5).toFixed(3));
  expect(loudness(1.7, 2.7) / loudness(0.3, 1.3)).toBeCloseTo(1, 1);
  expect(loudness(3.5, 5.5) / loudness(0.3, 1.3)).toBeLessThan(0.35);
  expect(loudness(3.5, 5.5) / loudness(0.3, 1.3)).toBeGreaterThan(0.18);
  expect((await measurePulses(path)).frames).toBe(180);
});

test('a sound file is recognised as music', async ({ page }) => {
  await openHarness(page, ['music.wav']);
  expect(await page.evaluate(() => window.harness.describe())).toEqual([
    expect.objectContaining({ kind: 'audio', frames: 45, hasAudio: true }),
  ]);
});

test('turning, flipping and moving put the picture where they say', async ({ page }) => {
  const upright = await exportFile(page, ['a30.mp4'], edit([change(clip('0', 1.5, 2), { placement: { rotate: 90 } })], { aspect: 'vertical' }), 'turned.mp4');
  const [r, g, b] = await colour(upright.path, 0, '200:60:200:60');
  expect(r).toBeGreaterThan(120);
  expect(Math.max(g, b)).toBeLessThan(60);

  const project = edit([
    change(clip('0', 1.5, 2), { placement: { flipX: true } }),
    change(clip('0', 1.5, 2), { placement: { x: 0.5 } }),
  ]);
  const { path } = await exportFile(page, ['a30.mp4'], project, 'flipped.mp4');
  const flipped = await colour(path, 0, '60:200:1160:320');
  expect(flipped[0]).toBeGreaterThan(120);
  expect(Math.max(flipped[1], flipped[2])).toBeLessThan(60);
  expect(Math.max(...(await colour(path, 15, '600:700:10:10')))).toBeLessThan(8);
  expect((await colour(path, 15, '60:200:700:320'))[0]).toBeGreaterThan(120);
});

test('looks change colour and a blurred background fills the bars', async ({ page }) => {
  const cuts = [clip('0', 1.5, 2), change(clip('0', 1.5, 2), { look: { preset: 'mono' } }), change(clip('0', 1.5, 2), { look: { warmth: 100 } })];
  const { path } = await exportFile(page, ['a30.mp4'], edit(cuts), 'looks.mp4');
  const red = '60:200:60:320';
  const [plain, mono] = [await colour(path, 0, red), await colour(path, 15, red)];
  expect(Math.max(...plain) - Math.min(...plain)).toBeGreaterThan(90);
  expect(Math.max(...mono) - Math.min(...mono)).toBeLessThan(8);
  const whole = '1280:720:0:0';
  const [before, warm] = [await colour(path, 0, whole), await colour(path, 30, whole)];
  console.log('plain', before.join(' '), 'warm', warm.join(' '));
  expect(warm[0] - warm[2]).toBeGreaterThan(before[0] - before[2] + 10);

  const bars = '300:600:20:60';
  const project = (fit: 'contain' | 'blur') => edit([clip('0', 1.5, 2)], { fit });
  const plainBars = await exportFile(page, ['b2997.mp4'], project('contain'), 'bars.mp4');
  const blurred = await exportFile(page, ['b2997.mp4'], project('blur'), 'blur.mp4');
  expect(Math.max(...(await colour(plainBars.path, 0, bars)))).toBeLessThan(4);
  expect(Math.max(...(await colour(blurred.path, 0, bars)))).toBeGreaterThan(20);
});

test('titles and caption styles are drawn, and only in their own time', async ({ page }) => {
  const title: Title = { id: 't', text: 'MMMMMM', from: 15, to: 45, style: 'box', size: 200, color: '#00ff00', x: 0.5, y: 0.5 };
  const project = edit([clip('0', 1.5, 3.5)], {
    titles: [title],
    cues: [{ id: 'c', assetId: '0', start: 1.5, end: 3.5, text: 'MMMM MMMM', words: [{ text: 'MMMM', start: 1.5, end: 2.5 }, { text: 'MMMM', start: 2.5, end: 3.5 }] }],
    captionStyle: { visible: true, position: 'bottom', size: 90, preset: 'highlight' },
  });
  const { path } = await exportFile(page, ['mute.mp4'], project, 'titles.mp4');
  // A strip inside the title's box, just above its letters.
  const strip = '300:6:490:310';
  const green = async (frame: number) => { const [r, g, b] = await colour(path, frame, strip); return g - Math.max(r, b); };
  expect(await green(30)).toBeGreaterThan(120);
  expect(await green(5)).toBeLessThan(60);
  expect(await green(50)).toBeLessThan(60);
  // The spoken word turns amber, so blue drops on its side only.
  const blueness = async (frame: number, box: string) => { const [r, , b] = await colour(path, frame, box); return r - b; };
  const [left, right] = ['230:40:400:605', '230:40:650:605'];
  expect(await blueness(12, left!)).toBeGreaterThan((await blueness(50, left!)) + 15);
  expect(await blueness(50, right!)).toBeGreaterThan((await blueness(12, right!)) + 15);
});
