import { create } from 'zustand';
import type { Resolution } from '../core/layout.ts';
import type { CaptionStyle } from '../core/types.ts';
import { findFix, FIX_AFTER, learn, type WordFix } from '../core/words.ts';
import { notify } from './store.ts';

/** What carries over from one project to the next. Kept in this browser, like everything else. */
export interface Memory {
  captionStyle: Partial<Omit<CaptionStyle, 'visible'>>;
  /** Text colours used lately, newest first. */
  colors: string[];
  resolution: Resolution;
  fixes: WordFix[];
}

const KEY = 'offcut.memory';
const COLORS = 5;

function load(): Memory {
  const empty: Memory = { captionStyle: {}, colors: [], resolution: 1080, fixes: [] };
  try {
    return { ...empty, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Memory>) };
  } catch {
    return empty;
  }
}

export const useMemory = create<Memory>(load);

export function remember(change: Partial<Memory>) {
  useMemory.setState(change);
  try {
    localStorage.setItem(KEY, JSON.stringify(useMemory.getState()));
  } catch (error) {
    // Only a convenience. The project itself warns when it cannot be saved.
    console.warn(error);
  }
}

export const rememberCaptionStyle = ({ visible: _, ...style }: Partial<CaptionStyle>) =>
  remember({ captionStyle: { ...useMemory.getState().captionStyle, ...style } });

export const rememberColor = (color: string) =>
  remember({ colors: [color, ...useMemory.getState().colors.filter((other) => other !== color)].slice(0, COLORS) });

/** Notices a word corrected in a caption that the speech model wrote. */
export function learnFrom(before: string, after: string) {
  const fix = findFix(before, after);
  if (!fix) return;
  const fixes = learn(useMemory.getState().fixes, fix);
  remember({ fixes });
  if (fixes[0]!.count === FIX_AFTER) notify(`New captions will now say “${fix.write}” instead of “${fix.heard}”. You can change this under Captions, Words.`);
}

export const addFix = (heard: string, write: string) => remember({ fixes: learn(useMemory.getState().fixes, { heard, write }, FIX_AFTER) });
export const forgetFix = (heard: string) => remember({ fixes: useMemory.getState().fixes.filter((fix) => fix.heard !== heard) });
