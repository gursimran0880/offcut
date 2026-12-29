import { expect, test } from '@playwright/test';
import { clip, edit, exportFile, openHarness } from '../helpers.ts';
import { ffmpeg } from '../media.ts';

const W = 1280;
const H = 720;

/** Average difference per colour channel, 0 to 255. */
function difference(a: Uint8Array, b: Uint8Array) {
  let sum = 0;
  for (let i = 0; i < a.length; i += 4) {
    sum += Math.abs(a[i]! - b[i]!) + Math.abs(a[i + 1]! - b[i + 1]!) + Math.abs(a[i + 2]! - b[i + 2]!);
  }
  return sum / (a.length * 0.75);
}

async function dump(a: Uint8Array, b: Uint8Array, frame: number) {
  const { writeFileSync } = await import('node:fs');
  writeFileSync('.tmp/p.rgba', a); writeFileSync('.tmp/e.rgba', b);
  const raw = (f: string) => ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-i', f];
  await ffmpeg([...raw('.tmp/p.rgba'), ...raw('.tmp/e.rgba'), '-filter_complex', '[0]scale=640:-1[a];[1]scale=640:-1[b];[a][b]vstack', '-frames:v', '1', `.tmp/cmp${frame}.png`]);
}

test('a paused preview shows the same frame as the export', async ({ page }) => {
  const project = edit([clip('0', 2.5, 4.5), clip('1', 3.2, 5.2), clip('0', 8.2, 9.2)], {
    cues: [{ id: 'c', assetId: '0', start: 3, end: 4.2, text: 'The preview and the export share one renderer' }],
  });
  const { path } = await exportFile(page, ['a30.mp4', 'b2997.mp4'], project, 'match.mp4');
  const { stdout } = await ffmpeg(['-v', 'error', '-i', path, '-an', '-pix_fmt', 'rgba', '-f', 'rawvideo', '-']);
  const exported = (frame: number) => new Uint8Array(stdout.subarray(frame * W * H * 4, (frame + 1) * W * H * 4));

  await openHarness(page, ['a30.mp4', 'b2997.mp4']);
  await page.evaluate(([p, w, h]) => window.harness.openPreview(p, w, h), [project, W, H] as const);
  for (const frame of [0, 22, 40, 59, 60, 61, 100, 119, 120, 149, 7]) {
    const still = await page.evaluate((f) => window.harness.still(f), frame);
    const pixels = new Uint8Array(Buffer.from(still.rgba, 'base64'));
    const same = difference(pixels, exported(frame));
    const neighbour = Math.min(...[frame - 1, frame + 1].filter((f) => f >= 0 && f < 150).map((f) => difference(pixels, exported(f))));
    console.log(`frame ${frame}: ${same.toFixed(2)} vs neighbour ${neighbour.toFixed(2)}, seek ${still.ms.toFixed(0)} ms`);
    if (process.env.DUMP) await dump(pixels, exported(frame), frame);
    expect.soft(same).toBeLessThan(6);
    expect(same).toBeLessThan(neighbour);
  }
});

test('playback keeps real time and shows nearly every frame', async ({ page }) => {
  await openHarness(page, ['a30.mp4', 'b2997.mp4']);
  await page.evaluate((p) => window.harness.openPreview(p, 1280, 720), edit([clip('0', 1, 4), clip('1', 2, 6)]));
  const { log, drawn, errors } = await page.evaluate(() => window.harness.play(30, 4));
  expect(errors).toEqual([]);
  const first = log[0]!;
  const last = log.at(-1)!;
  const speed = (last.frame - first.frame) / 30 / ((last.at - first.at) / 1000);
  const expected = last.frame - first.frame;
  console.log(`speed ${speed.toFixed(3)}, drew ${drawn.length} of ${expected} frames`);
  expect(speed).toBeGreaterThan(0.95);
  expect(speed).toBeLessThan(1.05);
  // Shared build machines have no graphics card, so they may skip more pictures.
  expect(drawn.length).toBeGreaterThan(expected * (process.env.CI ? 0.4 : 0.8));
  expect(drawn.map((d) => d.frame)).toEqual(drawn.map((d) => d.frame).toSorted((a, b) => a - b));
});

test('playback keeps up with every effect switched on', async ({ page }) => {
  await openHarness(page, ['a30.mp4', 'b2997.mp4', 'music.wav']);
  const dressed = { look: { preset: 'film', brightness: 10 }, placement: { scale: 1.1, rotate: 180 }, fadeIn: 15, fadeOut: 15 } as const;
  const project = edit([{ ...clip('0', 0, 8), ...dressed, speed: 2 }, { ...clip('1', 2, 6), ...dressed, volume: 0.7 }], {
    fit: 'blur',
    music: { assetId: '2', at: 0, in: 0, volume: 0.5, duck: true, loop: true, fadeIn: 15, fadeOut: 15 },
    titles: [{ id: 't', text: 'A title', from: 0, to: 240, style: 'box', size: 100, color: '#d9a652', x: 0.5, y: 0.3 }],
    cues: [{ id: 'c', assetId: '0', start: 0, end: 8, text: 'words lit one by one as they are spoken' }],
    captionStyle: { visible: true, position: 'bottom', size: 64, preset: 'highlight' },
  });
  await page.evaluate((p) => window.harness.openPreview(p, 1280, 720), project);
  const { log, drawn, errors } = await page.evaluate(() => window.harness.play(30, 5));
  expect(errors).toEqual([]);
  const [first, last] = [log[0]!, log.at(-1)!];
  const speed = (last.frame - first.frame) / 30 / ((last.at - first.at) / 1000);
  console.log(`all effects: speed ${speed.toFixed(3)}, drew ${drawn.length} of ${last.frame - first.frame} frames`);
  expect(speed).toBeGreaterThan(0.95);
  expect(drawn.length).toBeGreaterThan((last.frame - first.frame) * (process.env.CI ? 0.3 : 0.8));
});
