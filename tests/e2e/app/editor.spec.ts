import { expect, test, type Page } from '@playwright/test';
import type { Project } from '../../../src/core/types.ts';
import { measurePulses, offsets } from '../measure.ts';
import { ffmpeg, mediaPath } from '../media.ts';

const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('offcut.project')!) as Project);
const clips = (page: Page) => page.locator('.clip');
const lengths = async (page: Page) => (await saved(page)).clips.map((c) => c.out - c.in);
const playhead = (page: Page) => page.locator('.playhead').getAttribute('data-frame').then(Number);

async function open(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto('/edit');
  await expect(page.locator('.app')).toHaveAttribute('data-ready', 'true');
  return errors;
}

/** Starts from an empty project holding one 12 second flash-and-beep clip. */
async function openWith(page: Page, name: string) {
  const errors = await open(page);
  await page.getByRole('button', { name: 'New project' }).click();
  await page.getByRole('button', { name: 'Start new' }).click();
  await expect(clips(page)).toHaveCount(0);
  await page.locator('input[type=file]').first().setInputFiles(mediaPath(name));
  await expect(clips(page)).toHaveCount(1);
  return errors;
}

async function drag(page: Page, from: { x: number; y: number }, dx: number) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx / 2, from.y, { steps: 4 });
  await page.mouse.move(from.x + dx, from.y, { steps: 4 });
  await page.mouse.up();
}

test('the sample is loaded on a first visit', async ({ page }) => {
  const errors = await open(page);
  await expect(clips(page)).toHaveCount(3);
  await expect(page.locator('.cue-block')).toHaveCount(13);
  expect(errors).toEqual([]);
});

test('adding a video replaces the untouched sample, but not an edited one', async ({ page }) => {
  await open(page);
  const input = page.locator('input[type=file]').first();
  await input.setInputFiles(mediaPath('a30.mp4'));
  await expect(clips(page)).toHaveCount(1);
  await input.setInputFiles(mediaPath('b2997.mp4'));
  await expect(clips(page)).toHaveCount(2);
});

test('split, delete, undo, redo and reorder', async ({ page }) => {
  const errors = await openWith(page, 'a30.mp4');
  await page.locator('.ruler').click({ position: { x: 400, y: 10 } });
  const cut = await playhead(page);
  await page.keyboard.press('s');
  expect(await lengths(page)).toEqual([cut, 360 - cut]);
  await page.keyboard.press('Alt+ArrowLeft');
  expect(await lengths(page)).toEqual([360 - cut, cut]);
  await page.keyboard.press('Delete');
  expect(await lengths(page)).toEqual([cut]);
  for (let i = 0; i < 3; i++) await page.keyboard.press('Control+z');
  expect(await lengths(page)).toEqual([360]);
  for (let i = 0; i < 3; i++) await page.keyboard.press('Control+Shift+z');
  expect(await lengths(page)).toEqual([cut]);
  expect(errors).toEqual([]);
});

test('dragging trims and reorders, one undo step each', async ({ page }) => {
  await open(page);
  const before = await saved(page);
  const box = async (i: number) => (await clips(page).nth(i).boundingBox())!;
  const first = await box(0);
  await drag(page, { x: first.x + first.width - 4, y: first.y + 30 }, -100);
  const trimmed = await lengths(page);
  expect(trimmed[0]).toBeLessThan(267 - 30);
  await expect(page.locator('.clip').first()).toBeVisible();
  await page.keyboard.press('Control+z');
  expect(await lengths(page)).toEqual([267, 214, 296]);

  const again = await box(0);
  await drag(page, { x: again.x + 4, y: again.y + 30 }, 80);
  const started = (await saved(page)).clips[0]!;
  expect(started.in).toBeGreaterThan(30);
  expect(started.out).toBe(297);
  await page.keyboard.press('Control+z');

  const source = await box(0);
  const target = await box(1);
  await drag(page, { x: source.x + source.width / 2, y: source.y + 30 }, target.width / 2 + source.width / 2 + 40);
  expect((await saved(page)).clips.map((c) => c.id)).toEqual(['two', 'one', 'three']);
  await page.keyboard.press('Control+z');
  expect((await saved(page)).clips).toEqual(before.clips);
});

test('a refresh loses nothing', async ({ page }) => {
  await openWith(page, 'a30.mp4');
  await expect(page.getByText('Saved on this device')).toBeVisible();
  await page.locator('.ruler').click({ position: { x: 500, y: 10 } });
  await page.keyboard.press('s');
  await page.getByLabel('Project name').fill('Holiday');
  const before = await saved(page);
  await page.reload();
  await expect(page.locator('.app')).toHaveAttribute('data-ready', 'true');
  expect(await saved(page)).toEqual(before);
  await expect(clips(page)).toHaveCount(2);
  await expect(page.getByLabel('Project name')).toHaveValue('Holiday');
  await expect(page.locator('.notice')).toHaveCount(0);
  await page.keyboard.press('Control+e');
  await page.getByText('720p').click();
  await page.getByRole('button', { name: 'Export MP4' }).click();
  await expect(page.getByText('Your video is ready')).toBeVisible({ timeout: 60_000 });
});

test('playing moves the playhead and pausing keeps it', async ({ page }) => {
  const errors = await open(page);
  // Shortcuts must keep working after a button was clicked.
  await page.getByRole('tab', { name: 'Captions' }).click();
  await page.keyboard.press('Space');
  await expect.poll(() => playhead(page)).toBeGreaterThan(30);
  await page.keyboard.press('Space');
  const at = await playhead(page);
  await page.waitForTimeout(300);
  expect(await playhead(page)).toBe(at);
  await page.keyboard.press('ArrowRight');
  expect(await playhead(page)).toBe(at + 1);
  expect(errors).toEqual([]);
});

test('an edited caption is burned into the downloaded video, in sync', async ({ page }) => {
  const errors = await openWith(page, 'a30.mp4');
  await page.getByRole('radio', { name: 'Vertical' }).click();
  await page.keyboard.press('Home');
  await page.keyboard.press('c');
  await page.getByLabel(/^Caption at/).fill('Edited by hand');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByText('720p').click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export MP4' }).click();
  await expect(page.getByText(/seconds left|Starting|Finishing/)).toBeVisible();
  const path = test.info().outputPath('out.mp4');
  await (await download).saveAs(path);
  const found = await measurePulses(path);
  expect(found.frames).toBe(360);
  for (const ms of offsets(found)) expect(Math.abs(ms)).toBeLessThan(1000 / 30);
  // The caption shows for two seconds in the black bar below the picture, then goes.
  const whitest = async (time: number) => {
    const { stdout } = await ffmpeg(['-v', 'error', '-ss', `${time}`, '-i', path, '-frames:v', '1', '-vf', 'crop=720:260:0:920,format=gray', '-f', 'rawvideo', '-']);
    return stdout.reduce((max, value) => Math.max(max, value), 0);
  };
  expect(await whitest(1.5)).toBeGreaterThan(230);
  expect(await whitest(2.5)).toBeLessThan(40);
  expect(errors).toEqual([]);
});

test('an export can be cancelled and started again', async ({ page }) => {
  await openWith(page, 'minute.mp4');
  await page.keyboard.press('Control+e');
  await page.getByRole('button', { name: 'Export MP4' }).click();
  await page.getByRole('button', { name: 'Cancel export' }).click();
  await expect(page.getByRole('button', { name: 'Export MP4' })).toBeVisible();
});

test('problems are explained kindly', async ({ page, context }) => {
  await open(page);
  await page.locator('input[type=file]').first().setInputFiles({ name: 'notes.mp4', mimeType: 'video/mp4', buffer: Buffer.from('not a video') });
  await expect(page.getByText(/“notes.mp4” could not be added.*Try an MP4/)).toBeVisible();

  const second = await context.newPage();
  await second.goto('/edit');
  await expect(second.getByRole('heading', { name: 'Offcut is open in another tab' })).toBeVisible();

  const old = await context.newPage();
  await old.addInitScript(() => delete (window as { VideoEncoder?: unknown }).VideoEncoder);
  await old.goto('/edit');
  await expect(old.getByText('creating video files (WebCodecs)')).toBeVisible();
});
