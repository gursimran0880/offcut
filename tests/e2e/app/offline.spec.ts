import { expect, test } from '@playwright/test';

test('opens and exports without a connection after the first visit', async ({ page, context }) => {
  await page.goto('/edit');
  await expect(page.locator('.app')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect(page.getByText('Saved on this device')).toBeVisible();
  await page.reload();
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.clip')).toHaveCount(3);
  await page.keyboard.press('Control+e');
  await page.getByText('720p').click();
  await page.getByRole('button', { name: 'Export MP4' }).click();
  await expect(page.getByText('Your video is ready')).toBeVisible({ timeout: 60_000 });
});

test('a wrong file served while an update goes live is not kept', async ({ page, context }) => {
  // What the host really did: it sent the home page for an editor page it did not have yet.
  const home = await (await context.request.get('/')).text();
  let wrong = 0;
  await context.route('**/edit.html', (route) => {
    wrong++;
    return route.fulfill({ contentType: 'text/html', body: home });
  });
  const worker = () => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.active);
  await page.goto('/edit');
  await expect.poll(() => wrong).toBeGreaterThan(0);
  await page.waitForTimeout(3000);
  expect(await worker()).toBe(false);

  await context.unroute('**/edit.html');
  await page.reload();
  await expect.poll(worker).toBe(true);
  await context.setOffline(true);
  await page.goto('/edit');
  await expect(page).toHaveTitle('Offcut editor');
  await expect(page.locator('.app')).toHaveAttribute('data-ready', 'true');
});
