import { expect, test } from '@playwright/test';
import { clip, edit, exportFile, FRAME_MS } from '../helpers.ts';
import { measurePulses, offsets } from '../measure.ts';

/** Makes the export worker's browser deny that it can encode AAC, as Chrome on Linux does. */
const WITHOUT_AAC = `{
  const ask = AudioEncoder.isConfigSupported.bind(AudioEncoder);
  AudioEncoder.isConfigSupported = async (config) =>
    config.codec.startsWith('mp4a') ? { supported: false, config } : ask(config);
}
`;

test('sound stays in sync with the bundled AAC encoder, for systems without one', async ({ page }) => {
  let loaded = false;
  page.on('request', (request) => (loaded ||= request.url().includes('aac-encoder')));
  await page.context().route('**/src/workers/export.worker.ts*', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: WITHOUT_AAC + (await response.text()) });
  });
  const { path } = await exportFile(page, ['a30.mp4'], edit([clip('0', 2.5, 8.5)]), 'fallback.mp4');
  expect(loaded).toBe(true);
  const found = await measurePulses(path);
  console.log('fallback offsets ms', offsets(found).map((n) => n.toFixed(1)).join(' '));
  expect(found.beeps).toHaveLength(6);
  for (const ms of offsets(found)) expect(Math.abs(ms)).toBeLessThan(FRAME_MS);
});
