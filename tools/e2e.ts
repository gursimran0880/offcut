/** Runs one browser suite: node tools/e2e.ts <engine|app> [Playwright options]. */
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const [suite = 'engine', ...options] = process.argv.slice(2);
const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');
const { status } = spawnSync(process.execPath, [cli, 'test', ...options], {
  stdio: 'inherit',
  env: { ...process.env, SUITE: suite },
});
process.exit(status ?? 1);
