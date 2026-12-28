import { ffmpeg } from './media.ts';

const W = 16;
const H = 16;
const RATE = 48_000;

export interface Pulses {
  frames: number;
  /** Frame numbers where a flash begins. */
  flashes: number[];
  /** Seconds where a beep begins. */
  beeps: number[];
  audioSeconds: number;
}

/** Decodes a finished MP4 with FFmpeg and finds every flash and beep. */
export async function measurePulses(path: string): Promise<Pulses> {
  const [video, audio] = await Promise.all([
    ffmpeg(['-v', 'error', '-i', path, '-an', '-vf', `scale=${W}:${H}:flags=area,format=gray`, '-f', 'rawvideo', '-']),
    ffmpeg(['-v', 'error', '-i', path, '-vn', '-af', 'aresample=async=1:first_pts=0', '-ac', '1', '-ar', `${RATE}`, '-f', 'f32le', '-']),
  ]);
  const pixels = video.stdout;
  const frames = pixels.length / (W * H);
  const flashes: number[] = [];
  let bright = false;
  for (let f = 0; f < frames; f++) {
    // The middle of the picture: letterbox bars never reach it.
    const now = pixels[(f * H + H / 2) * W + W / 2]! > 215 && pixels[(f * H + H / 2 - 1) * W + W / 2 - 1]! > 215;
    if (now && !bright) flashes.push(f);
    bright = now;
  }
  const bytes = audio.stdout;
  const sound = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const beeps: number[] = [];
  let quietSince = -RATE;
  for (let i = 0; i < sound.length; i++) {
    if (Math.abs(sound[i]!) < 0.15) continue;
    if (i - quietSince > RATE / 10) beeps.push(i / RATE);
    quietSince = i;
  }
  return { frames, flashes, beeps, audioSeconds: sound.length / RATE };
}

/** Beep time minus flash time in milliseconds, per pulse. Positive means sound is late. */
export const offsets = ({ flashes, beeps }: Pulses, fps = 30) => flashes.map((f, i) => (beeps[i]! - f / fps) * 1000);
