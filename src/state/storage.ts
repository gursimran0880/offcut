import type { Project } from '../core/types.ts';

const PROJECT_KEY = 'offcut.project';
const MEDIA_DIR = 'media';
const LIBRARY_DIR = 'projects';

/**
 * The open edit is small text and is written synchronously on every change, so a
 * refresh at any moment loses nothing. Video files, and projects that are not open,
 * go to the browser's private disk.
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

/** Deletes stored videos that `inUse` does not list. It is asked last, so a video added meanwhile is safe. */
export async function sweepMedia(inUse: () => Promise<ReadonlySet<string> | null>) {
  const dir = await mediaDir();
  const names: string[] = [];
  for await (const name of dir.keys()) names.push(name);
  const keep = await inUse();
  if (!keep) return;
  await Promise.allSettled(names.filter((name) => !keep.has(name)).map((name) => dir.removeEntry(name)));
}

/** A project that is not open. */
export interface SavedProject {
  project: Project & { id: string };
  savedAt: number;
  /** A small picture, as a data address. */
  cover?: string;
}

const libraryDir = async () => (await navigator.storage.getDirectory()).getDirectoryHandle(LIBRARY_DIR, { create: true });

export async function saveToLibrary(entry: SavedProject) {
  const writable = await (await (await libraryDir()).getFileHandle(entry.project.id, { create: true })).createWritable();
  await writable.write(JSON.stringify(entry));
  await writable.close();
}

export async function readFromLibrary(id: string): Promise<SavedProject> {
  return JSON.parse(await (await (await (await libraryDir()).getFileHandle(id)).getFile()).text()) as SavedProject;
}

/** `complete` is false when a project could not be read, so nobody takes its videos for unused. */
export async function listLibrary(): Promise<{ entries: SavedProject[]; complete: boolean }> {
  const ids: string[] = [];
  for await (const id of (await libraryDir()).keys()) ids.push(id);
  const read = await Promise.allSettled(ids.map(readFromLibrary));
  const entries = read.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));
  return { entries, complete: entries.length === ids.length };
}

export async function removeFromLibrary(id: string) {
  await (await libraryDir()).removeEntry(id).catch((error: DOMException) => {
    // A project that has only ever been the open one has no file here.
    if (error.name !== 'NotFoundError') throw error;
  });
}

export async function freeSpace(): Promise<number> {
  const { quota = Infinity, usage = 0 } = await navigator.storage.estimate();
  return quota - usage;
}
