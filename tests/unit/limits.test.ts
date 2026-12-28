import { expect, it } from 'vitest';
import { checkFile, formatBytes } from '../../src/core/limits.ts';
import { shortTime, timecode } from '../../src/core/time.ts';

const GB = 1024 ** 3;
const small = { size: 50e6, frames: 1800, width: 1920, height: 1080 };

it('accepts an ordinary clip', () => expect(checkFile(small, 20 * GB)).toEqual({ level: 'ok', reasons: [] }));
it('blocks a file that would not fit on the disk', () => {
  expect(checkFile({ ...small, size: 3 * GB }, 4 * GB).level).toBe('block');
});
it('warns once for each thing that will be slow', () => {
  const verdict = checkFile({ size: 2 * GB, frames: 30 * 60 * 11, width: 3840, height: 2160 }, 50 * GB);
  expect(verdict.level).toBe('warn');
  expect(verdict.reasons).toHaveLength(3);
});
it('writes sizes and times plainly', () => {
  expect([formatBytes(900), formatBytes(5e6), formatBytes(2.5 * GB)]).toEqual(['1 KB', '5 MB', '2.5 GB']);
  expect([timecode(1965), shortTime(1965)]).toEqual(['01:05:15', '1:06']);
});
