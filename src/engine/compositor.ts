import fontUrl from '@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2?url';
import type { VideoSample } from 'mediabunny';
import { cueTextAt, placeCues, type PlacedCue } from '../core/captions.ts';
import { placePicture, wrapText } from '../core/layout.ts';
import type { CaptionStyle, Project } from '../core/types.ts';

const FONT = 'Offcut Caption';
/** Captions are laid out as if the short side were this long, so any output size wraps the same. */
const REFERENCE = 1080;
const LINE_HEIGHT = 1.18;
const SIDE_MARGIN = 0.07;
const EDGE_MARGIN = 0.09;

let fontReady: Promise<void> | undefined;

function loadFont(): Promise<void> {
  fontReady ??= (async () => {
    const fonts = (globalThis as unknown as { fonts: FontFaceSet }).fonts;
    const face = new FontFace(FONT, `url(${fontUrl})`, { weight: '100 900' });
    fonts.add(await face.load());
  })();
  return fontReady;
}

/**
 * Draws one finished frame: picture, letterbox and caption. Preview and export both
 * go through here, which is what makes them match.
 */
export class Compositor {
  private cacheKey: readonly [unknown, unknown] | null = null;
  private placed: PlacedCue[] = [];
  private canvas: OffscreenCanvas;
  private context: OffscreenCanvasRenderingContext2D;

  private constructor(canvas: OffscreenCanvas, context: OffscreenCanvasRenderingContext2D) {
    this.canvas = canvas;
    this.context = context;
  }

  static async create(canvas: OffscreenCanvas): Promise<Compositor> {
    await loadFont();
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('This browser could not create a drawing surface.');
    return new Compositor(canvas, context);
  }

  draw(project: Project, sample: VideoSample | null, frame: number) {
    const { canvas, context } = this;
    context.fillStyle = '#000';
    context.fillRect(0, 0, canvas.width, canvas.height);
    if (sample) {
      const size = { width: sample.displayWidth, height: sample.displayHeight };
      const at = placePicture(size, canvas, project.fit);
      context.imageSmoothingQuality = 'high';
      sample.draw(context, at.x, at.y, at.width, at.height);
    }
    if (!project.captionStyle.visible) return;
    if (this.cacheKey?.[0] !== project.clips || this.cacheKey[1] !== project.cues) {
      this.cacheKey = [project.clips, project.cues];
      this.placed = placeCues(project.clips, project.cues);
    }
    const text = cueTextAt(this.placed, frame);
    if (text) this.drawCaption(text, project.captionStyle);
  }

  private drawCaption(text: string, style: CaptionStyle) {
    const { canvas, context } = this;
    const scale = Math.min(canvas.width, canvas.height) / REFERENCE;
    const width = canvas.width / scale;
    const height = canvas.height / scale;
    context.save();
    context.scale(scale, scale);
    context.font = `750 ${style.size}px "${FONT}", "Segoe UI", sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineJoin = 'round';
    const lines = wrapText(text, width * (1 - 2 * SIDE_MARGIN), (s) => context.measureText(s).width);
    const lineHeight = style.size * LINE_HEIGHT;
    const block = lines.length * lineHeight;
    const top = {
      top: height * EDGE_MARGIN,
      middle: (height - block) / 2,
      bottom: height * (1 - EDGE_MARGIN) - block,
    }[style.position];
    context.lineWidth = style.size * 0.2;
    context.strokeStyle = 'rgb(0 0 0 / 0.85)';
    context.fillStyle = '#fff';
    lines.forEach((line, i) => {
      const y = top + (i + 0.5) * lineHeight;
      context.strokeText(line, width / 2, y);
      context.fillText(line, width / 2, y);
    });
    context.restore();
  }
}
