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
}

/** A piece of an asset on the timeline: source frames [in, out). */
export interface Clip {
  id: string;
  assetId: string;
  in: number;
  out: number;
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
export type Fit = 'contain' | 'cover';
export type CaptionPosition = 'top' | 'middle' | 'bottom';

export interface CaptionStyle {
  visible: boolean;
  position: CaptionPosition;
  size: number;
}

export interface Project {
  version: 1;
  /** The untouched sample. Any edit clears this, and adding a video replaces it. */
  sample?: boolean;
  name: string;
  assets: Record<string, MediaAsset>;
  clips: Clip[];
  cues: Cue[];
  aspect: Aspect;
  fit: Fit;
  captionStyle: CaptionStyle;
}
