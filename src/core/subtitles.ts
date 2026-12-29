import type { PlacedCue } from './captions.ts';
import { FPS } from './types.ts';

function stamp(frame: number, separator: ',' | '.') {
  const ms = Math.round((frame / FPS) * 1000);
  const part = (value: number, size = 2) => String(Math.floor(value)).padStart(size, '0');
  return `${part(ms / 3_600_000)}:${part((ms / 60_000) % 60)}:${part((ms / 1000) % 60)}${separator}${part(ms % 1000, 3)}`;
}

/** Captions as a subtitle file, timed to the finished video. */
export function toSubtitles(cues: readonly PlacedCue[], format: 'srt' | 'vtt'): string {
  const separator = format === 'srt' ? ',' : '.';
  const blocks = cues.map(({ from, to, text }, i) => {
    // An empty line would end the caption early.
    const safe = text.replace(/\n\s*\n/g, '\n').trim();
    return `${format === 'srt' ? `${i + 1}\n` : ''}${stamp(from, separator)} --> ${stamp(to, separator)}\n${safe}\n`;
  });
  return `${format === 'vtt' ? 'WEBVTT\n\n' : ''}${blocks.join('\n')}`;
}
