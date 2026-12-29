/// <reference lib="webworker" />
import { FPS } from '../core/types.ts';
import { openMedia } from '../engine/media.ts';

export interface AnalyseRequest {
  file: Blob;
  frames: number;
}

export type AnalyseReply =
  | { type: 'peaks'; peaks: Uint8Array }
  /** Picture number `index`, taken `index * step` frames into the file. */
  | { type: 'thumb'; index: number; step: number; image: ImageBitmap }
  | { type: 'done' };

const THUMB_HEIGHT = 96;
const MAX_THUMBS = 90;

/** Loudest sample in each project frame, 0 to 255. */
async function readPeaks(media: Awaited<ReturnType<typeof openMedia>>, frames: number) {
  const peaks = new Uint8Array(frames);
  if (!media.audioSink) return peaks;
  let plane = new Float32Array(0);
  for await (const sample of media.audioSink.samples()) {
    const count = sample.numberOfFrames;
    if (plane.length < count) plane = new Float32Array(count);
    sample.copyTo(plane.subarray(0, count), { planeIndex: 0, format: 'f32-planar' });
    for (let i = 0; i < count; i++) {
      const frame = Math.floor((sample.timestamp + i / sample.sampleRate) * FPS);
      const level = Math.min(255, Math.abs(plane[i]!) * 255);
      if (frame >= 0 && frame < frames && level > peaks[frame]!) peaks[frame] = level;
    }
    sample.close();
  }
  return peaks;
}

onmessage = async ({ data: { file, frames } }: MessageEvent<AnalyseRequest>) => {
  const reply = (message: AnalyseReply, transfer: Transferable[] = []) => postMessage(message, transfer);
  const media = await openMedia(file);
  const peaks = await readPeaks(media, frames);
  reply({ type: 'peaks', peaks }, [peaks.buffer]);

  if (!media.picture) {
    media.input.dispose();
    return reply({ type: 'done' });
  }
  const step = Math.max(FPS, Math.ceil(frames / MAX_THUMBS));
  const times = Array.from({ length: Math.ceil(frames / step) }, (_, i) => (i * step + 0.5) / FPS);
  let index = 0;
  for await (const sample of media.picture.videoSink.samplesAtTimestamps(times)) {
    if (sample) {
      const width = Math.round((THUMB_HEIGHT * sample.displayWidth) / sample.displayHeight);
      const canvas = new OffscreenCanvas(width, THUMB_HEIGHT);
      sample.draw(canvas.getContext('2d')!, 0, 0, width, THUMB_HEIGHT);
      sample.close();
      const image = canvas.transferToImageBitmap();
      reply({ type: 'thumb', index, step, image }, [image]);
    }
    index++;
  }
  media.input.dispose();
  reply({ type: 'done' });
};
