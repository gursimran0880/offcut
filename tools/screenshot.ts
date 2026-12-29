/** Retakes docs/editor.png from the built site: npm run build, npm run preview, then node tools/screenshot.ts. */
import { chromium } from '@playwright/test';

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(`http://localhost:${process.env.OFFCUT_PORT ?? 3003}/edit`);
await page.waitForSelector('[data-ready=true]');
await page.getByRole('tab', { name: 'Captions' }).click();
for (let i = 0; i < 7; i++) await page.keyboard.press('Shift+ArrowRight');
await page.waitForTimeout(1500);
await page.screenshot({ path: 'docs/editor.png' });
await browser.close();
