import type { ComponentType } from 'react';
import type { EditorState } from '../state/store.ts';
import { useEditor } from '../state/store.ts';
import { AudioPanel } from './AudioPanel.tsx';
import { CaptionPanel } from './CaptionPanel.tsx';
import { FilterPanel } from './FilterPanel.tsx';
import { Audio, Captions, Filters, Keyboard, Media, Text } from './icons.tsx';
import { Tabs } from './kit/index.ts';
import { MediaPanel } from './MediaPanel.tsx';
import { TextPanel } from './TextPanel.tsx';

type PanelId = EditorState['panel'];

/** The icon rail, top to bottom. */
const PANELS: readonly { id: PanelId; label: string; icon: ComponentType; Panel: ComponentType }[] = [
  { id: 'media', label: 'Media', icon: Media, Panel: MediaPanel },
  { id: 'captions', label: 'Captions', icon: Captions, Panel: CaptionPanel },
  { id: 'text', label: 'Text', icon: Text, Panel: TextPanel },
  { id: 'audio', label: 'Audio', icon: Audio, Panel: AudioPanel },
  { id: 'filters', label: 'Filters', icon: Filters, Panel: FilterPanel },
];

const tabs = PANELS.map(({ id, label, icon }) => ({ value: id, label, icon }));

export function Rail() {
  const panel = useEditor((s) => s.panel);
  return (
    <nav className="rail" aria-label="Panels">
      <Tabs label="Panels" variant="rail" value={panel} items={tabs} controls="panel" onChange={(id) => useEditor.setState({ panel: id })} />
      <button type="button" className="rail-button" aria-label="Keyboard shortcuts" aria-keyshortcuts="?" onClick={() => useEditor.setState({ dialog: 'shortcuts' })}>
        <Keyboard />
        <span>Shortcuts</span>
      </button>
    </nav>
  );
}

export function Panel() {
  const panel = useEditor((s) => s.panel);
  const { label, Panel: Body } = PANELS.find((entry) => entry.id === panel)!;
  return (
    <aside className="panel" id="panel" role="tabpanel" aria-label={label}>
      <h2 className="panel-title">{label}</h2>
      <Body />
    </aside>
  );
}
