import type { VideoSample } from 'mediabunny';
import type { Segment } from '../core/segments.ts';
import { FPS } from '../core/types.ts';
import type { MediaPool, OpenMedia } from './media.ts';

export interface TimelineFrame {
  /** Timeline frame number. */
  frame: number;
  /** The caller owns this and must close it. */
  sample: VideoSample | null;
}

/**
 * Source time is read at the middle of a frame. At the start, a timestamp the file
 * rounded up by a fraction of a millisecond would show the previous picture.
 */
export const sourceTime = (sourceFrame: number) => (sourceFrame + 0.5) / FPS;

async function firstSample(media: OpenMedia) {
  return media.videoSink.getSample(await media.video.getFirstTimestamp());
}

export async function frameAt(pool: MediaPool, segment: Segment, frame: number): Promise<VideoSample | null> {
  const media = await pool.get(segment.assetId);
  const time = sourceTime(segment.in + frame - segment.at);
  return (await media.videoSink.getSample(time)) ?? firstSample(media);
}

/** Decodes every timeline frame once, in order. Only a few pictures exist at any moment. */
export async function* renderVideo(pool: MediaPool, segments: readonly Segment[]): AsyncGenerator<TimelineFrame> {
  for (const segment of segments) {
    const media = await pool.get(segment.assetId);
    const length = segment.out - segment.in;
    const times = Array.from({ length }, (_, i) => sourceTime(segment.in + i));
    let i = 0;
    for await (const sample of media.videoSink.samplesAtTimestamps(times)) {
      yield { frame: segment.at + i++, sample: sample ?? (await firstSample(media)) };
    }
  }
}
