import type { Segment } from './segments.ts';
import type { Music } from './types.ts';

/** The last timeline frame with music, given the track's length and the video's. */
export const musicEnd = (music: Music, frames: number, length: number) =>
  music.loop ? length : Math.min(length, music.at + frames - music.in);

/** The stretches of the track to play between two timeline frames. */
export function musicSegments(music: Music, frames: number, from: number, length: number): Segment[] {
  const segments: Segment[] = [];
  const end = musicEnd(music, frames, length);
  for (let at = music.at, start = music.in; at < end && frames > start; ) {
    const until = Math.min(end, at + frames - start);
    const skip = Math.max(0, from - at);
    if (until > at + skip) {
      segments.push({ assetId: music.assetId, in: start + skip, out: start + until - at, at: at + skip });
    }
    at = until;
    start = 0;
  }
  return segments;
}

/** Loudness of the music at a timeline position, before it makes way for speech. */
export function musicGainAt(music: Music, frames: number, length: number, frame: number): number {
  const end = musicEnd(music, frames, length);
  const rising = music.fadeIn > 0 ? (frame - music.at) / music.fadeIn : 1;
  const falling = music.fadeOut > 0 ? (end - frame) / music.fadeOut : 1;
  return music.volume * Math.max(0, Math.min(1, rising, falling));
}
