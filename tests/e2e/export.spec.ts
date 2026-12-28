import { expect, test, type Page } from '@playwright/test';
import type { HarnessProject } from '../harness/harness.ts';
import type { Clip } from '../../src/core/types.ts';
import { measurePulses, offsets } from './measure.ts';
import { ffmpeg, mediaPath } from './media.ts';

const FRAME_MS = 1000 / 30;

const clip = (assetId: string, start: number, end: number): Clip => ({
  id: `${assetId}:${start}`, assetId, in: Math.round(start * 30), out: Math.round(end * 30),
});

const edit = (clips: Clip[], more: Partial<HarnessProject> = {}): HarnessProject => ({
  version: 1, name: 'test', clips, cues: [], aspect: 'landscape', fit: 'contain',
  captionStyle: { visible: true, position: 'bottom', size: 64 }, ...more,
});

async function exportFile(page: Page, names: string[], project: HarnessProject, out: string) {
  await page.goto('/tests/harness/');
  await page.setInputFiles('#file', names.map(mediaPath));
  await page.waitForFunction(() => window.harness);
  const result = await page.evaluate((p) => window.harness.export(p, 720), project);
  const download = page.waitForEvent('download');
  await page.evaluate((url) => Object.assign(document.createElement('a'), { href: url, download: 'x.mp4' }).click(), result.url);
  const path = test.info().outputPath(out);
  await (await download).saveAs(path);
  return { path, ms: result.ms };
}

test('a trimmed clip keeps sound and picture in sync', async ({ page }) => {
  const { path } = await exportFile(page, ['a30.mp4'], edit([clip('0', 2.5, 8.5)]), 'trim.mp4');
  const found = await measurePulses(path);
  console.log('trim offsets ms', offsets(found).map((n) => n.toFixed(1)).join(' '), 'beeps', found.beeps.join(' '));
  expect(found.frames).toBe(180);
  expect(found.flashes).toEqual([15, 45, 75, 105, 135, 165]);
  expect(found.beeps).toHaveLength(6);
  for (const ms of offsets(found)) expect(Math.abs(ms)).toBeLessThan(FRAME_MS);
});

test('several clips from different files stay in sync', async ({ page }) => {
  const project = edit([clip('1', 1.5, 4.5), clip('0', 6.5, 9.5), clip('2', 0.5, 3.5), clip('0', 0.5, 2.5)], { aspect: 'square', fit: 'cover' });
  const { path } = await exportFile(page, ['a30.mp4', 'b2997.mp4', 'c30.webm'], project, 'mixed.mp4');
  const found = await measurePulses(path);
  console.log('mixed offsets ms', offsets(found).map((n) => n.toFixed(1)).join(' '), 'flashes', found.flashes.join(' '));
  expect(found.frames).toBe(330);
  expect(found.flashes).toHaveLength(11);
  expect(found.beeps).toHaveLength(11);
  for (const ms of offsets(found)) expect(Math.abs(ms)).toBeLessThan(FRAME_MS);
});

test('sound does not drift over a minute', async ({ page }) => {
  const { path, ms } = await exportFile(page, ['minute.mp4'], edit([clip('0', 0.5, 60.5)]), 'minute.mp4');
  const found = await measurePulses(path);
  const all = offsets(found);
  console.log(`minute: first ${all[0]!.toFixed(1)} ms, last ${all.at(-1)!.toFixed(1)} ms, export took ${(ms / 1000).toFixed(1)} s`);
  expect(all).toHaveLength(60);
  for (const offset of all) expect(Math.abs(offset)).toBeLessThan(FRAME_MS);
  expect(Math.abs(all.at(-1)! - all[0]!)).toBeLessThan(5);
});

test('the file is standard H.264 and AAC and decodes without errors', async ({ page }) => {
  const { path } = await exportFile(page, ['a30.mp4'], edit([clip('0', 1, 3)], { aspect: 'vertical' }), 'vertical.mp4');
  const { stderr } = await ffmpeg(['-v', 'info', '-xerror', '-i', path, '-f', 'null', '-']);
  const text = stderr.toString();
  expect(text).toMatch(/Video: h264 .*720x1280/);
  expect(text).toMatch(/Audio: aac .*48000 Hz, stereo/);
  expect(text).toMatch(/Duration: 00:00:02\.0/);
});

test('cancelling stops the export and leaves no file behind', async ({ page }) => {
  await page.goto('/tests/harness/');
  await page.setInputFiles('#file', mediaPath('minute.mp4'));
  await page.waitForFunction(() => window.harness);
  const result = await page.evaluate((p) => window.harness.export(p, 720, 30), edit([clip('0', 0, 60)]));
  expect(result.url).toBeNull();
  const left = await page.evaluate(async () => {
    const names: string[] = [];
    for await (const name of (await navigator.storage.getDirectory()).keys()) names.push(name);
    return names;
  });
  expect(left).toEqual([]);
});
