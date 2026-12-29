import { placeCues, setCueText, setCueTime, usedRanges, wordsToCues } from '../core/captions.ts';
import { commit, redo, seal, undo, type History } from '../core/history.ts';
import { checkFile } from '../core/limits.ts';
import {
  changeClip, clipAt, deleteClip, duplicateClip, moveClip, sourceFrameAt, splitAt, timelineLength, trimClip,
  type ClipSettings, type Edge,
} from '../core/timeline.ts';
import { placeTitle } from '../core/titles.ts';
import { toSubtitles } from '../core/subtitles.ts';
import { FPS, type CaptionStyle, type Clip, type CueWord, type Look, type MediaAsset, type Music, type Project, type Title } from '../core/types.ts';
import { describeMedia, MediaError } from '../engine/media.ts';
import { Player } from '../engine/player.ts';
import type { AnalyseReply, AnalyseRequest } from '../workers/analyse.worker.ts';
import type { CaptionReply, CaptionRequest } from '../workers/caption.worker.ts';
import { freeSpace, loadMedia, loadProject, saveMedia, saveProject, sweepMedia } from './storage.ts';
import { emptyProject, getLength, getProject, notify, useEditor } from './store.ts';

const newId = () => crypto.randomUUID();
const { setState: set, getState: get } = useEditor;

// ---- Playback ----

/** The preview's canvas lives outside React, because a worker owns it for the life of the page. */
export const previewCanvas = document.createElement('canvas');
let player: Player;
const files = new Map<string, Blob>();

export const filesInUse = (): [string, Blob][] => {
  const { clips, music } = getProject();
  const used = new Set(clips.map((clip) => clip.assetId));
  if (music) used.add(music.assetId);
  return [...files].filter(([id]) => used.has(id));
};

export function seek(frame: number) {
  const playhead = Math.max(0, Math.min(Math.round(frame), getLength()));
  set({ playhead });
  player.seek(playhead);
}
/** Shows a frame without moving the playhead, for feedback while trimming. */
export const peek = (frame: number) => player.seek(frame);
export const pause = () => player.pause();
export const togglePlay = () => (get().playing ? player.pause() : void player.play(get().playhead));
export const resizePreview = (width: number, height: number) => player.resize(width, height);

// ---- Editing. Every change to the project goes through here ----

function apply(history: History<Project>) {
  const before = getProject();
  const project = history.present;
  set({ history });
  if (project === before) return;
  const { selection, playhead } = get();
  const list = selection && {
    clip: project.clips,
    cue: project.cues,
    title: project.titles ?? [],
    music: project.music ? [{ id: project.music.assetId }] : [],
  }[selection.type];
  if (list && !list.some((item) => item.id === selection!.id)) set({ selection: null });
  // Sound is prepared ahead of time, so a change to it is only heard after a fresh start.
  if (project.clips !== before.clips || project.music !== before.music) player.pause();
  player.setProject(project);
  if (playhead > timelineLength(project.clips)) seek(timelineLength(project.clips));
  persist(project);
}

function persist(project: Project) {
  try {
    saveProject(project);
    if (get().saveFailed) set({ saveFailed: false });
  } catch (error) {
    console.error(error);
    set({ saveFailed: true });
  }
}

/** Edits with the same tag in a row become one undo step. */
function edit(change: (project: Project) => Project, tag?: string) {
  const before = getProject();
  const { sample, ...after } = change(before);
  // Compared field by field, because removing the sample mark makes a new object.
  const keys = [...Object.keys(before), ...Object.keys(after)].filter((key) => key !== 'sample');
  const changed = (keys as (keyof typeof after)[]).some((key) => after[key] !== before[key]);
  if (changed) apply(commit(get().history, after, tag));
}

const editClips = (change: (clips: Clip[]) => Clip[], tag?: string) =>
  edit((project) => {
    const clips = change(project.clips);
    return clips === project.clips ? project : { ...project, clips };
  }, tag);

export const undoEdit = () => apply(undo(get().history));
export const redoEdit = () => apply(redo(get().history));
/** Call when a drag ends or a field loses focus. */
export const finishEdit = () => set({ history: seal(get().history) });

export function split() {
  const id = newId();
  const before = getProject().clips;
  editClips((clips) => splitAt(clips, get().playhead, id));
  if (getProject().clips !== before) set({ selection: { type: 'clip', id } });
}

export const trim = (id: string, edge: Edge, sourceFrame: number) =>
  editClips((clips) => trimClip(clips, id, edge, sourceFrame, getProject().assets), `trim:${id}:${edge}`);

/** Cuts the clip under the playhead so that it starts or ends there. */
export function trimToPlayhead(edge: Edge) {
  const hit = clipAt(getProject().clips, get().playhead);
  if (!hit) return;
  trim(hit.clip.id, edge, Math.round(sourceFrameAt(hit.clip, get().playhead - hit.start)));
  finishEdit();
  if (edge === 'in') seek(hit.start);
}

export const reorder = (id: string, toIndex: number) => editClips((clips) => moveClip(clips, id, toIndex));

export function nudgeSelected(by: -1 | 1) {
  const { selection } = get();
  if (selection?.type !== 'clip') return;
  const index = getProject().clips.findIndex((clip) => clip.id === selection.id);
  reorder(selection.id, index + by);
}

export function removeSelected() {
  const { selection } = get();
  if (selection?.type === 'clip') editClips((clips) => deleteClip(clips, selection.id));
  else if (selection?.type === 'title') removeTitle(selection.id);
  else if (selection?.type === 'music') removeMusic();
  else if (selection) removeCue(selection.id);
}

export function duplicateSelected() {
  const { selection } = get();
  const id = newId();
  if (selection?.type === 'clip') editClips((clips) => duplicateClip(clips, selection.id, id));
  else if (selection?.type === 'title') {
    const title = getProject().titles?.find((t) => t.id === selection.id);
    if (!title) return;
    editTitles((titles) => [...titles, { ...title, id, from: title.to, to: title.to + title.to - title.from }]);
  } else return;
  set({ selection: { type: selection.type, id } });
}

/** Speed, volume, fades, colour and placement. A drag of one control is one undo step. */
export const setClip = (id: string, change: ClipSettings) =>
  editClips((clips) => changeClip(clips, id, change), `clip:${id}:${Object.keys(change)}`);

/** Gives every clip the same colours. */
export const setLookEverywhere = (look: Look | undefined) =>
  editClips((clips) => clips.reduce((all, clip) => changeClip(all, clip.id, { look }), clips));

export function toggleMute() {
  const { selection } = get();
  const clip = selection?.type === 'clip' && getProject().clips.find(({ id }) => id === selection.id);
  if (!clip) return;
  setClip(clip.id, { volume: clip.volume === 0 ? undefined : 0 });
  finishEdit();
}

// ---- Titles ----

const editTitles = (change: (titles: Title[]) => Title[], tag?: string) =>
  edit((project) => ({ ...project, titles: change(project.titles ?? []) }), tag);

export function addTitle(preset: Partial<Omit<Title, 'id' | 'from' | 'to'>> = {}) {
  const id = newId();
  const from = Math.min(get().playhead, Math.max(0, getLength() - FPS));
  const title: Title = { text: 'Your title', style: 'plain', size: 110, color: '#ffffff', x: 0.5, y: 0.5, ...preset, id, from, to: from + 3 * FPS };
  editTitles((titles) => [...titles, title]);
  set({ selection: { type: 'title', id }, panel: 'text' });
  // New text eases in, so move to where it can be seen.
  seek(from + FPS / 2);
}

export const setTitle = (id: string, change: Partial<Omit<Title, 'id' | 'from' | 'to'>>) =>
  editTitles((titles) => titles.map((t) => (t.id === id ? { ...t, ...change } : t)), `title:${id}:${Object.keys(change)}`);

export const moveTitle = (id: string, part: 'move' | 'from' | 'to', frame: number) =>
  editTitles((titles) => placeTitle(titles, id, part, frame), `title-time:${id}:${part}`);

export const removeTitle = (id: string) => editTitles((titles) => titles.filter((title) => title.id !== id));

// ---- Music ----

export const setMusicTrack = (assetId: string, added?: MediaAsset) =>
  edit((project) => ({
    ...project,
    assets: added ? { ...project.assets, [assetId]: added } : project.assets,
    music: { volume: 0.6, duck: true, loop: true, fadeIn: 15, fadeOut: 60, ...project.music, assetId, at: 0, in: 0 },
  }));

export const setMusic = (change: Partial<Music>) =>
  edit((project) => (project.music ? { ...project, music: { ...project.music, ...change } } : project), `music:${Object.keys(change)}`);

export const removeMusic = () => edit(({ music: _, ...project }) => project);

export function addToTimeline(assetId: string) {
  const asset = getProject().assets[assetId];
  if (!asset) return;
  if (asset.kind === 'audio') return setMusicTrack(assetId);
  const id = newId();
  editClips((clips) => [...clips, { id, assetId, in: 0, out: asset.frames }]);
  set({ selection: { type: 'clip', id } });
}

export const removeAsset = (id: string) =>
  edit((project) => {
    const { [id]: _, ...assets } = project.assets;
    return {
      ...project,
      assets,
      clips: project.clips.filter((clip) => clip.assetId !== id),
      cues: project.cues.filter((cue) => cue.assetId !== id),
      music: project.music?.assetId === id ? undefined : project.music,
    };
  });

export const setProjectField = <K extends 'name' | 'aspect' | 'fit'>(key: K, value: Project[K]) =>
  edit((project) => (project[key] === value ? project : { ...project, [key]: value }), key === 'name' ? 'name' : undefined);

export const setCaptionStyle = (style: Partial<CaptionStyle>) =>
  edit((project) => ({ ...project, captionStyle: { ...project.captionStyle, ...style } }), `style:${Object.keys(style)[0]}`);

// ---- Captions ----

export const editCueText = (id: string, text: string) =>
  edit((project) => ({ ...project, cues: setCueText(project.cues, id, text) }), `text:${id}`);

export const editCueTime = (id: string, edge: 'start' | 'end', seconds: number) =>
  edit((project) => ({ ...project, cues: setCueTime(project.cues, id, edge, seconds) }), `time:${id}:${edge}`);

export const removeCue = (id: string) =>
  edit((project) => ({ ...project, cues: project.cues.filter((cue) => cue.id !== id) }));

export function addCueAtPlayhead() {
  const hit = clipAt(getProject().clips, get().playhead);
  if (!hit) return;
  const start = sourceFrameAt(hit.clip, get().playhead - hit.start) / FPS;
  const id = newId();
  edit((project) => ({
    ...project,
    cues: [...project.cues, { id, assetId: hit.clip.assetId, start, end: start + 2, text: 'New caption' }],
  }));
  set({ selection: { type: 'cue', id }, panel: 'captions' });
}

/** Saves the captions as a subtitle file for YouTube, players and other editors. */
export function downloadSubtitles(format: 'srt' | 'vtt') {
  const { clips, cues, name } = getProject();
  const placed = placeCues(clips, cues);
  if (!placed.length) return notify('There are no captions to save yet.');
  const url = URL.createObjectURL(new Blob([toSubtitles(placed, format)], { type: 'text/plain' }));
  Object.assign(document.createElement('a'), { href: url, download: `${name}.${format}` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

let captionWorker: Worker | null = null;

export function cancelCaptions() {
  captionWorker?.terminate();
  captionWorker = null;
  set({ captionJob: null });
}

export function generateCaptions() {
  if (captionWorker) return;
  const project = getProject();
  const ranges = usedRanges(project.clips).filter((range) => project.assets[range.assetId]?.hasAudio);
  if (!ranges.length) return notify('None of the clips on the timeline have sound to caption.', 'error');

  const worker = new Worker(new URL('../workers/caption.worker.ts', import.meta.url), { type: 'module' });
  captionWorker = worker;
  set({ captionJob: { stage: 'model', loaded: 0, total: 0 } });
  const found: { assetId: string; start: number; end: number; words: CueWord[] }[] = [];

  worker.onmessage = ({ data }: MessageEvent<CaptionReply>) => {
    if (worker !== captionWorker) return;
    switch (data.type) {
      case 'model':
        set({ captionJob: { stage: 'model', loaded: data.loaded, total: data.total } });
        break;
      case 'listening':
        set({ captionJob: { stage: 'listening', fraction: data.fraction } });
        break;
      case 'words':
        found.push({ ...data.range, words: data.words });
        break;
      case 'error':
        cancelCaptions();
        notify(data.message, 'error');
        break;
      case 'done': {
        cancelCaptions();
        const cues = found.flatMap(({ assetId, words }) => wordsToCues(words, assetId, newId));
        if (!cues.length) return notify('No speech was found in these clips.');
        // Replace captions only where we listened, so notes on unused footage survive.
        const replaced = (cue: { assetId: string; start: number; end: number }) =>
          found.some((r) => r.assetId === cue.assetId && cue.start < r.end && cue.end > r.start);
        edit((p) => ({ ...p, cues: [...p.cues.filter((cue) => !replaced(cue)), ...cues] }));
        notify(`Added ${cues.length} captions. Check the wording, because a small model mishears some words.`);
      }
    }
  };
  worker.onerror = (event) => {
    cancelCaptions();
    notify(event.message || 'Captions stopped unexpectedly.', 'error');
  };
  worker.postMessage({ files: filesInUse(), ranges } satisfies CaptionRequest);
}

// ---- Media ----

function analyse(asset: MediaAsset, file: Blob) {
  const thumbs: ImageBitmap[] = [];
  const update = (part: { peaks?: Uint8Array; step?: number }) =>
    set((s) => {
      const old = s.visuals[asset.id] ?? { peaks: null, step: FPS, thumbs, version: 0 };
      return { visuals: { ...s.visuals, [asset.id]: { ...old, ...part, version: old.version + 1 } } };
    });
  const worker = new Worker(new URL('../workers/analyse.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }: MessageEvent<AnalyseReply>) => {
    if (data.type === 'peaks') update({ peaks: data.peaks });
    else if (data.type === 'thumb') {
      thumbs[data.index] = data.image;
      update({ step: data.step });
    } else worker.terminate();
  };
  worker.onerror = () => worker.terminate();
  worker.postMessage({ file, frames: asset.frames } satisfies AnalyseRequest);
}

function useFile(asset: MediaAsset, file: Blob) {
  files.set(asset.id, file);
  player.addFile(asset.id, file);
  analyse(asset, file);
}

async function store(asset: MediaAsset, file: Blob) {
  const progress = (fraction: number) => set((s) => ({ copying: { ...s.copying, [asset.id]: fraction } }));
  try {
    progress(0);
    await saveMedia(asset.id, file, progress);
  } catch (error) {
    console.error(error);
    notify(`“${asset.name}” could not be saved on this device, so it will be missing after a refresh.`, 'error');
  } finally {
    set(({ copying: { [asset.id]: _, ...copying } }) => ({ copying }));
  }
}

export async function importFiles(list: Iterable<File>) {
  for (const file of list) {
    try {
      const details = await describeMedia(file);
      const verdict = checkFile(details, await freeSpace());
      if (verdict.level === 'block') throw new MediaError(verdict.reasons[0]);
      if (verdict.level === 'warn') {
        const { promise, resolve } = Promise.withResolvers<boolean>();
        set({ question: { name: file.name, reasons: verdict.reasons, answer: resolve } });
        const add = await promise;
        set({ question: null });
        if (!add) continue;
      }
      if (getProject().sample && details.kind !== 'audio') {
        open(emptyProject());
        notify('Started a new project with your video. The sample is still under Media.');
      }
      const asset: MediaAsset = { id: newId(), name: file.name, ...details };
      useFile(asset, file);
      if (asset.kind === 'audio') {
        setMusicTrack(asset.id, asset);
        void navigator.storage.persist?.();
        void store(asset, file);
        continue;
      }
      const clip: Clip = { id: newId(), assetId: asset.id, in: 0, out: asset.frames };
      edit((project) => ({
        ...project,
        assets: { ...project.assets, [asset.id]: asset },
        clips: [...project.clips, clip],
      }));
      set({ selection: { type: 'clip', id: clip.id } });
      void navigator.storage.persist?.();
      void store(asset, file);
    } catch (error) {
      console.error(error);
      const reason = error instanceof MediaError ? error.message : 'It may be damaged or in an unusual format.';
      notify(`“${file.name}” could not be added. ${reason}`, 'error');
    }
  }
}

// ---- Opening projects ----

function open(project: Project) {
  set({ history: { past: [], present: project, future: [], tag: null }, playhead: 0, selection: null, zoom: null });
  player.setProject(project);
  player.seek(0);
  persist(project);
  void sweepMedia(new Set(Object.keys(project.assets)));
}

export async function openSample() {
  const base = `${import.meta.env.BASE_URL}sample/`;
  const sample = (await (await fetch(`${base}project.json`)).json()) as Project;
  // Fresh ids, so opening the sample twice cannot mix up stored files.
  const ids = new Map(Object.keys(sample.assets).map((id) => [id, newId()]));
  const project: Project = {
    ...sample,
    sample: true,
    assets: Object.fromEntries(Object.values(sample.assets).map((a) => [ids.get(a.id)!, { ...a, id: ids.get(a.id)! }])),
    clips: sample.clips.map((clip) => ({ ...clip, assetId: ids.get(clip.assetId)! })),
    cues: sample.cues.map((cue) => ({ ...cue, assetId: ids.get(cue.assetId)! })),
    ...(sample.music && { music: { ...sample.music, assetId: ids.get(sample.music.assetId)! } }),
  };
  await Promise.all(
    Object.values(project.assets).map(async (asset) => {
      const response = await fetch(base + asset.name);
      if (!response.ok) throw new Error(`Sample file ${asset.name}: ${response.status}`);
      const file = await response.blob();
      useFile(asset, file);
      void store(asset, file);
    }),
  );
  open(project);
}

export function newProject() {
  open(emptyProject());
}

export async function start() {
  player = new Player(previewCanvas, {
    onFrame: (playhead) => set({ playhead }),
    onPlaying: (playing) => set({ playing }),
    onError: (message) => notify(message, 'error'),
  });
  const saved = loadProject();
  if (!saved) {
    await openSample().catch((error) => {
      console.error(error);
      notify('The sample project could not be loaded. You can still add your own video.', 'error');
    });
    return;
  }
  const lost: string[] = [];
  await Promise.all(
    Object.values(saved.assets).map(async (asset) => {
      const file = await loadMedia(asset.id);
      if (file) useFile(asset, file);
      else lost.push(asset.id);
    }),
  );
  if (lost.length) {
    const names = lost.map((id) => `“${saved.assets[id]!.name}”`).join(', ');
    notify(`${names} had not finished saving before the page closed, so it was removed. Please add it again.`, 'error');
    for (const id of lost) delete saved.assets[id];
    saved.clips = saved.clips.filter((clip) => !lost.includes(clip.assetId));
    saved.cues = saved.cues.filter((cue) => !lost.includes(cue.assetId));
    if (saved.music && lost.includes(saved.music.assetId)) delete saved.music;
  }
  open(saved);
}
