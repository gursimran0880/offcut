import { expect, it } from 'vitest';
import { commit, redo, seal, startHistory, undo } from '../../src/core/history.ts';

it('undoes and redoes in order', () => {
  let h = commit(commit(startHistory('a'), 'b'), 'c');
  h = undo(h);
  expect(h.present).toBe('b');
  h = undo(h);
  expect(h.present).toBe('a');
  expect(undo(h)).toBe(h);
  h = redo(redo(h));
  expect(h.present).toBe('c');
  expect(redo(h)).toBe(h);
});

it('drops the redo branch after a new edit', () => {
  const h = commit(undo(commit(startHistory('a'), 'b')), 'z');
  expect(h.future).toEqual([]);
  expect(undo(h).present).toBe('a');
});

it('merges one drag into one step, and separates two drags', () => {
  let h = commit(commit(startHistory(0), 1, 'trim'), 2, 'trim');
  expect(undo(h).present).toBe(0);
  h = commit(seal(h), 3, 'trim');
  expect(undo(h).present).toBe(2);
});

it('ignores edits that change nothing', () => {
  const h = startHistory({});
  expect(commit(h, h.present)).toBe(h);
});
