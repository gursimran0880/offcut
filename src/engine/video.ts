import type { VideoSample } from 'mediabunny';
import { segmentLength, type Segment } from '../core/segments.ts';
import { FPS } from '../core/types.ts';
import { needPicture, type MediaPool, type OpenMedia } from './media.ts';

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
  const { video, videoSink } = needPicture(media);
  return videoSink.getSample(await video.getFirstTimestamp());
}

export async function frameAt(pool: MediaPool, segment: Segment, frame: number): Promise<VideoSample | null> {
  const media = await pool.get(segment.assetId);
  const time = sourceTime(segment.in + (frame - segment.at) * (segment.speed ?? 1));
  return (await needPicture(media).videoSink.getSample(time)) ?? firstSample(media);
}

/** Decodes every timeline frame once, in order. Only a few pictures exist at any moment. */
export async function* renderVideo(pool: MediaPool, segments: readonly Segment[]): AsyncGenerator<TimelineFrame> {
  for (const segment of segments) {
    const media = await pool.get(segment.assetId);
    const { speed = 1 } = segment;
    const times = Array.from({ length: segmentLength(segment) }, (_, i) => sourceTime(segment.in + i * speed));
    let i = 0;
    for await (const sample of needPicture(media).videoSink.samplesAtTimestamps(times)) {
      yield { frame: segment.at + i++, sample: sample ?? (await firstSample(media)) };
    }
  }
}
