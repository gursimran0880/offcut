import { useEffect, useRef } from 'react';
import { clipLength, sourceFrameAt } from '../core/timeline.ts';
import type { Clip } from '../core/types.ts';
import { useEditor } from '../state/store.ts';
import type { View } from './Timeline.tsx';

const HEIGHT = 72;
const FILM = 48;
/** Draw a little beyond the edges, so slow scrolling shows no blank strip. */
const OVERSCAN = 200;

/** Loudness bars. `frameAt` says which source frame is heard at a pixel. */
export function drawWave(g: CanvasRenderingContext2D, peaks: Uint8Array, width: number, middle: number, height: number, frameAt: (x: number) => number) {
  g.fillStyle = getComputedStyle(g.canvas).color;
  for (let x = 0; x < width; x += 2) {
    const start = Math.floor(frameAt(x));
    const end = Math.max(start + 1, Math.floor(frameAt(x + 2)));
    let peak = 0;
    for (let i = start; i < end; i++) peak = Math.max(peak, peaks[i] ?? 0);
    const h = Math.max(1, (Math.sqrt(peak / 255) * height) | 0);
    g.fillRect(x, middle - h / 2, 1.2, h);
  }
}

/** Film strip and waveform for the part of a clip that is on screen. */
export function ClipPicture({ clip, scale, left, view }: { clip: Clip; scale: number; left: number; view: View }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const visuals = useEditor((s) => s.visuals[clip.assetId]);
  const total = clipLength(clip) * scale;
  const from = Math.max(0, Math.min(total, view.left - OVERSCAN - left));
  const to = Math.max(from, Math.min(total, view.left + view.width + OVERSCAN - left));
  const width = Math.ceil(to - from);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || width <= 0) return;
    const ratio = devicePixelRatio;
    canvas.width = width * ratio;
    canvas.height = HEIGHT * ratio;
    const g = canvas.getContext('2d')!;
    g.scale(ratio, ratio);
    if (!visuals) return;

    const sample = visuals.thumbs.find(Boolean);
    if (sample) {
      const tile = (FILM * sample.width) / sample.height;
      for (let x = Math.floor(from / tile) * tile; x < to; x += tile) {
        const frame = sourceFrameAt(clip, (x + tile / 2) / scale);
        const index = Math.min(visuals.thumbs.length - 1, Math.round(frame / visuals.step));
        const image = visuals.thumbs[index] ?? sample;
        g.drawImage(image, x - from, 0, tile, FILM);
      }
    }
    if (visuals.peaks) {
      const loudness = Math.min(1, Math.sqrt(clip.volume ?? 1));
      drawWave(g, visuals.peaks, width, FILM + (HEIGHT - FILM) / 2, (HEIGHT - FILM - 6) * loudness, (x) => sourceFrameAt(clip, (from + x) / scale));
    }
  }, [clip.in, clip.out, clip.speed, clip.volume, scale, from, to, width, visuals]);

  return <canvas ref={ref} aria-hidden="true" style={{ left: from, width, height: HEIGHT }} />;
}
