import { expect, test } from '@playwright/test';
import type { Project } from '../../../src/core/types.ts';
import { mediaPath } from '../media.ts';

/** Needs the internet once per run: the speech model comes from Hugging Face. */
test('captions are recognised from real speech, on this device', async ({ page, baseURL }) => {
  const outside = new Set<string>();
  const uploads: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith('http') && url.hostname !== new URL(baseURL!).hostname) outside.add(url.hostname);
    if (request.method() !== 'GET') uploads.push(`${request.method()} ${url.hostname}`);
  });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

  await page.goto('/edit');
  await expect(page.locator('.app')).toHaveAttribute('data-ready', 'true');
  expect([...outside]).toEqual([]);

  await page.getByRole('tab', { name: 'Captions' }).click();
  await page.getByRole('button', { name: 'Generate captions again' }).click();
  await expect(page.getByText('Getting the speech model')).toBeVisible();
  await expect(page.getByText(/^\d+ (MB|KB) of \d+ MB$/)).toBeVisible();
  await expect(page.getByText('Listening to your video')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/^Added \d+ captions/)).toBeVisible({ timeout: 60_000 });

  const text = (await page.locator('.cue textarea').evaluateAll((all) => all.map((t) => (t as HTMLTextAreaElement).value))).join(' ').toLowerCase();
  for (const phrase of ['go to the moon', 'not because they are easy', 'energies and skills', 'postpone']) expect(text).toContain(phrase);
  console.log('hosts contacted:', [...outside].join(', '));
  expect(uploads).toEqual([]);
  expect(errors).toEqual([]);
});

test('long pauses do not lose, repeat or misplace captions', async ({ page }) => {
  await page.goto('/edit');
  await expect(page.locator('.app')).toHaveAttribute('data-ready', 'true');
  await page.getByRole('button', { name: 'New project' }).click();
  await page.getByRole('button', { name: 'Start new' }).click();
  await page.locator('input[type=file]').first().setInputFiles(mediaPath('pauses.mp4'));
  await expect(page.locator('.clip')).toHaveCount(1);
  await page.getByRole('tab', { name: 'Captions' }).click();
  await page.getByRole('button', { name: 'Generate captions' }).click();
  await expect(page.getByText(/^Added \d+ captions/)).toBeVisible({ timeout: 100_000 });
  await expect(page.getByText('Saved on this device')).toBeVisible();

  const { cues } = await page.evaluate(() => JSON.parse(localStorage.getItem('offcut.project')!) as Project);
  console.log(cues.map((c) => `${c.start.toFixed(1)}-${c.end.toFixed(1)} ${c.text}`).join(' | '));
  const text = cues.map((c) => c.text).join(' ').toLowerCase();
  for (const phrase of ['go to the moon', 'because they are easy', 'because that goal', 'energies and skills', 'challenge', 'willing to accept', 'intend to win']) {
    expect(text.split(phrase), phrase).toHaveLength(2);
  }
  // Speech lies at 0-8.6, 14.6-22 and 28-38.4 seconds. Nothing may show in between.
  for (const { start, end, text } of cues) {
    expect(end, text).toBeGreaterThan(start);
    for (const [from, to] of [[9.4, 14.4], [22.8, 27.8]] as const) expect(end <= from || start >= to, `${start}-${end} ${text}`).toBe(true);
  }
});
