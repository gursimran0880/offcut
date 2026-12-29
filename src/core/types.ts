/**
 * The project is edited on a fixed 30 fps grid. Every position is a whole number
 * of frames, so edits never accumulate floating point error, and one frame is
 * exactly 1600 audio samples at 48 kHz.
 */
export const FPS = 30;
export const SAMPLE_RATE = 48_000;
export const SAMPLES_PER_FRAME = SAMPLE_RATE / FPS;

export interface MediaAsset {
  id: string;
  name: string;
  size: number;
  /** Usable length in whole project frames. */
  frames: number;
  width: number;
  height: number;
  hasAudio: boolean;
  /** Music and other sound files have no picture. Missing means video. */
  kind?: 'audio';
}

export type LookPreset = 'glow' | 'forest' | 'film' | 'mono' | 'cool' | 'vivid';

/** Colour changes, each from -100 to 100. Missing means untouched. */
export interface Look {
  preset?: LookPreset;
  brightness?: number;
  contrast?: number;
  saturation?: number;
  warmth?: number;
}

/** How the picture is turned and placed. Offsets are shares of the frame, so they suit every shape. */
export interface Placement {
  rotate?: 90 | 180 | 270;
  flipX?: boolean;
  flipY?: boolean;
  scale?: number;
  x?: number;
  y?: number;
}

/** A piece of an asset on the timeline: source frames [in, out). */
export interface Clip {
  id: string;
  assetId: string;
  in: number;
  out: number;
  /** 2 plays twice as fast. Missing means 1. */
  speed?: number;
  /** 0 is muted, 2 is twice as loud. Missing means 1. */
  volume?: number;
  /** Timeline frames spent fading picture and sound from and to nothing. */
  fadeIn?: number;
  fadeOut?: number;
  look?: Look;
  placement?: Placement;
}

export interface CueWord {
  text: string;
  start: number;
  end: number;
}

/**
 * A caption, timed in seconds of its source asset rather than of the timeline.
 * Trimming, splitting or reordering clips therefore moves captions with the speech.
 */
export interface Cue {
  id: string;
  assetId: string;
  start: number;
  end: number;
  text: string;
  /** Word timings; dropped once a person rewrites the text. */
  words?: CueWord[];
}

export type Aspect = 'landscape' | 'square' | 'vertical';
/** 'blur' shows the whole picture over a blurred copy of itself. */
export type Fit = 'contain' | 'cover' | 'blur';
export type CaptionPosition = 'top' | 'middle' | 'bottom';

/** 'highlight' colours each word as it is spoken. */
export type CaptionPreset = 'outline' | 'box' | 'highlight';

export interface CaptionStyle {
  /** Missing means 'outline'. */
  preset?: CaptionPreset;
  visible: boolean;
  position: CaptionPosition;
  size: number;
}

export type TitleStyle = 'plain' | 'bold' | 'box' | 'lower';

/** Text placed on the timeline itself, in timeline frames [from, to). */
export interface Title {
  id: string;
  text: string;
  from: number;
  to: number;
  style: TitleStyle;
  /** Letter height when the short side of the video is 1080. */
  size: number;
  color: string;
  /** Centre of the text, as shares of the frame. */
  x: number;
  y: number;
}

export interface Music {
  assetId: string;
  /** Timeline frame where the music starts. */
  at: number;
  /** Source frame it starts from. */
  in: number;
  volume: number;
  /** Turns the music down while someone speaks. */
  duck: boolean;
  /** Starts again from the beginning when it runs out. */
  loop: boolean;
  fadeIn: number;
  fadeOut: number;
}

export interface Project {
  version: 1;
  /** Missing only in projects saved before several could be kept. */
  id?: string;
  /** The untouched sample. Any edit clears this, and adding a video replaces it. */
  sample?: boolean;
  name: string;
  assets: Record<string, MediaAsset>;
  clips: Clip[];
  cues: Cue[];
  aspect: Aspect;
  fit: Fit;
  captionStyle: CaptionStyle;
  titles?: Title[];
  music?: Music;
}
