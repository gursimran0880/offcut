import type { CueWord } from './types.ts';

/** A word or short phrase the speech model gets wrong, and what to write instead. */
export interface WordFix {
  heard: string;
  write: string;
  /** Times it was corrected by hand. It is used from the second time, or at once if added on purpose. */
  count: number;
}

export const FIX_AFTER = 2;
const MOST = 200;
const LONGEST = 3;

const split = (text: string) => text.split(/\s+/).filter(Boolean);
const EDGES = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;
const bare = (word: string) => word.replace(EDGES, '');
const key = (words: readonly string[]) => words.map((word) => bare(word).toLowerCase()).join(' ');

/** Right as often as wrong, so one correction says nothing about the next time. */
const EVERYDAY = new Set(
  `a an and are as at be been but by did do does for from go had has have he her here him his i if in is it its it's just know like me my no not now of off on one
   or our out she so than that the their them then there these they they're this those to too two up us was we were what when where which who will with would you your you're`.split(/\s+/),
);

/** What was corrected between two versions of a caption, if it was one word or short phrase. */
export function findFix(before: string, after: string): Omit<WordFix, 'count'> | null {
  const [a, b] = [split(before), split(after)];
  let start = 0;
  while (start < a.length && start < b.length && bare(a[start]!) === bare(b[start]!)) start++;
  let end = 0;
  while (end < a.length - start && end < b.length - start && bare(a.at(-1 - end)!) === bare(b.at(-1 - end)!)) end++;
  const old = a.slice(start, a.length - end);
  const now = b.slice(start, b.length - end);
  if (!old.length || !now.length || old.length > LONGEST || now.length > LONGEST) return null;
  // With nothing left in common this is a rewrite, not a correction.
  if (old.length === a.length && a.length > 1) return null;
  const heard = key(old);
  const write = now.join(' ').replace(EDGES, '');
  if (!heard || !write || EVERYDAY.has(heard)) return null;
  return { heard, write };
}

/** Adds a correction, or counts it again. The newest are kept. */
export function learn(fixes: readonly WordFix[], fix: Omit<WordFix, 'count'>, by = 1): WordFix[] {
  const heard = key(split(fix.heard));
  const write = fix.write.trim().slice(0, 80);
  if (!heard || !write) return [...fixes];
  const known = fixes.find((other) => other.heard === heard);
  // A different spelling replaces the old one and starts counting again.
  const count = (known?.write === write ? known.count : 0) + by;
  return [{ heard, write, count }, ...fixes.filter((other) => other !== known)].slice(0, MOST);
}

export const inUse = (fixes: readonly WordFix[]) => fixes.filter((fix) => fix.count >= FIX_AFTER);

/** Writes the corrected words into newly recognised speech, keeping punctuation and timing. */
export function applyFixes(words: readonly CueWord[], fixes: readonly WordFix[]): CueWord[] {
  const known = new Map(inUse(fixes).map((fix) => [fix.heard, fix.write]));
  if (!known.size) return [...words];
  const out: CueWord[] = [];
  for (let i = 0; i < words.length; ) {
    // The longest phrase wins, so "new york times" is not taken for "new york".
    let size = Math.min(LONGEST, words.length - i);
    while (size && !known.has(key(words.slice(i, i + size).map((word) => word.text)))) size--;
    if (!size) {
      out.push(words[i++]!);
      continue;
    }
    const old = words.slice(i, i + size);
    const [first, last] = [old[0]!, old.at(-1)!];
    const before = /^[^\p{L}\p{N}]*/u.exec(first.text)![0];
    const after = /[^\p{L}\p{N}]*$/u.exec(last.text)![0];
    let write = known.get(key(old.map((word) => word.text)))!;
    if (/^\p{Lu}/u.test(bare(first.text)) && /^\p{Ll}[\p{Ll}']*(\s|$)/u.test(write)) write = write[0]!.toUpperCase() + write.slice(1);
    // The new words share the time of the old ones by length.
    const parts = split(before + write + after);
    const letters = parts.reduce((sum, part) => sum + part.length, 0);
    let at = first.start;
    for (const text of parts) {
      const end = at + ((last.end - first.start) * text.length) / letters;
      out.push({ text, start: at, end });
      at = end;
    }
    out.at(-1)!.end = last.end;
    i += size;
  }
  return out;
}
