import { toSegments } from './segments.ts';
import { FPS, type Clip, type Cue, type CueWord } from './types.ts';

/** A caption as it appears on the timeline, in timeline frames [from, to). */
export interface PlacedCue {
  key: string;
  cue: Cue;
  from: number;
  to: number;
  text: string;
  /** Timeline frame that source time zero maps to; turns a drag back into source time. */
  origin: number;
  speed: number;
}

/** Shorter leftovers of a trimmed caption would only flash on screen. */
const MIN_FRAMES = 4;

/** Finds where each source-timed caption shows on the timeline after all cuts and moves. */
export function placeCues(clips: readonly Clip[], cues: readonly Cue[]): PlacedCue[] {
  const placed: PlacedCue[] = [];
  for (const segment of toSegments(clips)) {
    const speed = segment.speed ?? 1;
    const origin = segment.at - segment.in / speed;
    const onTimeline = (source: number) => Math.round(source / speed + origin);
    for (const cue of cues) {
      if (cue.assetId !== segment.assetId) continue;
      const start = Math.round(cue.start * FPS);
      const end = Math.round(cue.end * FPS);
      const from = Math.max(start, segment.in);
      const to = Math.min(end, segment.out);
      if (to - from < Math.min(MIN_FRAMES, Math.max(1, end - start))) continue;
      const cut = from > start || to < end;
      const text = cut && cue.words ? wordsBetween(cue.words, from / FPS, to / FPS) : cue.text;
      if (!text) continue;
      placed.push({ key: `${cue.id}@${segment.at}`, cue, from: onTimeline(from), to: onTimeline(to), text, origin, speed });
    }
  }
  return placed.sort((a, b) => a.from - b.from);
}

const wordsBetween = (words: readonly CueWord[], start: number, end: number) =>
  words
    .filter((word) => (word.start + word.end) / 2 >= start && (word.start + word.end) / 2 < end)
    .map((word) => word.text)
    .join(' ');

export const cueAt = (placed: readonly PlacedCue[], frame: number) =>
  placed.findLast((cue) => frame >= cue.from && frame < cue.to) ?? null;

export const cueTextAt = (placed: readonly PlacedCue[], frame: number) => cueAt(placed, frame)?.text ?? null;

/**
 * Position of the word being spoken. Captions typed or changed by hand have no word
 * timings, so their time is shared out by word length instead.
 */
export function spokenWord(placed: PlacedCue, frame: number): number {
  const shown = placed.text.split(/\s+/).filter(Boolean);
  const timed = wordStarts(placed, shown);
  if (timed) {
    const seconds = ((frame - placed.origin) * placed.speed) / FPS;
    return Math.max(0, timed.findLastIndex((start) => start <= seconds));
  }
  const total = shown.reduce((sum, word) => sum + word.length + 1, 0);
  let left = ((frame - placed.from) / (placed.to - placed.from)) * total;
  const at = shown.findIndex((word) => (left -= word.length + 1) < 0);
  return at < 0 ? shown.length - 1 : at;
}

/** When each shown word starts, or null if the timings do not match the text. */
function wordStarts({ cue }: PlacedCue, shown: string[]): number[] | null {
  const all = cue.words?.flatMap(({ text, start }) => text.split(/\s+/).filter(Boolean).map((part) => ({ part, start }))) ?? [];
  // A trimmed caption shows only some of its words, so find where they begin.
  for (let skip = 0; skip + shown.length <= all.length; skip++) {
    if (shown.every((word, i) => all[skip + i]!.part === word)) return all.slice(skip, skip + shown.length).map(({ start }) => start);
  }
  return null;
}

const MAX_CHARS = 38;
const MAX_SECONDS = 3.5;
const PAUSE_SECONDS = 0.6;
const HOLD_SECONDS = 0.25;

const textOf = (words: readonly CueWord[]) => words.map((word) => word.text).join(' ');

/**
 * Halves a run of words until every part is short enough. Cutting near the middle,
 * and after a comma when one is close, avoids captions of a single stranded word.
 */
function divide(words: CueWord[]): CueWord[][] {
  const text = textOf(words);
  const seconds = words.at(-1)!.end - words[0]!.start;
  if (words.length < 2 || (text.length <= MAX_CHARS && seconds <= MAX_SECONDS)) return [words];
  let best = 1;
  let bestCost = Infinity;
  for (let i = 1; i < words.length; i++) {
    const before = textOf(words.slice(0, i));
    const cost = Math.abs(before.length - text.length / 2) - (/[,;:]$/.test(before) ? text.length / 5 : 0);
    if (cost < bestCost) [best, bestCost] = [i, cost];
  }
  return [...divide(words.slice(0, best)), ...divide(words.slice(best))];
}

/** Groups recognised words into captions short enough to read, breaking at sentences and pauses. */
export function wordsToCues(words: readonly CueWord[], assetId: string, newId: () => string): Cue[] {
  const phrases: CueWord[][] = [];
  for (const word of words) {
    const last = phrases.at(-1)?.at(-1);
    if (last && word.start - last.end < PAUSE_SECONDS && !/[.!?]$/.test(last.text)) phrases.at(-1)!.push(word);
    else phrases.push([word]);
  }
  const groups = phrases.flatMap(divide);
  return groups.map((group, i) => {
    const nextStart = groups[i + 1]?.[0]?.start ?? Infinity;
    const end = group.at(-1)!.end;
    return {
      id: newId(),
      assetId,
      start: group[0]!.start,
      end: Math.max(end, Math.min(end + HOLD_SECONDS, nextStart)),
      text: textOf(group),
      words: group,
    };
  });
}

export function setCueText(cues: Cue[], id: string, text: string): Cue[] {
  return cues.map((cue) => {
    if (cue.id !== id || cue.text === text) return cue;
    const { words: _, ...rest } = cue;
    return { ...rest, text };
  });
}

const MIN_CUE_SECONDS = MIN_FRAMES / FPS;

export function setCueTime(cues: Cue[], id: string, edge: 'start' | 'end', seconds: number): Cue[] {
  return cues.map((cue) => {
    if (cue.id !== id) return cue;
    return edge === 'start'
      ? { ...cue, start: Math.min(Math.max(0, seconds), cue.end - MIN_CUE_SECONDS) }
      : { ...cue, end: Math.max(seconds, cue.start + MIN_CUE_SECONDS) };
  });
}

/** The stretches of each asset the timeline uses, overlaps merged, in seconds. */
export function usedRanges(clips: readonly Clip[]): { assetId: string; start: number; end: number }[] {
  const ranges: { assetId: string; start: number; end: number }[] = [];
  const sorted = clips.toSorted((a, b) => a.assetId.localeCompare(b.assetId) || a.in - b.in);
  for (const clip of sorted) {
    const last = ranges.at(-1);
    const start = clip.in / FPS;
    const end = clip.out / FPS;
    if (last && last.assetId === clip.assetId && start <= last.end) last.end = Math.max(last.end, end);
    else ranges.push({ assetId: clip.assetId, start, end });
  }
  return ranges;
}
