import { useEffect, useRef } from 'react';
import type { Clip } from '../core/types.ts';
import { useEditor } from '../state/store.ts';
import type { View } from './Timeline.tsx';

const HEIGHT = 72;
const FILM = 48;
/** Draw a little beyond the edges, so slow scrolling shows no blank strip. */
const OVERSCAN = 200;

/** Film strip and waveform for the part of a clip that is on screen. */
export function ClipPicture({ clip, scale, left, view }: { clip: Clip; scale: number; left: number; view: View }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const visuals = useEditor((s) => s.visuals[clip.assetId]);
  const total = (clip.out - clip.in) * scale;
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
        const frame = clip.in + (x + tile / 2) / scale;
        const index = Math.min(visuals.thumbs.length - 1, Math.round(frame / visuals.step));
        const image = visuals.thumbs[index] ?? sample;
        g.drawImage(image, x - from, 0, tile, FILM);
      }
    }
    if (visuals.peaks) {
      g.fillStyle = getComputedStyle(canvas).color;
      const middle = FILM + (HEIGHT - FILM) / 2;
      for (let x = 0; x < width; x += 2) {
        const start = Math.floor(clip.in + (from + x) / scale);
        const end = Math.max(start + 1, Math.floor(clip.in + (from + x + 2) / scale));
        let peak = 0;
        for (let i = start; i < end; i++) peak = Math.max(peak, visuals.peaks[i] ?? 0);
        const h = Math.max(1, (Math.sqrt(peak / 255) * (HEIGHT - FILM - 6)) | 0);
        g.fillRect(x, middle - h / 2, 1.2, h);
      }
    }
  }, [clip.in, clip.out, scale, from, to, width, visuals]);

  return <canvas ref={ref} aria-hidden="true" style={{ left: from, width, height: HEIGHT }} />;
}
