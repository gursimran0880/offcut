/// <reference lib="webworker" />
import type { VideoSample } from 'mediabunny';
import { toSegments } from '../core/segments.ts';
import { timelineLength } from '../core/timeline.ts';
import { SAMPLES_PER_FRAME, type Project } from '../core/types.ts';
import { Compositor } from '../engine/compositor.ts';
import { MediaPool } from '../engine/media.ts';
import { renderMix } from '../engine/mix.ts';
import { frameAt, renderVideo, type TimelineFrame } from '../engine/video.ts';

export type PreviewRequest =
  | { type: 'init'; canvas: OffscreenCanvas }
  | { type: 'file'; id: string; file: Blob }
  | { type: 'project'; project: Project }
  | { type: 'size'; width: number; height: number }
  | { type: 'seek'; frame: number }
  | { type: 'play'; frame: number; run: number }
  | { type: 'clock'; frame: number; run: number }
  | { type: 'pause' };

export type PreviewReply =
  | { type: 'audio'; run: number; start: number; channels: Float32Array<ArrayBuffer>[] }
  /** Enough is decoded for playback to start without stuttering. */
  | { type: 'primed'; run: number }
  | { type: 'drawn'; frame: number }
  | { type: 'error'; message: string };

/** Decoded pictures hold scarce GPU memory, so only a few wait at a time. */
const VIDEO_AHEAD = 8;
/**
 * Pictures needed before playback starts. A decoder can run out of memory for new pictures
 * while we hold earlier ones, so waiting for the full number could wait forever.
 */
const VIDEO_TO_START = 4;
const LONGEST_WAIT_MS = 1000;
const AUDIO_AHEAD_FRAMES = 45;
/** Further behind the sound than this, playback skips ahead instead of catching up. */
const TOO_LATE = 15;

const pool = new MediaPool();
let canvas: OffscreenCanvas;
let compositor: Promise<Compositor>;
let project: Project | null = null;

const reply = (message: PreviewReply, transfer: Transferable[] = []) => postMessage(message, transfer);
const fail = (error: unknown) => {
  console.error(error);
  reply({ type: 'error', message: error instanceof Error ? error.message : String(error) });
};

// ---- Paused: draw one exact frame, and only ever the latest one asked for ----

let wanted = 0;
let drawing = false;
let stale = false;
let held: { key: string; sample: VideoSample | null } | null = null;

function hold(key: string, sample: VideoSample | null) {
  held?.sample?.close();
  held = { key, sample };
}

async function drawStill() {
  stale = true;
  if (drawing) return;
  drawing = true;
  try {
    while (stale && !run) {
      stale = false;
      if (!project) break;
      const frame = Math.min(wanted, Math.max(0, timelineLength(project.clips) - 1));
      const segment = toSegments(project.clips, frame, frame + 1)[0];
      const key = segment ? `${segment.assetId}:${segment.in}` : 'empty';
      if (held?.key !== key) hold(key, segment ? await frameAt(pool, segment, frame) : null);
      const painter = await compositor;
      if (run) break;
      painter.draw(project, held!.sample, frame);
      reply({ type: 'drawn', frame });
    }
  } catch (error) {
    fail(error);
  } finally {
    drawing = false;
  }
}

// ---- Playing: decode ahead of the sound and show whichever picture is due ----

let run = 0;
let clock = 0;
let queue: TimelineFrame[] = [];
let wake = () => {};
let painter: Compositor;

const nextTick = () => new Promise<void>((resolve) => (wake = chain(wake, resolve)));
const chain = (a: () => void, b: () => void) => () => {
  a();
  b();
};
const wakeAll = () => {
  const call = wake;
  wake = () => {};
  call();
};

function clearQueue() {
  for (const { sample } of queue) sample?.close();
  queue = [];
}

async function pumpVideo(current: Project, id: number, primed: () => void) {
  const end = timelineLength(current.clips);
  let from = Math.floor(clock);
  while (run === id && from < end) {
    let skipped = false;
    for await (const item of renderVideo(pool, toSegments(current.clips, from))) {
      if (run !== id) {
        item.sample?.close();
        return;
      }
      if (item.frame < clock - TOO_LATE) {
        item.sample?.close();
        from = Math.floor(clock) + TOO_LATE;
        skipped = true;
        break;
      }
      queue.push(item);
      if (queue.length === 1) setTimeout(primed, LONGEST_WAIT_MS);
      if (queue.length >= VIDEO_TO_START) primed();
      while (run === id && queue.length >= VIDEO_AHEAD) await nextTick();
    }
    if (!skipped) break;
  }
  primed();
}

async function pumpAudio(current: Project, id: number, primed: () => void) {
  for await (const block of renderMix(pool, current, { from: Math.floor(clock), blockFrames: 6 })) {
    if (run !== id) return;
    const channels = block.channels as Float32Array<ArrayBuffer>[];
    reply({ type: 'audio', run: id, start: block.start, channels }, channels.map((c) => c.buffer));
    const position = block.start / SAMPLES_PER_FRAME;
    if (position >= clock + 12) primed();
    while (run === id && block.start / SAMPLES_PER_FRAME > clock + AUDIO_AHEAD_FRAMES) await nextTick();
  }
  primed();
}

async function play(id: number, frame: number) {
  if (!project) return;
  run = id;
  clock = frame;
  wakeAll();
  clearQueue();
  painter = await compositor;
  const video = Promise.withResolvers<void>();
  const audio = Promise.withResolvers<void>();
  void Promise.all([video.promise, audio.promise]).then(() => run === id && reply({ type: 'primed', run: id }));
  await Promise.all([pumpVideo(project, id, video.resolve), pumpAudio(project, id, audio.resolve)]);
}

function showDue(frame: number) {
  clock = frame;
  let due: TimelineFrame | undefined;
  while (queue[0] && queue[0].frame <= frame) {
    due?.sample?.close();
    due = queue.shift();
  }
  if (due && project) {
    painter.draw(project, due.sample, due.frame);
    due.sample?.close();
    reply({ type: 'drawn', frame: due.frame });
  }
  wakeAll();
}

function pause() {
  run = 0;
  wakeAll();
  clearQueue();
}

onmessage = ({ data }: MessageEvent<PreviewRequest>) => {
  switch (data.type) {
    case 'init':
      canvas = data.canvas;
      compositor = Compositor.create(canvas);
      compositor.catch(fail);
      break;
    case 'file':
      pool.add(data.id, data.file);
      break;
    case 'project':
      project = data.project;
      if (!run) void drawStill();
      break;
    case 'size':
      if (canvas.width === data.width && canvas.height === data.height) break;
      canvas.width = data.width;
      canvas.height = data.height;
      if (!run) void drawStill();
      break;
    case 'seek':
      pause();
      wanted = data.frame;
      void drawStill();
      break;
    case 'play':
      play(data.run, data.frame).catch(fail);
      break;
    case 'clock':
      if (data.run === run) showDue(data.frame);
      break;
    case 'pause':
      pause();
      break;
  }
};
