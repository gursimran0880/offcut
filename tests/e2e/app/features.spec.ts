import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { Project } from '../../../src/core/types.ts';
import { ffmpeg, mediaPath } from '../media.ts';

const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('offcut.project')!) as Project);
const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true }).click();
const ruler = (page: Page, x: number) => page.locator('.ruler').click({ position: { x, y: 10 } });
const setSlider = (page: Page, name: string, value: number) => page.getByRole('slider', { name, exact: true }).fill(String(value));

async function open(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto('/edit');
  await expect(page.locator('.app')).toHaveAttribute('data-ready', 'true');
  return errors;
}

test('clip controls change the clip, and each is one undo step', async ({ page }) => {
  const errors = await open(page);
  await page.locator('.clip').first().click();
  const before = (await saved(page)).clips[0]!;

  await page.getByRole('radio', { name: '2×' }).click();
  await setSlider(page, 'Volume', 0.5);
  await page.keyboard.press('Tab');
  await setSlider(page, 'Fade in', 30);
  await page.keyboard.press('Tab');
  await page.getByRole('button', { name: 'Turn right' }).click();
  await page.getByRole('button', { name: 'Flip sideways' }).click();
  await tab(page, 'Filters');
  await page.getByRole('button', { name: 'Forest' }).click();
  expect((await saved(page)).clips[0]).toMatchObject({
    speed: 2, volume: 0.5, fadeIn: 30, placement: { rotate: 90, flipX: true }, look: { preset: 'forest' },
  });
  await page.getByRole('button', { name: 'Use on all clips' }).click();
  expect((await saved(page)).clips.map((c) => c.look?.preset)).toEqual(['forest', 'forest', 'forest']);

  for (let i = 0; i < 7; i++) await page.keyboard.press('Control+z');
  expect((await saved(page)).clips[0]).toEqual(before);
  expect(errors).toEqual([]);
});

test('a fast clip can still be trimmed by dragging', async ({ page }) => {
  await open(page);
  const clip = page.locator('.clip').first();
  await clip.click();
  await page.getByRole('radio', { name: '2×' }).click();
  const [start, box] = [(await saved(page)).clips[0]!, (await clip.boundingBox())!];
  const perFrame = box.width / ((start.out - start.in) / 2);
  await page.mouse.move(box.x + box.width - 4, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 4 - 60, box.y + 40, { steps: 6 });
  await page.mouse.up();
  const removed = start.out - (await saved(page)).clips[0]!.out;
  expect(Math.abs(removed - (60 / perFrame) * 2)).toBeLessThan(3);
});

test('keys duplicate, mute and add text', async ({ page }) => {
  await open(page);
  await page.locator('.clip').first().click();
  await page.keyboard.press('m');
  await page.keyboard.press('d');
  const { clips } = await saved(page);
  expect(clips.map((c) => c.volume)).toEqual([0, 0, undefined, undefined]);
  await page.keyboard.press('t');
  await expect(page.locator('[data-track=titles] .track-block')).toHaveCount(1);
  await page.keyboard.press('Delete');
  await expect(page.locator('[data-track=titles]')).toHaveCount(0);
});

test('text can be written, dragged on the picture and moved on the timeline', async ({ page }) => {
  await open(page);
  await tab(page, 'Text');
  await ruler(page, 200);
  await page.getByRole('button', { name: 'Simple' }).click();
  await page.getByRole('textbox', { name: /^Text at/ }).fill('Lift off');
  const title = async () => (await saved(page)).titles![0]!;
  expect(await title()).toMatchObject({ text: 'Lift off', x: 0.5, y: 0.5 });

  const picture = (await page.getByRole('img', { name: 'Preview' }).boundingBox())!;
  await page.mouse.move(picture.x + picture.width / 2, picture.y + picture.height / 2);
  await page.mouse.down();
  await page.mouse.move(picture.x + picture.width * 0.75, picture.y + picture.height * 0.25, { steps: 5 });
  await page.mouse.up();
  const moved = await title();
  expect(moved.x).toBeCloseTo(0.75, 1);
  expect(moved.y).toBeCloseTo(0.25, 1);

  // Dropped close to the first cut, it lines up with it exactly.
  const block = (await page.locator('[data-track=titles] .track-block').boundingBox())!;
  const second = (await page.locator('.clip').nth(1).boundingBox())!;
  await page.mouse.move(block.x + 40, block.y + 10);
  await page.mouse.down();
  await page.mouse.move(second.x + 40 + 5, block.y + 10, { steps: 6 });
  await page.mouse.up();
  const { clips } = await saved(page);
  expect((await title()).from).toBe(clips[0]!.out - clips[0]!.in);
  expect((await title()).to - (await title()).from).toBe(moved.to - moved.from);
});

test('music plays under the video, survives a refresh and is in the export', async ({ page }) => {
  const errors = await open(page);
  await page.locator('.clip').nth(2).click();
  await page.keyboard.press('Delete');
  await page.locator('.clip').nth(1).click();
  await page.keyboard.press('Delete');
  await page.locator('.clip').first().click();
  await page.keyboard.press('m');
  await tab(page, 'Audio');
  await page.getByLabel('Music file').setInputFiles(mediaPath('music.wav'));
  await expect(page.locator('.music-block')).toBeVisible();
  await expect(page.getByText('Saved on this device')).toBeVisible();
  await expect(page.locator('.clip')).toHaveCount(1);

  await page.reload();
  await expect(page.locator('.app')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('.music-block')).toBeVisible();

  await page.getByRole('button', { name: 'Export' }).click();
  await page.getByRole('dialog').getByText('720p').click();
  await page.getByRole('dialog').getByRole('button', { name: /export/i }).click();
  const link = page.getByRole('link', { name: /download/i }).or(page.getByRole('button', { name: /download/i }));
  await expect(link.first()).toBeVisible({ timeout: 60_000 });
  const download = page.waitForEvent('download');
  await link.first().click();
  const path = test.info().outputPath('music.mp4');
  await (await download).saveAs(path);
  const loud = async (filter: string) => {
    const { stderr } = await ffmpeg(['-i', path, '-vn', '-ss', '2', '-t', '4', '-af', `${filter},volumedetect`, '-f', 'null', '-']);
    return Number(/mean_volume: (-?[\d.]+)/.exec(stderr.toString())![1]);
  };
  const [music, speech] = [await loud('bandpass=f=3000:w=100'), await loud('lowpass=f=1500,lowpass=f=1500')];
  console.log(`music ${music} dB, muted speech band ${speech} dB`);
  expect(music).toBeGreaterThan(-30);
  expect(speech).toBeLessThan(music - 20);
  expect(errors).toEqual([]);
});

test('caption styles are saved and subtitles download', async ({ page }) => {
  await open(page);
  await tab(page, 'Captions');
  await tab(page, 'Style');
  await page.getByRole('button', { name: 'Word by word' }).click();
  expect((await saved(page)).captionStyle.preset).toBe('highlight');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'SRT' }).click();
  const text = readFileSync(await (await download).path(), 'utf8');
  expect(text.match(/-->/g)).toHaveLength(13);
  expect(text).toMatch(/^1\n00:00:\d\d,\d{3} --> 00:00:\d\d,\d{3}\nWe choose to go to the moon/);
});
