import { create } from 'zustand';
import { timelineLength } from '../core/timeline.ts';
import { startHistory, type History } from '../core/history.ts';
import type { Project } from '../core/types.ts';

export type Selection = { type: 'clip' | 'cue' | 'title' | 'music'; id: string } | null;

export interface Notice {
  id: number;
  tone: 'info' | 'error';
  text: string;
}

export interface Visuals {
  peaks: Uint8Array | null;
  step: number;
  thumbs: ImageBitmap[];
  /** Counts arrivals, because the pictures are added in place. */
  version: number;
}

export type CaptionJob = { stage: 'model'; loaded: number; total: number } | { stage: 'listening'; fraction: number };

export interface FileQuestion {
  name: string;
  reasons: string[];
  answer(add: boolean): void;
}

export interface EditorState {
  history: History<Project>;
  playhead: number;
  playing: boolean;
  selection: Selection;
  /** Timeline scale, in pixels per frame. Null fits the whole timeline. */
  zoom: number | null;
  /** Copy-to-disk progress by asset id. An asset is absent once it is safely stored. */
  copying: Record<string, number>;
  saveFailed: boolean;
  visuals: Record<string, Visuals>;
  captionJob: CaptionJob | null;
  question: FileQuestion | null;
  notices: Notice[];
  dialog: 'export' | 'shortcuts' | 'projects' | null;
  panel: 'media' | 'captions' | 'text' | 'audio' | 'filters';
}

export const emptyProject = (): Project & { id: string } => ({
  version: 1,
  id: crypto.randomUUID(),
  name: 'Untitled',
  assets: {},
  clips: [],
  cues: [],
  aspect: 'landscape',
  fit: 'contain',
  captionStyle: { visible: true, position: 'bottom', size: 64 },
});

export const useEditor = create<EditorState>(() => ({
  history: startHistory(emptyProject()),
  playhead: 0,
  playing: false,
  selection: null,
  zoom: null,
  copying: {},
  saveFailed: false,
  visuals: {},
  captionJob: null,
  question: null,
  notices: [],
  dialog: null,
  panel: 'media',
}));

export const useProject = <T>(select: (project: Project) => T): T => useEditor((state) => select(state.history.present));

export const getProject = () => useEditor.getState().history.present;
export const getLength = () => timelineLength(getProject().clips);

let noticeId = 0;
export function notify(text: string, tone: Notice['tone'] = 'info') {
  const id = ++noticeId;
  useEditor.setState((s) => ({ notices: [...s.notices.filter((n) => n.text !== text), { id, tone, text }].slice(-3) }));
  if (tone === 'info') setTimeout(() => dismiss(id), 5000);
}
export const dismiss = (id: number) => useEditor.setState((s) => ({ notices: s.notices.filter((n) => n.id !== id) }));
