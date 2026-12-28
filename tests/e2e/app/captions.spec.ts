import { expect, test } from '@playwright/test';

/** Needs the internet once per run: the speech model comes from Hugging Face. */
test('captions are recognised from real speech, on this device', async ({ page }) => {
  const outside = new Set<string>();
  const uploads: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith('http') && url.hostname !== 'localhost') outside.add(url.hostname);
    if (request.method() !== 'GET') uploads.push(`${request.method()} ${url.hostname}`);
  });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

  await page.goto('/');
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
