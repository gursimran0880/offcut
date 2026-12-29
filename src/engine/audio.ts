import type { AudioSample } from 'mediabunny';
import { segmentLength, type Segment } from '../core/segments.ts';
import { FPS } from '../core/types.ts';
import type { MediaPool, OpenMedia } from './media.ts';
import { resampleInto, resampleReach } from './resample.ts';
import { Stretcher } from './stretch.ts';

export interface AudioBlock {
  /** Position on the timeline, in output samples from frame zero. */
  start: number;
  channels: Float32Array[];
}

/** Timestamps closer than this to the expected position are container rounding, not gaps. */
const JITTER_SECONDS = 0.02;
const FADE_SECONDS = 0.003;

/** A sliding window of decoded audio, addressed by absolute source sample position. */
class SourceWindow {
  start: number;
  length = 0;
  data: Float32Array[];

  constructor(start: number, channels: number) {
    this.start = start;
    this.data = Array.from({ length: channels }, () => new Float32Array(1 << 16));
  }

  get end() {
    return this.start + this.length;
  }

  push(sample: AudioSample, rate: number) {
    let position = Math.round(sample.timestamp * rate);
    if (this.length > 0 && Math.abs(position - this.end) < JITTER_SECONDS * rate) position = this.end;
    const skip = Math.max(0, this.end - position);
    const count = sample.numberOfFrames - skip;
    if (count <= 0) return;
    const at = position + skip - this.start;
    this.reserve(at + count);
    this.data.forEach((plane, channel) => {
      sample.copyTo(plane.subarray(at, at + count), {
        planeIndex: Math.min(channel, sample.numberOfChannels - 1),
        format: 'f32-planar',
        frameOffset: skip,
        frameCount: count,
      });
    });
    this.length = at + count;
  }

  dropBefore(position: number) {
    const drop = Math.min(this.length, Math.floor(position) - this.start);
    if (drop < 1 << 14) return;
    for (const plane of this.data) {
      plane.copyWithin(0, drop, this.length);
      plane.fill(0, this.length - drop, this.length);
    }
    this.start += drop;
    this.length -= drop;
  }

  view(channel: number) {
    return this.data[channel]!.subarray(0, this.length);
  }

  private reserve(size: number) {
    if (size <= this.data[0]!.length) return;
    this.data = this.data.map((plane) => {
      const grown = new Float32Array(Math.max(size, plane.length * 2));
      grown.set(plane.subarray(0, this.length));
      return grown;
    });
  }
}

export async function* renderSegment(
  media: OpenMedia,
  segment: Segment,
  rate: number,
  channels: number,
  blockSize: number,
): AsyncGenerator<AudioBlock> {
  const perFrame = rate / FPS;
  const total = Math.round(segmentLength(segment) * perFrame);
  const { speed = 1 } = segment;
  const stretcher = speed === 1 ? null : new Stretcher(speed, channels);
  const timelineStart = Math.round(segment.at * perFrame);
  const from = media.sampleRate;
  const step = from / rate;
  const reach = resampleReach(from, rate);
  const origin = (segment.in / FPS) * from;
  // Changing speed looks a little either side for the best place to join.
  const lead = stretcher ? Stretcher.LEAD * step : 0;
  const windowStart = Math.floor(origin - lead) - reach;
  const window = new SourceWindow(windowStart, channels);
  const samples = media.audioSink!.samples(
    windowStart / from,
    segment.out / FPS + (reach + 1 + (stretcher ? Stretcher.TAIL * step : 0)) / from,
  );
  /** Reads the source at the output rate, `at` samples after the segment's first. */
  const read = async (at: number, count: number, keepFrom: number) => {
    const position = origin + at * step;
    while (!ended && window.end < position + count * step + reach) {
      const next = await samples.next();
      if (next.done) ended = true;
      else {
        window.push(next.value, from);
        next.value.close();
      }
    }
    const planes = Array.from({ length: channels }, (_, channel) => {
      const plane = new Float32Array(count);
      resampleInto(plane, window.view(channel), window.start, position, from, rate);
      return plane;
    });
    window.dropBefore(origin + keepFrom * step - reach);
    return planes;
  };
  const fade = Math.min(Math.round(FADE_SECONDS * rate), total >> 1);
  let ended = false;
  try {
    for (let done = 0; done < total; done += blockSize) {
      const count = Math.min(blockSize, total - done);
      const out = stretcher ? await stretcher.next(count, read) : await read(done, count, done + count);
      for (const plane of out) {
        // A few milliseconds of fade where the material really changes stops cuts from clicking.
        for (let k = 0; k < fade - done && k < count; k++) plane[k]! *= (done + k) / fade;
        for (let k = Math.max(0, total - fade - done); k < count; k++) plane[k]! *= (total - 1 - done - k) / fade;
      }
      yield { start: timelineStart + done, channels: out };
    }
  } finally {
    await samples.return();
  }
}

/** Renders the timeline's sound in small blocks, in order and without gaps. */
export async function* renderAudio(
  pool: MediaPool,
  segments: readonly Segment[],
  { rate, channels, blockFrames = 3 }: { rate: number; channels: number; blockFrames?: number },
): AsyncGenerator<AudioBlock> {
  const perFrame = rate / FPS;
  const blockSize = blockFrames * perFrame;
  for (const segment of segments) {
    const media = await pool.get(segment.assetId);
    if (media.audioSink) {
      yield* renderSegment(media, segment, rate, channels, blockSize);
      continue;
    }
    const total = Math.round(segmentLength(segment) * perFrame);
    for (let done = 0; done < total; done += blockSize) {
      const count = Math.min(blockSize, total - done);
      yield {
        start: Math.round(segment.at * perFrame) + done,
        channels: Array.from({ length: channels }, () => new Float32Array(count)),
      };
    }
  }
}
