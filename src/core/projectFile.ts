import type { Aspect, CaptionPreset, CaptionPosition, Clip, Cue, CueWord, Fit, Look, LookPreset, MediaAsset, Music, Placement, Project, Title, TitleStyle } from './types.ts';

/**
 * A project file can come from anyone, so nothing in it is trusted. Every field is read
 * by name and checked, and what does not fit is dropped. Damaged data can then never
 * reach the editor, where it would be saved and would stop the app from opening again.
 */

type Bag = Record<string, unknown>;
const MANY = 5000;

const bag = (value: unknown): Bag => (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Bag) : {});
const list = (value: unknown): Bag[] => (Array.isArray(value) ? value.slice(0, MANY).map(bag) : []);
const text = (value: unknown, max: number): string => (typeof value === 'string' ? value.slice(0, max) : '');
const oneOf = <T extends string | number>(value: unknown, all: readonly T[]): T | undefined => all.find((item) => item === value);
const number = (value: unknown, min: number, max: number): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : undefined;
const whole = (value: unknown, min: number, max: number): number | undefined => {
  const n = number(value, min, max);
  return n === undefined ? undefined : Math.round(n);
};
/** Leaves missing fields out, because elsewhere a missing field means "untouched". */
const tidy = <T extends object>(value: T): T => Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;
const unlessEmpty = <T extends object>(value: T): T | undefined => (Object.keys(value).length ? value : undefined);

const HOURS = 24 * 3600;
const FRAMES = HOURS * 30;

function look(value: unknown): Look | undefined {
  const { preset, brightness, contrast, saturation, warmth } = bag(value);
  const amount = (n: unknown) => number(n, -100, 100);
  return unlessEmpty(
    tidy({
      preset: oneOf<LookPreset>(preset, ['glow', 'forest', 'film', 'mono', 'cool', 'vivid']),
      brightness: amount(brightness), contrast: amount(contrast), saturation: amount(saturation), warmth: amount(warmth),
    }),
  );
}

function placement(value: unknown): Placement | undefined {
  const { rotate, flipX, flipY, scale, x, y } = bag(value);
  return unlessEmpty(
    tidy({
      rotate: oneOf(rotate, [90, 180, 270] as const),
      flipX: flipX === true || undefined, flipY: flipY === true || undefined,
      scale: number(scale, 0.25, 4), x: number(x, -1, 1), y: number(y, -1, 1),
    }),
  );
}

/**
 * Reads the edit in a project file. `assets` describes the videos that really are in the
 * file, measured here rather than believed. `newId` gives everything a fresh name, so an
 * opened file can never overwrite a project or a video that is already on this device.
 */
export function readProject(value: unknown, assets: ReadonlyMap<string, MediaAsset>, newId: () => string): Project | null {
  const from = bag(value);
  if (from.version !== 1) return null;

  const clips = list(from.clips).flatMap((clip): Clip[] => {
    const asset = assets.get(text(clip.assetId, 200));
    if (!asset || asset.kind === 'audio') return [];
    const start = whole(clip.in, 0, asset.frames);
    const end = whole(clip.out, 0, asset.frames);
    if (start === undefined || end === undefined || end <= start) return [];
    return [
      tidy({
        id: newId(), assetId: asset.id, in: start, out: end,
        speed: number(clip.speed, 0.25, 4), volume: number(clip.volume, 0, 2),
        fadeIn: whole(clip.fadeIn, 0, 150), fadeOut: whole(clip.fadeOut, 0, 150),
        look: look(clip.look), placement: placement(clip.placement),
      }),
    ];
  });

  const cues = list(from.cues).flatMap((cue): Cue[] => {
    const asset = assets.get(text(cue.assetId, 200));
    const start = number(cue.start, 0, HOURS);
    const end = number(cue.end, 0, HOURS);
    if (!asset || start === undefined || end === undefined || end <= start) return [];
    const words = list(cue.words).map((word): CueWord => ({ text: text(word.text, 200), start: number(word.start, 0, HOURS) ?? start, end: number(word.end, 0, HOURS) ?? end }));
    return [tidy({ id: newId(), assetId: asset.id, start, end, text: text(cue.text, 1000), words: words.length ? words : undefined })];
  });

  const titles = list(from.titles).flatMap((title): Title[] => {
    const start = whole(title.from, 0, FRAMES);
    const end = whole(title.to, 0, FRAMES);
    if (start === undefined || end === undefined || end <= start) return [];
    const color = text(title.color, 7);
    return [
      {
        id: newId(), text: text(title.text, 1000), from: start, to: end,
        style: oneOf<TitleStyle>(title.style, ['plain', 'bold', 'box', 'lower']) ?? 'plain',
        size: number(title.size, 30, 300) ?? 110, color: /^#[0-9a-f]{6}$/i.test(color) ? color : '#ffffff',
        x: number(title.x, 0, 1) ?? 0.5, y: number(title.y, 0, 1) ?? 0.5,
      },
    ];
  });

  const track = bag(from.music);
  const song = assets.get(text(track.assetId, 200));
  const music: Music | undefined = song?.hasAudio
    ? {
        assetId: song.id, at: whole(track.at, 0, FRAMES) ?? 0, in: whole(track.in, 0, song.frames - 1) ?? 0,
        volume: number(track.volume, 0, 2) ?? 0.6, duck: track.duck !== false, loop: track.loop !== false,
        fadeIn: whole(track.fadeIn, 0, 300) ?? 0, fadeOut: whole(track.fadeOut, 0, 300) ?? 0,
      }
    : undefined;

  const style = bag(from.captionStyle);
  return tidy({
    version: 1 as const,
    id: newId(),
    name: text(from.name, 80) || 'Untitled',
    assets: Object.fromEntries([...assets.values()].map((asset) => [asset.id, asset])),
    clips, cues,
    aspect: oneOf<Aspect>(from.aspect, ['landscape', 'square', 'vertical']) ?? 'landscape',
    fit: oneOf<Fit>(from.fit, ['contain', 'cover', 'blur']) ?? 'contain',
    captionStyle: tidy({
      visible: style.visible !== false,
      position: oneOf<CaptionPosition>(style.position, ['top', 'middle', 'bottom']) ?? 'bottom',
      size: number(style.size, 36, 110) ?? 64,
      preset: oneOf<CaptionPreset>(style.preset, ['outline', 'box', 'highlight']),
    }),
    titles: titles.length ? titles : undefined,
    music,
  });
}
