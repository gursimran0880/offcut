/**
 * Measures export time against clip length: node tools/bench.ts, with the dev server running.
 * The source is a 1080p H.264 file with film-like noise, so it is as heavy as real footage.
 */
import { existsSync, mkdirSync } from 'node:fs';
import { cpus } from 'node:os';
import { chromium } from '@playwright/test';
import { clip, edit, openHarness } from '../tests/e2e/helpers.ts';
import { ffmpeg, mediaPath } from '../tests/e2e/media.ts';

mkdirSync('.tmp/media', { recursive: true });
const source = mediaPath('bench1080.mp4');
if (!existsSync(source)) {
  await ffmpeg([
    '-f', 'lavfi', '-i', 'testsrc2=s=1920x1080:r=30:d=62', '-f', 'lavfi', '-i', 'anoisesrc=a=0.1:c=pink:r=44100:d=62',
    '-vf', 'noise=alls=12:allf=t', '-c:v', 'libx264', '-preset', 'ultrafast', '-b:v', '12M', '-maxrate', '14M', '-bufsize', '24M',
    '-g', '60', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', source,
  ]);
}

const ROUNDS = 3;
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'chrome' });
const page = await browser.newPage({ baseURL: `http://localhost:${process.env.OFFCUT_PORT ?? 3003}` });
const leaks: string[] = [];
page.on('console', (message) => /garbage collected without being closed/.test(message.text()) && leaks.push(message.text()));
await openHarness(page, ['bench1080.mp4']);
// One short export first, so start-up cost is not charged to the first result.
await page.evaluate((p) => window.harness.export(p, 720), edit([clip('0', 0, 1)]));

console.log(`${browser.version()} on ${cpus()[0]!.model.trim()}`);
/** A filter, a blurred background, a title, captions lit word by word, volume and fades. */
const dressed = edit([{ ...clip('0', 0.5, 60.5), look: { preset: 'film' }, volume: 0.8, fadeIn: 15, fadeOut: 15 }], {
  fit: 'blur', aspect: 'square',
  titles: [{ id: 't', text: 'A title', from: 0, to: 1800, style: 'box', size: 90, color: '#d9a652', x: 0.5, y: 0.12 }],
  cues: [{ id: 'c', assetId: '0', start: 0, end: 61, text: 'words lit one by one as they are spoken' }],
  captionStyle: { visible: true, position: 'bottom', size: 64, preset: 'highlight' },
});
const plain = (seconds: number) => edit([clip('0', 0.5, 0.5 + seconds)]);
for (const [name, project, seconds, resolution] of [
  ['plain', plain(15), 15, 1080], ['plain', plain(60), 60, 1080], ['plain', plain(60), 60, 720], ['every effect, square', dressed, 60, 1080],
] as const) {
  const times: number[] = [];
  let size = 0;
  for (let i = 0; i < ROUNDS; i++) {
    const result = await page.evaluate(([p, r]) => window.harness.export(p, r), [project, resolution] as const);
    times.push(result.ms / 1000);
    size = result.size;
  }
  const median = times.toSorted((a, b) => a - b)[1]!;
  console.log(
    `${name}, ${seconds} s at ${resolution}p: median ${median.toFixed(1)} s (${times.map((t) => t.toFixed(1)).join(', ')}), ${(seconds / median).toFixed(1)}x real time, ${(size / 1e6).toFixed(1)} MB`,
  );
}
console.log(`frames leaked: ${leaks.length}`);
await browser.close();
