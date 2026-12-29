import { expect, test } from 'vitest';
import type { CueWord } from '../../src/core/types.ts';
import { applyFixes, findFix, inUse, learn, type WordFix } from '../../src/core/words.ts';

const spoken = (text: string): CueWord[] => text.split(' ').map((word, i) => ({ text: word, start: i, end: i + 0.8 }));
const write = (text: string, ...fixes: [string, string][]) =>
  applyFixes(spoken(text), fixes.map(([heard, right]) => ({ heard, write: right, count: 2 }))).map((word) => word.text).join(' ');

test('finds the word that was corrected', () => {
  expect(findFix('My name is gershom, hello', 'My name is Gursimran, hello')).toEqual({ heard: 'gershom', write: 'Gursimran' });
  expect(findFix('welcome to off cut today', 'welcome to Offcut today')).toEqual({ heard: 'off cut', write: 'Offcut' });
  expect(findFix('the nasa launch', 'the NASA launch')).toEqual({ heard: 'nasa', write: 'NASA' });
  expect(findFix('gershom', 'Gursimran')).toEqual({ heard: 'gershom', write: 'Gursimran' });
});

test('does not learn from rewrites, additions, punctuation or everyday words', () => {
  for (const [before, after] of [
    ['we went to the moon', 'something else was said here'], ['hello there', 'hello over there'], ['hello there', 'hello'],
    ['hello there', 'hello there!'], ['over their now', 'over there now'], ['same', 'same'], ['', 'new'],
  ] as const) expect(findFix(before, after)).toBeNull();
});

test('uses a correction from the second time, and forgets it if it changes', () => {
  let fixes: WordFix[] = learn([], { heard: 'gershom', write: 'Gursimran' });
  expect(inUse(fixes)).toEqual([]);
  fixes = learn(fixes, { heard: 'Gershom', write: 'Gursimran' });
  expect(inUse(fixes)).toHaveLength(1);
  fixes = learn(fixes, { heard: 'gershom', write: 'Gersham' });
  expect(inUse(fixes)).toEqual([]);
  expect(fixes).toHaveLength(1);
});

test('corrects new speech, keeping punctuation, capitals and time', () => {
  expect(write('Hi, gershom! How are you', ['gershom', 'Gursimran'])).toBe('Hi, Gursimran! How are you');
  expect(write('Colour is nice, colour', ['colour', 'color'])).toBe('Color is nice, color');
  expect(write('the new york times said', ['new york', 'NY'], ['new york times', 'NYT'])).toBe('the NYT said');
  expect(write('gershoms friend', ['gershom', 'Gursimran'])).toBe('gershoms friend');
  const words = applyFixes(spoken('open off cut now'), [{ heard: 'off cut', write: 'the Offcut editor', count: 2 }]);
  expect(words.map((word) => word.text)).toEqual(['open', 'the', 'Offcut', 'editor', 'now']);
  expect([words[1]!.start, words[3]!.end]).toEqual([1, 2.8]);
  for (let i = 1; i < words.length; i++) expect(words[i]!.start).toBeGreaterThanOrEqual(words[i - 1]!.start);
});
