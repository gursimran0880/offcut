import { useEffect } from 'react';
import {
  addCueAtPlayhead, addTitle, duplicateSelected, nudgeSelected, redoEdit, removeSelected, seek, split, toggleMute, togglePlay, trimToPlayhead, undoEdit,
} from '../state/actions.ts';
import { getLength, getProject, useEditor } from '../state/store.ts';
import { zoomBy } from './zoom.ts';

export const SHORTCUTS: [keys: string, action: string][] = [
  ['Space', 'Play or pause'],
  ['S', 'Split at the playhead'],
  ['[  or  ]', 'Trim start or end to the playhead'],
  ['Delete', 'Delete the selection'],
  ['D', 'Duplicate the selected clip or text'],
  ['M', 'Mute the selected clip'],
  ['← or →', 'Move one frame'],
  ['Shift + ← or →', 'Move one second'],
  ['Alt + ← or →', 'Move the selected clip earlier or later'],
  ['Home or End', 'Go to the start or end'],
  ['C', 'Add a caption at the playhead'],
  ['T', 'Add text at the playhead'],
  ['+  −  0', 'Zoom in, zoom out, fit the timeline'],
  ['Ctrl + Z', 'Undo'],
  ['Ctrl + Shift + Z', 'Redo'],
  ['Ctrl + E', 'Export'],
];

function handle(event: KeyboardEvent): boolean {
  const { key, shiftKey, altKey } = event;
  const step = (by: number) => {
    if (altKey) nudgeSelected(by > 0 ? 1 : -1);
    else seek(useEditor.getState().playhead + by * (shiftKey ? 30 : 1));
  };
  if (event.ctrlKey || event.metaKey) {
    switch (key.toLowerCase()) {
      case 'z': shiftKey ? redoEdit() : undoEdit(); return true;
      case 'y': redoEdit(); return true;
      case 'e':
        if (getProject().clips.length) useEditor.setState({ dialog: 'export' });
        return true;
      default: return false;
    }
  }
  switch (key) {
    case ' ': if (!event.repeat) togglePlay(); return true;
    case 'ArrowLeft': step(-1); return true;
    case 'ArrowRight': step(1); return true;
    case 'Home': seek(0); return true;
    case 'End': seek(getLength()); return true;
    case 'Delete':
    case 'Backspace': removeSelected(); return true;
    case '[': trimToPlayhead('in'); return true;
    case ']': trimToPlayhead('out'); return true;
    case '+':
    case '=': zoomBy(1.4); return true;
    case '-': zoomBy(1 / 1.4); return true;
    case '0': useEditor.setState({ zoom: null }); return true;
    case '?': useEditor.setState({ dialog: 'shortcuts' }); return true;
  }
  if (altKey) return false;
  switch (key.toLowerCase()) {
    case 's': split(); return true;
    case 'c': addCueAtPlayhead(); return true;
    case 't': if (getLength()) addTitle(); return true;
    case 'd': duplicateSelected(); return true;
    case 'm': toggleMute(); return true;
  }
  return false;
}

export function useShortcuts() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // A control that used the key itself, such as arrows in a row of choices, has marked it.
      if (event.defaultPrevented) return;
      const target = event.target as HTMLElement;
      if (target.closest('textarea, select, dialog, input:not([type=checkbox], [type=range])')) return;
      if (target.matches('[type=range]') && /^(Arrow|Home|End|Page)/.test(event.key)) return;
      // Someone moving by keyboard expects Space to press the focused button.
      if (event.key === ' ' && target.matches('button:focus-visible, [type=checkbox]')) return;
      if (handle(event)) event.preventDefault();
    };
    // After a mouse click, a button would keep the focus and swallow Space. Keyboard clicks have no detail.
    const onClick = (event: MouseEvent) => {
      if (event.detail > 0) (event.target as Element).closest<HTMLElement>('button')?.blur();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('click', onClick);
    };
  }, []);
}
