import type { Aspect, Fit } from './types.ts';

export type Resolution = 720 | 1080;

const RATIOS: Record<Aspect, [number, number]> = {
  landscape: [16, 9],
  square: [1, 1],
  vertical: [9, 16],
};

export interface Size {
  width: number;
  height: number;
}

/** Pixel size whose short side is `resolution`. Always even, as H.264 requires. */
export function outputSize(aspect: Aspect, resolution: number): Size {
  const [w, h] = RATIOS[aspect];
  const unit = resolution / Math.min(w, h);
  const even = (n: number) => 2 * Math.round(n / 2);
  return { width: even(w * unit), height: even(h * unit) };
}

/** Where to draw a picture so it fits inside (contain) or fills (cover) the frame. */
export function placePicture(source: Size, frame: Size, fit: Fit) {
  const scales = [frame.width / source.width, frame.height / source.height] as const;
  const scale = fit === 'contain' ? Math.min(...scales) : Math.max(...scales);
  const width = source.width * scale;
  const height = source.height * scale;
  return { x: (frame.width - width) / 2, y: (frame.height - height) / 2, width, height };
}

/** Greedy line breaking. A word wider than the line gets a line of its own. */
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const longer = line ? `${line} ${word}` : word;
      if (line && measure(longer) > maxWidth) {
        lines.push(line);
        line = word;
      } else line = longer;
    }
    if (line) lines.push(line);
  }
  return lines;
}
