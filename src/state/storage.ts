import type { Project } from '../core/types.ts';

const PROJECT_KEY = 'offcut.project';
const MEDIA_DIR = 'media';

/**
 * The edit itself is small text and is written synchronously on every change, so a
 * refresh at any moment loses nothing. Video files go to the browser's private disk.
 */
export function saveProject(project: Project) {
  localStorage.setItem(PROJECT_KEY, JSON.stringify(project));
}

export function loadProject(): Project | null {
  try {
    const project = JSON.parse(localStorage.getItem(PROJECT_KEY) ?? 'null') as Project | null;
    return project?.version === 1 ? project : null;
  } catch {
    return null;
  }
}

const mediaDir = async () => (await navigator.storage.getDirectory()).getDirectoryHandle(MEDIA_DIR, { create: true });

export async function saveMedia(id: string, file: Blob, onProgress: (fraction: number) => void) {
  const handle = await (await mediaDir()).getFileHandle(id, { create: true });
  // The browser swaps the file in only once it is complete, so a half copy never looks whole.
  const writable = await handle.createWritable();
  let done = 0;
  const counter = new TransformStream<Uint8Array, Uint8Array<ArrayBuffer>>({
    transform(chunk, controller) {
      done += chunk.byteLength;
      onProgress(done / file.size);
      controller.enqueue(chunk as Uint8Array<ArrayBuffer>);
    },
  });
  await file.stream().pipeThrough(counter).pipeTo(writable);
}

export async function loadMedia(id: string): Promise<File | null> {
  try {
    const file = await (await (await mediaDir()).getFileHandle(id)).getFile();
    return file.size > 0 ? file : null;
  } catch {
    return null;
  }
}

/** Deletes stored videos the project no longer mentions. Only safe while undo history is empty. */
export async function sweepMedia(keep: ReadonlySet<string>) {
  const dir = await mediaDir();
  const names: string[] = [];
  for await (const name of dir.keys()) if (!keep.has(name)) names.push(name);
  await Promise.allSettled(names.map((name) => dir.removeEntry(name)));
}

export async function freeSpace(): Promise<number> {
  const { quota = Infinity, usage = 0 } = await navigator.storage.estimate();
  return quota - usage;
}
