import { expect, test } from '@playwright/test';

test('the landing page shows a working caption example and opens the editor', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  await page.goto('/');
  const picture = page.locator('.demo .burned');
  await expect(picture).toHaveText('but because they are hard,');

  await page.getByRole('button', { name: 'not because they are easy' }).click();
  await expect(picture).toHaveText('not because they are easy,');
  await page.getByLabel('Edit this line').fill('not because it is simple');
  await expect(picture).toHaveText('not because it is simple');
  await expect(page.locator('.demo img:visible')).toHaveCount(1);
  expect(problems).toEqual([]);

  await page.getByRole('link', { name: 'Open the editor' }).first().click();
  await expect(page).toHaveURL(/\/edit$/);
  await expect(page.locator('.app')).toHaveAttribute('data-ready', 'true');
});

test('the landing page fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
