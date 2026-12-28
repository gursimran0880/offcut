/// <reference lib="webworker" />
import { env, pipeline, WhisperTextStreamer } from '@huggingface/transformers';
import wasmFactory from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url';
import wasmBinary from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { FPS, type CueWord } from '../core/types.ts';
import { renderAudio } from '../engine/audio.ts';
import { MediaPool } from '../engine/media.ts';

export interface CaptionRange {
  assetId: string;
  start: number;
  end: number;
}

export interface CaptionRequest {
  files: [string, Blob][];
  ranges: CaptionRange[];
}

export type CaptionReply =
  | { type: 'model'; loaded: number; total: number }
  | { type: 'listening'; fraction: number }
  | { type: 'words'; range: CaptionRange; words: CueWord[] }
  | { type: 'done' }
  | { type: 'error'; message: string };

const MODEL = 'onnx-community/whisper-tiny.en_timestamped';
/** A fixed version, so the model cannot change under a published site. */
const REVISION = 'aeaa13760958b03fac5062f457d317d3319c3168';
const RATE = 16_000;
const CHUNK_SECONDS = 30;
const STRIDE_SECONDS = 5;

const reply = (message: CaptionReply) => postMessage(message);

// The plain CPU build, served from our own site. The graphics-card build is over the
// host's 25 MiB file limit, and this model is quick enough without it.
env.backends.onnx.wasm!.wasmPaths = {
  mjs: new URL(wasmFactory, location.href).href,
  wasm: new URL(wasmBinary, location.href).href,
};
env.backends.onnx.wasm!.numThreads = self.crossOriginIsolated ? Math.min(8, Math.max(1, navigator.hardwareConcurrency - 2)) : 1;

const loadModel = () =>
  pipeline('automatic-speech-recognition', MODEL, {
    revision: REVISION,
    dtype: 'q8',
    device: 'wasm',
    progress_callback(info) {
      if (info.status === 'progress_total') reply({ type: 'model', loaded: info.loaded, total: info.total });
    },
  });

async function readSpeech(pool: MediaPool, { assetId, start, end }: CaptionRange) {
  const segment = { assetId, in: Math.round(start * FPS), out: Math.round(end * FPS), at: 0 };
  const samples = new Float32Array(Math.ceil((end - start) * RATE) + 1);
  for await (const { start: at, channels } of renderAudio(pool, [segment], { rate: RATE, channels: 2 })) {
    const [left, right] = channels as [Float32Array, Float32Array];
    for (let i = 0; i < left.length; i++) samples[at + i] = (left[i]! + right[i]!) / 2;
  }
  return samples;
}

const isSilent = (samples: Float32Array) => samples.every((x) => Math.abs(x) < 0.003);

/** Whisper writes sounds as [Music] or (applause). Those are not speech. */
function cleanWords(chunks: { text: string; timestamp: [number, number | null] }[], range: CaptionRange): CueWord[] {
  const words: CueWord[] = [];
  let bracket = false;
  for (const { text, timestamp } of chunks) {
    const word = text.trim();
    if (/^[[(♪*]/.test(word)) bracket = true;
    const skip = bracket;
    if (/[\])♪*][.,!?]?$/.test(word)) bracket = false;
    if (skip || !word) continue;
    // A piece without a leading space, such as "-five", continues the word before it.
    const previous = words.at(-1);
    if (previous && !/^\s/.test(text)) {
      previous.text += word;
      previous.end = Math.max(previous.end, Math.min(range.end, range.start + (timestamp[1] ?? timestamp[0])));
      continue;
    }
    const start = range.start + timestamp[0];
    const end = Math.min(range.end, range.start + (timestamp[1] ?? timestamp[0] + 0.4));
    if (start < range.end) words.push({ text: word, start, end: Math.max(end, start + 0.05) });
  }
  return words;
}

onmessage = async ({ data: { files, ranges } }: MessageEvent<CaptionRequest>) => {
  try {
    const transcribe = await loadModel();
    const pool = new MediaPool(files);
    const chunksIn = (r: CaptionRange) => Math.max(1, Math.ceil((r.end - r.start - 2 * STRIDE_SECONDS) / (CHUNK_SECONDS - 2 * STRIDE_SECONDS)));
    const total = ranges.reduce((sum, range) => sum + chunksIn(range), 0);
    let done = 0;
    reply({ type: 'listening', fraction: 0 });
    for (const range of ranges) {
      const samples = await readSpeech(pool, range);
      let words: CueWord[] = [];
      if (!isSilent(samples)) {
        const before = done;
        const streamer = new WhisperTextStreamer(transcribe.tokenizer as never, {
          callback_function: () => {},
          on_finalize: () => reply({ type: 'listening', fraction: Math.min(1, ++done / total) }),
        });
        const output = await transcribe(samples, {
          return_timestamps: 'word',
          chunk_length_s: CHUNK_SECONDS,
          stride_length_s: STRIDE_SECONDS,
          streamer,
        } as never);
        done = before;
        const chunks = (Array.isArray(output) ? output[0] : output)?.chunks ?? [];
        words = cleanWords(chunks as never, range);
      }
      done += chunksIn(range);
      reply({ type: 'listening', fraction: done / total });
      reply({ type: 'words', range, words });
    }
    await pool.dispose();
    reply({ type: 'done' });
  } catch (error) {
    console.error(error);
    const offline = !navigator.onLine || (error instanceof TypeError && /fetch/i.test(error.message));
    reply({
      type: 'error',
      message: offline
        ? 'The caption model could not be downloaded. Check your connection and try again.'
        : error instanceof Error ? error.message : String(error),
    });
  }
};
