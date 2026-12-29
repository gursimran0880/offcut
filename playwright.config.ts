import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';

/**
 * Two suites, one port. The engine suite drives the engine directly through the dev
 * server. The app suite uses the finished build, with the headers the real host sends.
 */
const suite = process.env.SUITE === 'app' ? 'app' : 'engine';
const base = `http://localhost:${process.env.OFFCUT_PORT ?? 3003}`;
const url = suite === 'app' ? `${base}/` : `${base}/tests/harness/`;

export default defineConfig({
  testDir: `tests/e2e/${suite}`,
  globalSetup: './tests/e2e/media.ts',
  // Chrome cancels downloads whose path passes Windows' 260 character limit, so keep it short.
  outputDir: process.platform === 'win32' ? join(tmpdir(), 'offcut-tests') : '.tmp/results',
  timeout: 120_000,
  workers: process.env.CI ? 1 : 3,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // On GitHub, failures also show as notes on the run, readable without opening the log.
  reporter: process.env.CI ? [['list'], ['github']] : [['list']],
  use: {
    baseURL: base,
    // The installed browser, because bundled Chromium has no H.264 or AAC.
    channel: process.env.BROWSER_CHANNEL ?? 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: suite === 'app' ? 'npx vite preview' : 'npx vite',
    url,
    timeout: 20_000,
    reuseExistingServer: false,
  },
});
