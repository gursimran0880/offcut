/// <reference lib="webworker" />
import { env, pipeline, WhisperTextStreamer } from '@huggingface/transformers';
import wasmFactory from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url';
import wasmBinary from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { findSpeech } from '../core/speech.ts';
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

/** Whisper writes sounds as [Music] or (applause). Those are not speech. */
function cleanWords(chunks: { text: string; timestamp: [number, number | null] }[], from: number, to: number): CueWord[] {
  const words: CueWord[] = [];
  let bracket = false;
  for (const { text, timestamp } of chunks) {
    const word = text.trim();
    if (/^[[(♪*]/.test(word)) bracket = true;
    const skip = bracket;
    if (/[\])♪*][.,!?]?$/.test(word)) bracket = false;
    if (skip || !word) continue;
    const start = Math.min(to - 0.1, from + timestamp[0]);
    const end = Math.min(to, from + (timestamp[1] ?? timestamp[0] + 0.4));
    // A piece without a leading space, such as "-five", continues the word before it.
    const previous = words.at(-1);
    if (previous && !/^\s/.test(text)) {
      previous.text += word;
      previous.end = Math.max(previous.end, end);
      continue;
    }
    words.push({ text: word, start, end: Math.max(end, start + 0.05) });
  }
  return words;
}

onmessage = async ({ data: { files, ranges } }: MessageEvent<CaptionRequest>) => {
  try {
    const transcribe = await loadModel();
    const pool = new MediaPool(files);
    const total = ranges.reduce((sum, range) => sum + range.end - range.start, 0);
    let before = 0;
    const heard = (seconds: number) => reply({ type: 'listening', fraction: Math.min(1, (before + seconds) / total) });
    heard(0);
    for (const range of ranges) {
      const samples = await readSpeech(pool, range);
      const words: CueWord[] = [];
      for (const { from, to } of findSpeech(samples, RATE)) {
        let chunk = 0;
        const streamer = new WhisperTextStreamer(transcribe.tokenizer as never, {
          callback_function: () => {},
          on_finalize: () => heard(Math.min(to, from + ++chunk * (CHUNK_SECONDS - 2 * STRIDE_SECONDS))),
        });
        const output = await transcribe(samples.subarray(Math.round(from * RATE), Math.round(to * RATE)), {
          return_timestamps: 'word',
          chunk_length_s: CHUNK_SECONDS,
          stride_length_s: STRIDE_SECONDS,
          streamer,
        } as never);
        const chunks = (Array.isArray(output) ? output[0] : output)?.chunks ?? [];
        words.push(...cleanWords(chunks as never, range.start + from, Math.min(range.end, range.start + to)));
        heard(to);
      }
      before += range.end - range.start;
      heard(0);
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
