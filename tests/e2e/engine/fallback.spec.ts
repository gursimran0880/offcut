import { expect, test } from '@playwright/test';
import { clip, edit, exportFile, FRAME_MS } from '../helpers.ts';
import { measurePulses, offsets } from '../measure.ts';

test('sound stays in sync with the bundled AAC encoder, for systems without one', async ({ page }) => {
  let forced = false;
  await page.context().route('**/src/engine/exporter.ts*', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(/await canEncodeAudio\(/, () => ((forced = true), 'false && await canEncodeAudio('));
    await route.fulfill({ response, body });
  });
  const { path } = await exportFile(page, ['a30.mp4'], edit([clip('0', 2.5, 8.5)]), 'fallback.mp4');
  expect(forced).toBe(true);
  const found = await measurePulses(path);
  console.log('fallback offsets ms', offsets(found).map((n) => n.toFixed(1)).join(' '));
  expect(found.beeps).toHaveLength(6);
  for (const ms of offsets(found)) expect(Math.abs(ms)).toBeLessThan(FRAME_MS);
});
