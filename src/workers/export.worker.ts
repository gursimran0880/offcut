/// <reference lib="webworker" />
import type { StreamTargetChunk } from 'mediabunny';
import type { Resolution } from '../core/layout.ts';
import type { Project } from '../core/types.ts';
import { exportMp4 } from '../engine/exporter.ts';

export type ExportRequest =
  | { type: 'start'; project: Project; files: [string, Blob][]; resolution: Resolution; fileName: string }
  | { type: 'cancel' };

export type ExportReply =
  | { type: 'progress'; frame: number; total: number }
  | { type: 'done' }
  | { type: 'canceled' }
  | { type: 'error'; message: string };

const reply = (message: ExportReply) => postMessage(message);
const abort = new AbortController();

/** Writes straight to a private file on disk, so a long export never sits in memory. */
async function openOutput(name: string) {
  const root = await navigator.storage.getDirectory();
  const handle = await root.getFileHandle(name, { create: true });
  const access = await handle.createSyncAccessHandle();
  access.truncate(0);
  const close = () => {
    access.flush();
    access.close();
  };
  return new WritableStream<StreamTargetChunk>({
    write: ({ data, position }) => {
      const written = access.write(data, { at: position });
      if (written !== data.byteLength) throw new DOMException('The disk is full.', 'QuotaExceededError');
    },
    close,
    abort: close,
  });
}

async function run(request: Extract<ExportRequest, { type: 'start' }>) {
  let lastReport = 0;
  try {
    await exportMp4({
      project: request.project,
      files: request.files,
      resolution: request.resolution,
      writable: await openOutput(request.fileName),
      signal: abort.signal,
      onProgress(frame, total) {
        const now = performance.now();
        if (now - lastReport < 100 && frame < total) return;
        lastReport = now;
        reply({ type: 'progress', frame, total });
      },
    });
    reply({ type: 'done' });
  } catch (error) {
    if (abort.signal.aborted) return reply({ type: 'canceled' });
    console.error(error);
    reply({ type: 'error', message: error instanceof Error ? error.message : String(error) });
  }
}

onmessage = ({ data }: MessageEvent<ExportRequest>) => {
  if (data.type === 'start') void run(data);
  else abort.abort();
};
