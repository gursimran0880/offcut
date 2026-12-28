import type { Resolution } from '../core/layout.ts';
import type { Project } from '../core/types.ts';
import type { ExportReply, ExportRequest } from '../workers/export.worker.ts';

const OUTPUT_NAME = 'export.mp4';

export interface ExportJob {
  /** Resolves to the finished file, or null if it was cancelled. */
  result: Promise<File | null>;
  cancel(): void;
}

export function startExport(
  project: Project,
  files: [string, Blob][],
  resolution: Resolution,
  onProgress: (frame: number, total: number) => void,
): ExportJob {
  const worker = new Worker(new URL('../workers/export.worker.ts', import.meta.url), { type: 'module' });
  const send = (message: ExportRequest) => worker.postMessage(message);
  const result = new Promise<File | null>((resolve, reject) => {
    worker.onerror = (event) => reject(new Error(event.message || 'The export stopped unexpectedly.'));
    worker.onmessage = async ({ data }: MessageEvent<ExportReply>) => {
      if (data.type === 'progress') onProgress(data.frame, data.total);
      else if (data.type === 'error') reject(new Error(data.message));
      else if (data.type === 'canceled') {
        await removeOutput();
        resolve(null);
      } else {
        const root = await navigator.storage.getDirectory();
        const file = await (await root.getFileHandle(OUTPUT_NAME)).getFile();
        resolve(new File([file], `${project.name || 'offcut'}.mp4`, { type: 'video/mp4' }));
      }
    };
  }).finally(() => worker.terminate());
  send({ type: 'start', project, files, resolution, fileName: OUTPUT_NAME });
  return { result, cancel: () => send({ type: 'cancel' }) };
}

/** Frees the disk space of the last export. */
export async function removeOutput() {
  const root = await navigator.storage.getDirectory();
  await root.removeEntry(OUTPUT_NAME).catch(() => {});
}
