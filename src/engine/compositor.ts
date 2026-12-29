import fontUrl from '@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2?url';
import type { VideoSample } from 'mediabunny';
import { cueAt, placeCues, spokenWord, type PlacedCue } from '../core/captions.ts';
import { fadeAt, resolveLook, type Colour } from '../core/effects.ts';
import { arrangePicture, wrapText, type Size } from '../core/layout.ts';
import { placeClips, type PlacedClip } from '../core/timeline.ts';
import { titlePresence, titlesAt } from '../core/titles.ts';
import type { CaptionStyle, Clip, Fit, Placement, Project, Title } from '../core/types.ts';

const FONT = 'Offcut Caption';
/** Captions are laid out as if the short side were this long, so any output size wraps the same. */
const REFERENCE = 1080;
const LINE_HEIGHT = 1.18;
const SIDE_MARGIN = 0.07;
const EDGE_MARGIN = 0.09;
const BOX_LINE_HEIGHT = 1.42;
const HIGHLIGHT = '#ffc266';
/** Short side of the blurred background before it is stretched over the frame. */
const BACKDROP_SIZE = 90;

const font = (weight: number, size: number) => `${weight} ${size}px "${FONT}", "Segoe UI", sans-serif`;

const cssFilter = ({ brightness, contrast, saturation }: Colour) =>
  `brightness(${1 + brightness / 200}) contrast(${1 + contrast / 200}) saturate(${1 + saturation / 100})`;

const outputSizeWithin = ({ width, height }: Size, short: number): Size => {
  const scale = short / Math.min(width, height);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
};

/** Dark or light lettering, whichever stands out on a #rrggbb colour. */
function readableOn(color: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)) as [number, number, number];
  return 0.299 * r + 0.587 * g + 0.114 * b > 140 ? '#0b2d1b' : '#fff';
}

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
 * Draws one finished frame: picture, colour, captions and titles. Preview and export both
 * go through here, which is what makes them match.
 */
export class Compositor {
  private laid: readonly [unknown, unknown] | null = null;
  private clips: PlacedClip[] = [];
  private cues: PlacedCue[] = [];
  private backdrop: OffscreenCanvasRenderingContext2D | null = null;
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
    this.lay(project);
    context.fillStyle = '#000';
    context.fillRect(0, 0, canvas.width, canvas.height);
    const clip = this.clips.find((placed) => frame < placed.end) ?? this.clips.at(-1);
    if (sample && clip) {
      this.drawPicture(sample, clip.clip, project.fit);
      const hidden = 1 - fadeAt(clip, frame);
      if (hidden > 0) {
        context.fillStyle = `rgb(0 0 0 / ${hidden})`;
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
    }
    const { captionStyle } = project;
    const cue = captionStyle.visible ? cueAt(this.cues, frame) : null;
    if (cue) this.drawCaption(cue.text, captionStyle, captionStyle.preset === 'highlight' ? spokenWord(cue, frame) : -1);
    for (const title of titlesAt(project.titles, frame)) this.drawTitle(title, titlePresence(title, frame));
  }

  private lay({ clips, cues }: Project) {
    if (this.laid?.[0] === clips && this.laid[1] === cues) return;
    this.laid = [clips, cues];
    this.clips = placeClips(clips);
    this.cues = placeCues(clips, cues);
  }

  private drawPicture(sample: VideoSample, { look, placement }: Clip, fit: Fit) {
    const { canvas, context } = this;
    const size = { width: sample.displayWidth, height: sample.displayHeight };
    const colour = resolveLook(look);
    if (fit === 'blur') this.drawBackdrop(sample, size, placement);
    const at = arrangePicture(size, canvas, fit, placement);
    context.save();
    context.imageSmoothingQuality = 'high';
    if (colour) context.filter = cssFilter(colour);
    context.translate(at.centreX, at.centreY);
    // Flips act on what the person sees, so they come after turning.
    context.scale(placement?.flipX ? -1 : 1, placement?.flipY ? -1 : 1);
    context.rotate(at.angle);
    sample.draw(context, -at.width / 2, -at.height / 2, at.width, at.height);
    context.restore();
    if (colour) this.tint(colour);
  }

  /** The same picture, filling the frame and out of focus. Blurring a tiny copy costs almost nothing. */
  private drawBackdrop(sample: VideoSample, size: Size, placement: Placement | undefined) {
    const { canvas, context } = this;
    const small = outputSizeWithin(canvas, BACKDROP_SIZE);
    this.backdrop ??= new OffscreenCanvas(1, 1).getContext('2d', { alpha: false })!;
    const soft = this.backdrop;
    if (soft.canvas.width !== small.width || soft.canvas.height !== small.height) Object.assign(soft.canvas, small);
    const at = arrangePicture(size, small, 'cover', { rotate: placement?.rotate, scale: 1.15 });
    soft.save();
    soft.filter = 'blur(5px) brightness(0.6)';
    soft.translate(at.centreX, at.centreY);
    soft.scale(placement?.flipX ? -1 : 1, placement?.flipY ? -1 : 1);
    soft.rotate(at.angle);
    sample.draw(soft, -at.width / 2, -at.height / 2, at.width, at.height);
    soft.restore();
    context.imageSmoothingQuality = 'high';
    context.drawImage(soft.canvas, 0, 0, canvas.width, canvas.height);
  }

  private tint({ warmth, vignette }: Colour) {
    const { canvas, context } = this;
    const { width, height } = canvas;
    if (warmth) {
      context.save();
      context.globalCompositeOperation = 'soft-light';
      context.globalAlpha = Math.abs(warmth) / 160;
      context.fillStyle = warmth > 0 ? '#ff9a2e' : '#2e8cff';
      context.fillRect(0, 0, width, height);
      context.restore();
    }
    if (vignette) {
      const edge = Math.hypot(width, height) / 2;
      const shade = context.createRadialGradient(width / 2, height / 2, edge * 0.45, width / 2, height / 2, edge);
      shade.addColorStop(0, 'rgb(0 0 0 / 0)');
      shade.addColorStop(1, `rgb(0 0 0 / ${vignette / 100})`);
      context.fillStyle = shade;
      context.fillRect(0, 0, width, height);
    }
  }

  /** Runs `paint` in units where the short side of the frame is always 1080 long. */
  private inReference(paint: (width: number, height: number) => void) {
    const { canvas, context } = this;
    const scale = Math.min(canvas.width, canvas.height) / REFERENCE;
    context.save();
    context.scale(scale, scale);
    context.textBaseline = 'middle';
    context.lineJoin = 'round';
    paint(canvas.width / scale, canvas.height / scale);
    context.restore();
  }

  private wrap(text: string, width: number) {
    return wrapText(text, width, (s) => this.context.measureText(s).width);
  }

  /** `spoken` is the position of the word to colour, or -1 for none. */
  private drawCaption(text: string, style: CaptionStyle, spoken: number) {
    const { context } = this;
    this.inReference((width, height) => {
      context.font = font(750, style.size);
      const lines = this.wrap(text, width * (1 - 2 * SIDE_MARGIN));
      const lineHeight = style.size * (style.preset === 'box' ? BOX_LINE_HEIGHT : LINE_HEIGHT);
      const block = lines.length * lineHeight;
      const top = {
        top: height * EDGE_MARGIN,
        middle: (height - block) / 2,
        bottom: height * (1 - EDGE_MARGIN) - block,
      }[style.position];
      let word = 0;
      lines.forEach((line, i) => {
        const y = top + (i + 0.5) * lineHeight;
        if (style.preset === 'box') {
          this.box(line, width / 2, y, style.size, 'rgb(8 20 13 / 0.78)');
          context.textAlign = 'center';
          context.fillStyle = '#fff';
          context.fillText(line, width / 2, y);
          return;
        }
        context.textAlign = 'center';
        context.lineWidth = style.size * 0.2;
        context.strokeStyle = 'rgb(0 0 0 / 0.85)';
        context.fillStyle = '#fff';
        context.strokeText(line, width / 2, y);
        context.fillText(line, width / 2, y);
        const words = line.split(' ');
        const here = spoken - word;
        word += words.length;
        if (spoken < 0 || here < 0 || here >= words.length) return;
        const before = context.measureText(words.slice(0, here).join(' ') + (here ? ' ' : '')).width;
        const left = (width - context.measureText(line).width) / 2 + before;
        context.textAlign = 'left';
        context.fillStyle = HIGHLIGHT;
        context.fillText(words[here]!, left, y);
      });
    });
  }

  private drawTitle(title: Title, presence: number) {
    const { context } = this;
    this.inReference((width, height) => {
      context.globalAlpha = presence;
      context.translate(width * title.x, height * title.y + (1 - presence) * title.size * 0.35);
      context.font = font(title.style === 'bold' ? 850 : 650, title.size);
      const lines = this.wrap(title.text, width * (1 - 2 * SIDE_MARGIN));
      const lineHeight = title.size * (title.style === 'box' ? BOX_LINE_HEIGHT : LINE_HEIGHT);
      const top = (-lines.length * lineHeight) / 2;
      const left = -Math.max(0, ...lines.map((line) => context.measureText(line).width)) / 2;
      const lower = title.style === 'lower';
      if (lower) {
        context.fillStyle = HIGHLIGHT;
        context.fillRect(left - title.size * 0.4, top, title.size * 0.12, -2 * top);
      }
      lines.forEach((line, i) => {
        const y = top + (i + 0.5) * lineHeight;
        if (title.style === 'box') this.box(line, 0, y, title.size, title.color);
        else {
          context.shadowColor = 'rgb(0 0 0 / 0.55)';
          context.shadowBlur = title.size * 0.25;
        }
        context.textAlign = lower ? 'left' : 'center';
        context.fillStyle = title.style === 'box' ? readableOn(title.color) : title.color;
        context.fillText(line, lower ? left : 0, y);
      });
    });
  }

  private box(line: string, centre: number, y: number, size: number, fill: string) {
    const { context } = this;
    const width = context.measureText(line).width + size * 0.7;
    const height = size * (BOX_LINE_HEIGHT - 0.08);
    context.fillStyle = fill;
    context.beginPath();
    context.roundRect(centre - width / 2, y - height / 2, width, height, size * 0.28);
    context.fill();
  }
}
