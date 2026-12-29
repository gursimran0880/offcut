import { clipLength, type PlacedClip } from '../core/timeline.ts';
import { duplicateSelected, nudgeSelected, removeSelected, split, toggleMute, trimToPlayhead } from '../state/actions.ts';
import { useEditor } from '../state/store.ts';
import { Copy, Earlier, Later, Muted, Split, Trash, TrimEnd, TrimStart } from './icons.tsx';
import type { MenuItems } from './kit/index.ts';

/** What can be done to a clip, for its right-click menu and the inspector. */
export function clipMenu({ clip, index, start }: PlacedClip, count: number): MenuItems {
  const { playhead } = useEditor.getState();
  const within = playhead > start && playhead < start + clipLength(clip);
  const select = () => useEditor.setState({ selection: { type: 'clip', id: clip.id } });
  const onClip = (action: () => void) => () => {
    select();
    action();
  };
  return [
    { label: 'Split at the playhead', icon: Split, shortcut: 'S', disabled: !within, onSelect: split },
    { label: 'Trim start to the playhead', icon: TrimStart, shortcut: '[', disabled: !within, onSelect: () => trimToPlayhead('in') },
    { label: 'Trim end to the playhead', icon: TrimEnd, shortcut: ']', disabled: !within, onSelect: () => trimToPlayhead('out') },
    null,
    { label: 'Duplicate', icon: Copy, shortcut: 'D', onSelect: onClip(duplicateSelected) },
    { label: clip.volume === 0 ? 'Turn the sound on' : 'Mute', icon: Muted, shortcut: 'M', onSelect: onClip(toggleMute) },
    null,
    { label: 'Move earlier', icon: Earlier, shortcut: 'Alt + ←', disabled: index === 0, onSelect: onClip(() => nudgeSelected(-1)) },
    { label: 'Move later', icon: Later, shortcut: 'Alt + →', disabled: index === count - 1, onSelect: onClip(() => nudgeSelected(1)) },
    null,
    { label: 'Delete', icon: Trash, shortcut: 'Delete', danger: true, onSelect: onClip(removeSelected) },
  ];
}
