import { expect, test, type Page } from '@playwright/test';
import type { Project } from '../../../src/core/types.ts';
import { makeZip } from '../../../src/core/zip.ts';
import { measurePulses, offsets } from '../measure.ts';
import { mediaPath } from '../media.ts';

const clips = (page: Page) => page.locator('.clip');
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Your projects' });
const card = (page: Page, name: string) => dialog(page).getByRole('button', { name: new RegExp(`^(\\d+:\\d+)?\\s*${name}`) });
const openName = (page: Page) => page.getByLabel('Project name');
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('offcut.project')!) as Project);
/** Names of the video files kept in this browser. */
const videos = (page: Page) =>
  page.evaluate(async () => {
    const names: string[] = [];
    for await (const name of (await (await navigator.storage.getDirectory()).getDirectoryHandle('media')).keys()) names.push(name);
    return names.sort();
  });

async function start(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto('/edit');
  await expect(page.locator('.app')).toHaveAttribute('data-ready', 'true');
  return errors;
}

/** Makes a new project holding one clip, fully saved. */
async function make(page: Page, name: string, file: string) {
  await page.getByRole('button', { name: 'New project' }).click();
  await expect(clips(page)).toHaveCount(0);
  await page.locator('input[type=file]').first().setInputFiles(mediaPath(file));
  await expect(clips(page)).toHaveCount(1);
  await openName(page).fill(name);
  await expect(page.getByText('Saved on this device')).toBeVisible();
}

const list = (page: Page) => page.getByRole('button', { name: 'Projects', exact: true }).click();

test('every project is kept, and opens again with its video and edits', async ({ page }) => {
  const errors = await start(page);
  await make(page, 'Holiday', 'a30.mp4');
  await page.locator('.ruler').click({ position: { x: 400, y: 10 } });
  await page.keyboard.press('s');
  const holiday = await stored(page);
  await make(page, 'Birthday', 'b2997.mp4');

  // A refresh runs the clean-up of unused videos, which must spare the project that is not open.
  await page.reload();
  await expect(page.locator('.app')).toHaveAttribute('data-ready', 'true');
  await expect(openName(page)).toHaveValue('Birthday');
  await list(page);
  await expect(dialog(page).locator('.project-card')).toHaveCount(2);
  await expect(dialog(page).locator('.project-cover img')).toHaveCount(2);
  await card(page, 'Holiday').click();
  await expect(openName(page)).toHaveValue('Holiday');
  await expect(clips(page)).toHaveCount(2);
  expect(await stored(page)).toEqual(holiday);
  await expect(page.locator('.notice')).toHaveCount(0);

  await page.keyboard.press('Control+e');
  await page.getByText('720p').click();
  await page.getByRole('button', { name: 'Export MP4' }).click();
  await expect(page.getByText('Your video is ready')).toBeVisible({ timeout: 60_000 });
  expect(errors).toEqual([]);
});

test('deleting a project removes only videos that no other project uses', async ({ page }) => {
  await start(page);
  await make(page, 'First', 'a30.mp4');
  const first = Object.keys((await stored(page)).assets);
  await list(page);
  await dialog(page).getByRole('button', { name: 'More for First' }).click();
  await page.getByRole('menuitem', { name: 'Make a copy' }).click();
  await expect(card(page, 'First copy')).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Close' }).click();
  await make(page, 'Second', 'b2997.mp4');
  const second = Object.keys((await stored(page)).assets);
  await expect.poll(() => videos(page)).toEqual([...first, ...second].sort());

  const remove = async (name: string) => {
    await dialog(page).getByRole('button', { name: `More for ${name}`, exact: true }).click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Delete project' }).click();
    await expect(dialog(page).getByRole('button', { name: `More for ${name}`, exact: true })).toHaveCount(0);
  };
  await list(page);
  await remove('First');
  expect(await videos(page)).toEqual([...first, ...second].sort());
  await remove('First copy');
  await expect.poll(() => videos(page)).toEqual(second);
  // The open project can be deleted too, and leaves an empty one behind.
  await remove('Second');
  await expect.poll(() => videos(page)).toEqual([]);
  await expect(dialog(page).getByText('No saved projects yet')).toBeVisible();
});

test('a project that cannot be read stops the clean-up instead of losing its video', async ({ page }) => {
  await start(page);
  await make(page, 'Damaged', 'a30.mp4');
  const damaged = await stored(page);
  await make(page, 'Fine', 'b2997.mp4');
  await page.evaluate(async (id) => {
    const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('projects');
    const file = await (await dir.getFileHandle(id)).createWritable();
    await file.write('{ half a file');
    await file.close();
  }, damaged.id!);
  await page.reload();
  await expect(page.locator('.app')).toHaveAttribute('data-ready', 'true');
  await page.waitForTimeout(1000);
  expect(await videos(page)).toContain(Object.keys(damaged.assets)[0]);
  await list(page);
  await expect(page.getByText('One of your saved projects could not be read')).toBeAttached();
});

test('a project saved by the previous version opens, and is then kept with the others', async ({ page }) => {
  await start(page);
  await make(page, 'From before', 'a30.mp4');
  // The previous version stored the same thing without an id, and had no list of projects.
  await page.evaluate(async () => {
    const { id: _, ...project } = JSON.parse(localStorage.getItem('offcut.project')!);
    localStorage.setItem('offcut.project', JSON.stringify(project));
    await (await navigator.storage.getDirectory()).removeEntry('projects', { recursive: true });
  });
  await page.reload();
  await expect(openName(page)).toHaveValue('From before');
  await expect(clips(page)).toHaveCount(1);
  await make(page, 'New', 'b2997.mp4');
  await list(page);
  await card(page, 'From before').click();
  await expect(openName(page)).toHaveValue('From before');
  await expect(clips(page)).toHaveCount(1);
});

test('a project saved as a file opens on another computer and exports in sync', async ({ page, browser }) => {
  await start(page);
  await make(page, 'Moves house', 'a30.mp4');
  await page.locator('.ruler').click({ position: { x: 400, y: 10 } });
  await page.keyboard.press('s');
  await page.keyboard.press('Home');
  await page.keyboard.press('c');
  await page.getByRole('tab', { name: 'Audio' }).click();
  await page.getByLabel('Music file').setInputFiles(mediaPath('music.wav'));
  await expect(page.locator('.music-block')).toBeVisible();
  const before = await stored(page);
  await list(page);
  await dialog(page).getByRole('button', { name: 'More for Moves house' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: 'Save as a file' }).click();
  const path = test.info().outputPath('moves.offcut');
  expect((await download).suggestedFilename()).toBe('Moves house.offcut');
  await (await download).saveAs(path);

  // A new context shares nothing with the first, like a different computer.
  const elsewhere = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 900 } });
  const other = await elsewhere.newPage();
  const errors = await start(other);
  await list(other);
  await other.getByLabel('Project file').setInputFiles(path);
  await expect(openName(other)).toHaveValue('Moves house');
  await expect(clips(other)).toHaveCount(2);
  await expect(other.locator('.music-block')).toBeVisible();
  const after = await stored(other);
  expect(after.id).not.toBe(before.id);
  expect(after.clips.map((clip) => [clip.in, clip.out])).toEqual(before.clips.map((clip) => [clip.in, clip.out]));
  expect(after.cues.map((cue) => cue.text)).toEqual(before.cues.map((cue) => cue.text));

  // Without the music its beeps can be measured, after a refresh, from the copy now stored there.
  await expect(other.getByText('Saved on this device')).toBeVisible();
  await other.reload();
  await expect(other.locator('.app')).toHaveAttribute('data-ready', 'true');
  await other.locator('.music-block').click();
  await other.keyboard.press('Delete');
  await other.keyboard.press('Control+e');
  await other.getByText('720p').click();
  const video = other.waitForEvent('download');
  await other.getByRole('button', { name: 'Export MP4' }).click();
  const out = test.info().outputPath('out.mp4');
  await (await video).saveAs(out);
  const found = await measurePulses(out);
  expect(found.frames).toBe(360);
  for (const ms of offsets(found)) expect(Math.abs(ms)).toBeLessThan(1000 / 30);
  expect(errors).toEqual([]);
  await elsewhere.close();
});

test('a broken or strange project file is refused, and the open project stays', async ({ page }) => {
  await start(page);
  await make(page, 'Safe', 'a30.mp4');
  const before = await stored(page);
  const open = async (name: string, buffer: Buffer) => {
    await list(page);
    await page.getByLabel('Project file').setInputFiles({ name, mimeType: 'application/octet-stream', buffer });
  };
  const zip = async (about: unknown, video: string) =>
    Buffer.from(await (await makeZip([{ name: 'project.json', data: new Blob([JSON.stringify(about)]) }, { name: 'videos/1', data: new Blob([video]) }])).arrayBuffer());
  await open('text.offcut', Buffer.from('not a project'));
  await expect(page.getByText('“text.offcut” could not be opened. It is not a complete Offcut project file.')).toBeVisible();
  await open('future.offcut', await zip({ project: { version: 9 } }, ''));
  await expect(page.getByText('“future.offcut” could not be opened. It was made by a newer version of Offcut.')).toBeVisible();
  await open('fake.offcut', await zip({ files: { a: 'videos/1' }, project: { version: 1 } }, 'not a video'));
  await expect(page.getByText(/“fake.offcut” could not be opened/)).toBeVisible();
  expect(await stored(page)).toEqual(before);
});
