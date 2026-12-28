/** A stretch of a recording to listen to, in seconds. */
export interface Piece {
  from: number;
  to: number;
}

const FRAME_SECONDS = 0.03;
/** Anything quieter than this is silence, however quiet the rest is. */
const FLOOR = 0.001;
/** Speech stands this far above the background... */
const ABOVE_NOISE = 2.5;
/** ...but a sound within 20 dB of the loud parts is always kept, so quiet words are not lost. */
const BELOW_LOUD = 0.1;
/** Kept on both sides of speech, so soft first and last sounds survive. */
const MARGIN_SECONDS = 0.35;
/** Shorter pauses do no harm, and each extra piece takes time to recognise. */
const PAUSE_SECONDS = 2;
/** Clicks and beeps shorter than this are not words. */
const MIN_SPEECH_SECONDS = 0.15;

/**
 * Finds the parts worth listening to, split at long pauses. The speech model drops, repeats
 * or misplaces sentences around silences of several seconds, so it hears each part alone.
 * With steady noise or music nothing is split, and the model hears it all.
 */
export function findSpeech(samples: Float32Array, rate: number): Piece[] {
  const size = Math.round(rate * FRAME_SECONDS);
  const levels: number[] = [];
  for (let start = 0; start < samples.length; start += size) {
    const end = Math.min(start + size, samples.length);
    let sum = 0;
    for (let i = start; i < end; i++) sum += samples[i]! ** 2;
    levels.push(Math.sqrt(sum / (end - start)));
  }
  const sorted = levels.toSorted((a, b) => a - b);
  const level = (share: number) => sorted[Math.floor((sorted.length - 1) * share)] ?? 0;
  const threshold = Math.max(FLOOR, Math.min(level(0.05) * ABOVE_NOISE, level(0.95) * BELOW_LOUD));

  const margin = Math.round(MARGIN_SECONDS / FRAME_SECONDS);
  const pause = PAUSE_SECONDS / FRAME_SECONDS;
  const runs: { first: number; last: number; loud: number }[] = [];
  levels.forEach((value, i) => {
    if (value < threshold) return;
    const run = runs.at(-1);
    if (run && i - run.last <= pause) {
      run.last = i;
      run.loud++;
    } else runs.push({ first: i, last: i, loud: 1 });
  });

  const pieces: Piece[] = [];
  for (const { first, last, loud } of runs) {
    if (loud * FRAME_SECONDS < MIN_SPEECH_SECONDS) continue;
    const from = (Math.max(0, first - margin) * size) / rate;
    const to = Math.min(samples.length, (last + 1 + margin) * size) / rate;
    pieces.push({ from, to });
  }
  return pieces;
}
