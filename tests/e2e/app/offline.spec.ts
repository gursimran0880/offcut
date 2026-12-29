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
