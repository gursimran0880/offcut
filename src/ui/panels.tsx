import type { ComponentType } from 'react';
import type { EditorState } from '../state/store.ts';
import { useEditor } from '../state/store.ts';
import { CaptionPanel } from './CaptionPanel.tsx';
import { Audio, Captions, Filters, Keyboard, Media, Text } from './icons.tsx';
import { Tabs } from './kit/index.ts';
import { MediaPanel } from './MediaPanel.tsx';

type PanelId = EditorState['panel'];

interface PanelEntry {
  id: PanelId | 'text' | 'audio' | 'filters';
  label: string;
  icon: ComponentType;
  /** Left out until the feature exists. An entry without one is not shown. */
  Panel?: ComponentType;
}

/** The icon rail, top to bottom. To switch on a panel, add its id to the store and its component here. */
const PANELS: readonly PanelEntry[] = [
  { id: 'media', label: 'Media', icon: Media, Panel: MediaPanel },
  { id: 'captions', label: 'Captions', icon: Captions, Panel: CaptionPanel },
  { id: 'text', label: 'Text', icon: Text },
  { id: 'audio', label: 'Audio', icon: Audio },
  { id: 'filters', label: 'Filters', icon: Filters },
];

const shown = PANELS.filter((entry): entry is PanelEntry & { id: PanelId; Panel: ComponentType } => entry.Panel !== undefined);
const tabs = shown.map(({ id, label, icon }) => ({ value: id, label, icon }));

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
  const { label, Panel: Body } = shown.find((entry) => entry.id === panel) ?? shown[0]!;
  return (
    <aside className="panel" id="panel" role="tabpanel" aria-label={label}>
      <h2 className="panel-title">{label}</h2>
      <Body />
    </aside>
  );
}
