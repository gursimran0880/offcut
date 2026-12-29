import { readProject } from '../core/projectFile.ts';
import type { MediaAsset, Project } from '../core/types.ts';
import { makeZip, readZip } from '../core/zip.ts';
import { describeMedia, MediaError } from '../engine/media.ts';
import { loadMedia } from './storage.ts';

export const PROJECT_FILE = '.offcut';
const EDIT = 'project.json';

/** Letters that Windows does not allow in names, and paths, are taken out. */
export const safeName = (name: string) => name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').trim() || 'offcut';

/** One file with the edit and every video in it. `missing` names videos that are no longer on this device. */
export async function packProject(project: Project, inHand: ReadonlyMap<string, Blob>, onProgress: (fraction: number) => void) {
  const missing: string[] = [];
  const files: Record<string, string> = {};
  const videos: { name: string; data: Blob }[] = [];
  for (const asset of Object.values(project.assets)) {
    const data = inHand.get(asset.id) ?? (await loadMedia(asset.id));
    if (!data) {
      missing.push(asset.name);
      continue;
    }
    // Numbered, because two videos may have the same name.
    const name = `videos/${videos.length + 1} ${safeName(asset.name)}`;
    files[asset.id] = name;
    videos.push({ name, data });
  }
  const { sample: _, id: __, ...edit } = project;
  const about = new Blob([JSON.stringify({ app: 'Offcut', files, project: edit })], { type: 'application/json' });
  return { file: await makeZip([{ name: EDIT, data: about }, ...videos], onProgress), missing };
}

/** Opens a project file. Each video is checked by reading it, exactly as when it is added by hand. */
export async function unpackProject(file: Blob, newId: () => string): Promise<{ project: Project; videos: Map<string, Blob> }> {
  const inside = await readZip(file);
  const about = inside?.get(EDIT);
  if (!inside || !about || about.size > 20_000_000) throw new MediaError('It is not a complete Offcut project file.');
  let parsed: { files?: Record<string, unknown>; project?: { assets?: Record<string, { name?: unknown }> } } | null;
  try {
    parsed = JSON.parse(await about.text());
  } catch {
    throw new MediaError('It is damaged.');
  }
  const assets = new Map<string, MediaAsset>();
  const videos = new Map<string, Blob>();
  for (const [oldId, path] of Object.entries(parsed?.files ?? {}).slice(0, 500)) {
    const data = inside.get(String(path));
    if (!data) continue;
    const id = newId();
    const name = parsed?.project?.assets?.[oldId]?.name;
    assets.set(oldId, { id, name: typeof name === 'string' && name ? name.slice(0, 200) : 'Video', ...(await describeMedia(data)) });
    videos.set(id, data);
  }
  const project = readProject(parsed?.project, assets, newId);
  if (!project) throw new MediaError('It was made by a newer version of Offcut.');
  return { project, videos };
}
