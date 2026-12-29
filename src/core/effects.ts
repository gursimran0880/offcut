import { clipLength, type PlacedClip } from './timeline.ts';
import type { Look, LookPreset } from './types.ts';

/** Speeds the interface offers. */
export const MIN_SPEED = 0.25;
export const MAX_SPEED = 4;

export interface Colour {
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  /** Darkens the corners, 0 to 100. */
  vignette: number;
}

const NEUTRAL: Colour = { brightness: 0, contrast: 0, saturation: 0, warmth: 0, vignette: 0 };

export const LOOKS: Record<LookPreset, { name: string } & Partial<Colour>> = {
  glow: { name: 'Glow', brightness: 6, contrast: 8, saturation: 12, warmth: 55, vignette: 20 },
  forest: { name: 'Forest', brightness: -4, contrast: 14, saturation: -14, warmth: -18, vignette: 35 },
  film: { name: 'Film', brightness: 4, contrast: -14, saturation: -22, warmth: 22, vignette: 40 },
  mono: { name: 'Mono', contrast: 16, saturation: -100, vignette: 25 },
  cool: { name: 'Cool', contrast: 8, saturation: -8, warmth: -50 },
  vivid: { name: 'Vivid', brightness: 2, contrast: 18, saturation: 40 },
};

/** The preset with the person's own changes added on top, or null when nothing changes. */
export function resolveLook(look: Look | undefined): Colour | null {
  if (!look) return null;
  const preset = { ...NEUTRAL, ...(look.preset && LOOKS[look.preset]) };
  const add = (key: 'brightness' | 'contrast' | 'saturation' | 'warmth') =>
    Math.max(-100, Math.min(100, preset[key] + (look[key] ?? 0)));
  const colour: Colour = {
    brightness: add('brightness'), contrast: add('contrast'), saturation: add('saturation'), warmth: add('warmth'),
    vignette: preset.vignette,
  };
  return Object.values(colour).some((value) => value !== 0) ? colour : null;
}

/** As a CSS filter, which canvases understand too. */
export const cssFilter = ({ brightness, contrast, saturation }: Colour) =>
  `brightness(${1 + brightness / 200}) contrast(${1 + contrast / 200}) saturate(${1 + saturation / 100})`;

/** Warmth is one of these laid over the picture as soft light. */
export const WARM = '#ff9a2e';
export const COOL = '#2e8cff';
export const warmthStrength = (warmth: number) => Math.abs(warmth) / 160;

/** How much of a clip shows at a timeline position: 0 while faded out, 1 in the middle. */
export function fadeAt({ clip, start, end }: PlacedClip, frame: number): number {
  const length = clipLength(clip);
  const fadeIn = Math.min(clip.fadeIn ?? 0, length);
  const fadeOut = Math.min(clip.fadeOut ?? 0, length);
  const rising = fadeIn > 0 ? (frame - start) / fadeIn : 1;
  const falling = fadeOut > 0 ? (end - frame) / fadeOut : 1;
  return Math.max(0, Math.min(1, rising, falling));
}

/** Loudness of a clip's sound at a timeline position. */
export const gainAt = (placed: PlacedClip, frame: number) => (placed.clip.volume ?? 1) * fadeAt(placed, frame);

const CHANGES_SOUND = ['volume', 'fadeIn', 'fadeOut'] as const;
export const changesSound = ({ clip }: PlacedClip) => CHANGES_SOUND.some((key) => clip[key] !== undefined);
