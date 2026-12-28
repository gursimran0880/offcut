import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/media.ts',
  // Chrome cancels downloads whose path passes Windows' 260 character limit, so keep it short.
  outputDir: process.platform === 'win32' ? join(tmpdir(), 'offcut-tests') : '.tmp/results',
  timeout: 120_000,
  workers: process.env.CI ? 1 : 3,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:3003',
    // The installed browser, because bundled Chromium has no H.264 or AAC.
    channel: process.env.BROWSER_CHANNEL ?? 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npx vite',
    url: 'http://localhost:3003/tests/harness/',
    timeout: 20_000,
    reuseExistingServer: !process.env.CI,
  },
});
