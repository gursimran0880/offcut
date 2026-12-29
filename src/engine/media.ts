import {
  ALL_FORMATS,
  AudioSampleSink,
  BlobSource,
  Input,
  VideoSampleSink,
  type InputAudioTrack,
  type InputVideoTrack,
} from 'mediabunny';
import { FPS, type MediaAsset } from '../core/types.ts';

export interface OpenMedia {
  input: Input;
  /** Null for music and other files with sound only. */
  picture: { video: InputVideoTrack; videoSink: VideoSampleSink } | null;
  audio: InputAudioTrack | null;
  audioSink: AudioSampleSink | null;
  sampleRate: number;
}

/** A problem with the person's file, worded so it can be shown to them as is. */
export class MediaError extends Error {
  override name = 'MediaError';
}

export function needPicture({ picture }: OpenMedia) {
  if (!picture) throw new MediaError('This file has no video in it.');
  return picture;
}

export async function openMedia(file: Blob): Promise<OpenMedia> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    if (!(await input.canRead())) {
      throw new MediaError('This file is not a format Offcut can read. Try an MP4, MOV or WebM video, or an MP3, M4A or WAV sound.');
    }
    const video = await input.getPrimaryVideoTrack();
    if (video && !(await video.canDecode())) {
      const codec = (await video.getCodec()) ?? 'unknown';
      throw new MediaError(
        `This browser cannot decode the video in this file (${codec.toUpperCase()}). Convert it to H.264 MP4 and try again.`,
      );
    }
    const track = await input.getPrimaryAudioTrack();
    const audio = track && (await track.canDecode()) ? track : null;
    if (!video && !audio) throw new MediaError('This file has no video or sound this browser can play.');
    return {
      input,
      picture: video && { video, videoSink: new VideoSampleSink(video) },
      audio,
      audioSink: audio && new AudioSampleSink(audio),
      sampleRate: audio ? await audio.getSampleRate() : 0,
    };
  } catch (error) {
    input.dispose();
    throw error;
  }
}

export async function describeMedia(file: Blob): Promise<Omit<MediaAsset, 'id' | 'name'>> {
  const media = await openMedia(file);
  try {
    const framesIn = (seconds: number) => Math.max(1, Math.floor(seconds * FPS + 0.01));
    if (!media.picture) {
      const frames = framesIn(await media.audio!.computeDuration());
      return { size: file.size, frames, width: 0, height: 0, hasAudio: true, kind: 'audio' };
    }
    const { video, videoSink } = media.picture;
    const first = await videoSink.getSample(await video.getFirstTimestamp());
    if (!first) throw new MediaError('No picture could be read from this file.');
    const { displayWidth: width, displayHeight: height } = first;
    first.close();
    return {
      size: file.size,
      frames: framesIn(await video.computeDuration()),
      width,
      height,
      hasAudio: media.audio !== null,
    };
  } finally {
    media.input.dispose();
  }
}

/** Opens each asset at most once and shares it between renderers. */
export class MediaPool {
  private open = new Map<string, Promise<OpenMedia>>();
  private files: Map<string, Blob>;

  constructor(files: Iterable<readonly [string, Blob]> = []) {
    this.files = new Map(files);
  }

  add(id: string, file: Blob) {
    this.files.set(id, file);
  }

  get(id: string): Promise<OpenMedia> {
    let media = this.open.get(id);
    if (!media) {
      const file = this.files.get(id);
      if (!file) return Promise.reject(new MediaError('A clip in this project is missing its video file.'));
      media = openMedia(file);
      this.open.set(id, media);
      media.catch(() => this.open.delete(id));
    }
    return media;
  }

  async dispose() {
    const all = [...this.open.values()];
    this.open.clear();
    for (const media of await Promise.allSettled(all)) {
      if (media.status === 'fulfilled') media.value.input.dispose();
    }
  }
}
