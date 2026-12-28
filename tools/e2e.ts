/** Runs one browser suite: node tools/e2e.ts <engine|app> [Playwright options]. */
import { spawnSync } from 'node:child_process';

const [suite = 'engine', ...options] = process.argv.slice(2);
const { status } = spawnSync('npx', ['playwright', 'test', ...options], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, SUITE: suite },
});
process.exit(status ?? 1);
