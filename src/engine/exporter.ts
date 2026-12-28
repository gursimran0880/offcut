import {
  AudioSample,
  AudioSampleSource,
  canEncodeAudio,
  canEncodeVideo,
  Mp4OutputFormat,
  Output,
  Quality,
  StreamTarget,
  VideoSample,
  VideoSampleSource,
  type StreamTargetChunk,
} from 'mediabunny';
import { toSegments } from '../core/segments.ts';
import { timelineLength } from '../core/timeline.ts';
import { FPS, SAMPLE_RATE, type Project } from '../core/types.ts';
import { outputSize, type Resolution } from '../core/layout.ts';
import { renderAudio } from './audio.ts';
import { Compositor } from './compositor.ts';
import { MediaError, MediaPool } from './media.ts';
import { renderVideo } from './video.ts';

export interface ExportOptions {
  project: Project;
  files: Iterable<readonly [string, Blob]>;
  resolution: Resolution;
  writable: WritableStream<StreamTargetChunk>;
  signal: AbortSignal;
  onProgress(frame: number, total: number): void;
}

const AUDIO_BITRATE = 160_000;

async function chooseAcceleration(width: number, height: number, quality: Quality) {
  for (const hardwareAcceleration of ['prefer-hardware', 'no-preference'] as const) {
    if (await canEncodeVideo('avc', { width, height, frameRate: FPS, quality, hardwareAcceleration })) {
      return hardwareAcceleration;
    }
  }
  throw new MediaError('This browser cannot create H.264 video. Use a current version of Chrome or Edge.');
}

export async function exportMp4(options: ExportOptions): Promise<void> {
  const { project, signal, onProgress } = options;
  const total = timelineLength(project.clips);
  if (total === 0) throw new MediaError('Add a clip to the timeline before exporting.');

  const { width, height } = outputSize(project.aspect, options.resolution);
  // About 4 bits per pixel per second: 8 Mbps at 1080p and 3.7 Mbps at 720p.
  const quality = new Quality({ bitrate: Math.round(width * height * 4) });
  const hardwareAcceleration = await chooseAcceleration(width, height, quality);
  if (!(await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: SAMPLE_RATE }))) {
    // Some systems, Linux among them, cannot encode AAC. This brings our own encoder, only when needed.
    const { registerAacEncoder } = await import('@mediabunny/aac-encoder');
    registerAacEncoder();
  }

  const canvas = new OffscreenCanvas(width, height);
  const compositor = await Compositor.create(canvas);
  const pool = new MediaPool(options.files);
  const segments = toSegments(project.clips);

  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: false }),
    target: new StreamTarget(options.writable, { chunked: true, chunkSize: 4 << 20 }),
  });
  const video = new VideoSampleSource({ codec: 'avc', quality, hardwareAcceleration, keyFrameInterval: 2 });
  const audio = new AudioSampleSource({ codec: 'aac', quality: new Quality({ bitrate: AUDIO_BITRATE }) });
  output.addVideoTrack(video, { frameRate: FPS });
  output.addAudioTrack(audio);

  const blocks = renderAudio(pool, segments, { rate: SAMPLE_RATE, channels: 2 });
  const frames = renderVideo(pool, segments);
  let audioEnd = 0;

  const addAudioUntil = async (sample: number) => {
    while (audioEnd < sample) {
      const next = await blocks.next();
      if (next.done) return;
      const { start, channels } = next.value;
      const count = channels[0]!.length;
      const data = new Float32Array(count * 2);
      data.set(channels[0]!, 0);
      data.set(channels[1]!, count);
      const block = new AudioSample({
        data,
        format: 'f32-planar',
        numberOfChannels: 2,
        sampleRate: SAMPLE_RATE,
        timestamp: start / SAMPLE_RATE,
      });
      await audio.add(block);
      block.close();
      audioEnd = start + count;
    }
  };

  try {
    await output.start();
    for await (const { frame, sample } of frames) {
      try {
        signal.throwIfAborted();
        await addAudioUntil(((frame + 1) / FPS) * SAMPLE_RATE);
        compositor.draw(project, sample, frame);
      } finally {
        sample?.close();
      }
      const picture = new VideoSample(canvas, { timestamp: frame / FPS, duration: 1 / FPS });
      try {
        await video.add(picture);
      } finally {
        picture.close();
      }
      onProgress(frame + 1, total);
    }
    await addAudioUntil(Infinity);
    signal.throwIfAborted();
    await output.finalize();
  } catch (error) {
    if (output.state !== 'finalized' && output.state !== 'canceled') await output.cancel().catch(() => {});
    throw error;
  } finally {
    await Promise.allSettled([frames.return(undefined), blocks.return(undefined)]);
    await pool.dispose();
  }
}
