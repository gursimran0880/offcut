import { expect, test, type Page } from '@playwright/test';
import type { Project } from '../../../src/core/types.ts';
import { mediaPath } from '../media.ts';

const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('offcut.project')!) as Project);

async function start(page: Page) {
  await page.goto('/edit');
  await expect(page.locator('.app')).toHaveAttribute('data-ready', 'true');
}

test('caption style, text colours and export quality carry over to the next project', async ({ page }) => {
  await start(page);
  await page.getByRole('tab', { name: 'Captions' }).click();
  await page.getByRole('tab', { name: 'Style' }).click();
  await page.getByRole('button', { name: 'Box', exact: true }).click();
  await page.getByRole('radio', { name: 'Top' }).click();
  await page.getByRole('switch', { name: 'Show in video' }).click();
  await page.getByRole('tab', { name: 'Text', exact: true }).click();
  await page.getByRole('button', { name: 'Title', exact: true }).click();
  await page.locator('input.swatch').fill('#336699');
  await page.locator('input.swatch').blur();
  await page.keyboard.press('Control+e');
  await page.getByText('720p').click();
  await page.getByRole('button', { name: 'Close' }).click();

  await page.reload();
  await expect(page.locator('.app')).toHaveAttribute('data-ready', 'true');
  await page.getByRole('tab', { name: 'Media' }).click();
  await page.getByRole('button', { name: 'New project' }).click();
  await page.locator('input[type=file]').first().setInputFiles(mediaPath('a30.mp4'));
  await expect(page.locator('.clip')).toHaveCount(1);
  // Hiding captions belongs to one project, so it is not carried over.
  expect((await stored(page)).captionStyle).toEqual({ visible: true, position: 'top', size: 64, preset: 'box' });
  await page.getByRole('tab', { name: 'Text', exact: true }).click();
  await page.getByRole('button', { name: 'Title', exact: true }).click();
  await page.getByRole('button', { name: 'Use #336699' }).click();
  expect((await stored(page)).titles![0]!.color).toBe('#336699');
  await page.keyboard.press('Control+e');
  await expect(page.getByRole('radio', { name: /720p/ })).toBeChecked();
});

test('words added or corrected by hand are right the next time captions are generated', async ({ page }) => {
  await start(page);
  await page.getByRole('tab', { name: 'Captions' }).click();
  await page.getByRole('tab', { name: 'Words' }).click();
  await page.getByLabel('It hears').fill('moon');
  await page.getByLabel('Write').fill('Luna');
  await page.getByRole('button', { name: 'Add word' }).click();
  await expect(page.locator('.words li')).toHaveCount(1);
  await page.getByRole('tab', { name: 'List' }).click();
  const generate = async () => {
    await page.getByRole('button', { name: 'Generate captions again' }).click();
    await expect(page.getByText(/^Added \d+ captions/)).toBeVisible({ timeout: 90_000 });
    return (await page.locator('.cue textarea').evaluateAll((all) => all.map((t) => (t as HTMLTextAreaElement).value))).join(' ');
  };
  expect(await generate()).toContain('go to the Luna');

  // The same word put right in two captions is learned.
  const notice = page.getByText('New captions will now say “cause” instead of “because”.');
  for (let i = 0; i < 2; i++) {
    await expect(notice).toHaveCount(0);
    const row = page.locator('.cue textarea').filter({ hasText: /because/i }).first();
    const text = await row.inputValue();
    await row.fill(text.replace(/because/i, 'cause'));
    await row.blur();
  }
  await expect(notice).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss' }).first().click();
  await expect(page.getByText(/^Added \d+ captions/)).toHaveCount(0, { timeout: 10_000 });
  const again = await generate();
  expect(again).not.toMatch(/because/i);
  expect(again).toMatch(/cause/i);
  await page.getByRole('tab', { name: 'Words' }).click();
  await page.getByRole('button', { name: 'Forget Luna' }).click();
  await expect(page.locator('.words li')).toHaveCount(1);
});
