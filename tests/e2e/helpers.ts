import { test, type Page } from '@playwright/test';
import type { HarnessProject } from '../harness/harness.ts';
import type { Clip } from '../../src/core/types.ts';
import { mediaPath } from './media.ts';

export const FRAME_MS = 1000 / 30;

export const clip = (assetId: string, start: number, end: number): Clip => ({
  id: `${assetId}:${start}`, assetId, in: Math.round(start * 30), out: Math.round(end * 30),
});

export const edit = (clips: Clip[], more: Partial<HarnessProject> = {}): HarnessProject => ({
  version: 1, name: 'test', clips, cues: [], aspect: 'landscape', fit: 'contain',
  captionStyle: { visible: true, position: 'bottom', size: 64 }, ...more,
});

export async function exportFile(page: Page, names: string[], project: HarnessProject, out: string) {
  await openHarness(page, names);
  const result = await page.evaluate((p) => window.harness.export(p, 720), project);
  const download = page.waitForEvent('download');
  await page.evaluate((url) => Object.assign(document.createElement('a'), { href: url, download: 'x.mp4' }).click(), result.url);
  const path = test.info().outputPath(out);
  await (await download).saveAs(path);
  return { path, ms: result.ms };
}

export async function openHarness(page: Page, names: string[]) {
  await page.goto('/tests/harness/');
  await page.setInputFiles('#file', names.map(mediaPath));
  await page.waitForFunction(() => window.harness);
}
