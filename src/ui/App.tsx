import { useEffect, useState } from 'react';
import { importFiles } from '../state/actions.ts';
import { dismiss, notify, useEditor } from '../state/store.ts';
import { CaptionPanel } from './CaptionPanel.tsx';
import { FileQuestionDialog, ShortcutsDialog } from './Dialogs.tsx';
import { ExportDialog } from './ExportDialog.tsx';
import { Close } from './icons.tsx';
import { MediaPanel } from './MediaPanel.tsx';
import { useShortcuts } from './shortcuts.ts';
import { Stage } from './Stage.tsx';
import { Timeline } from './Timeline.tsx';
import { TopBar } from './TopBar.tsx';

export function App({ untested, loading }: { untested: boolean; loading: Promise<void> }) {
  const [ready, setReady] = useState(false);
  const [dropping, setDropping] = useState(false);
  const panel = useEditor((s) => s.panel);
  const dialog = useEditor((s) => s.dialog);
  const question = useEditor((s) => s.question);
  const saveFailed = useEditor((s) => s.saveFailed);
  useShortcuts();

  useEffect(() => {
    void loading.then(() => setReady(true));
    if (untested) notify('Offcut has only been tested in Chrome and Edge on a computer. Things may misbehave here.');
  }, [loading, untested]);

  return (
    <div
      className="app"
      data-ready={ready}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        setDropping(true);
      }}
      onDragLeave={(event) => event.currentTarget.contains(event.relatedTarget as Node | null) || setDropping(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDropping(false);
        void importFiles([...event.dataTransfer.files]);
      }}
    >
      <TopBar />
      <aside className="panel" aria-label="Media and captions">
        <div className="tabs" role="tablist">
          {(['media', 'captions'] as const).map((name) => (
            <button key={name} role="tab" aria-selected={panel === name} onClick={() => useEditor.setState({ panel: name })}>
              {name === 'media' ? 'Media' : 'Captions'}
            </button>
          ))}
        </div>
        {panel === 'media' ? <MediaPanel /> : <CaptionPanel />}
      </aside>
      <Stage />
      <Timeline />
      {dropping && <div className="dropzone">Drop to add to the timeline</div>}
      {dialog === 'export' && <ExportDialog />}
      {dialog === 'shortcuts' && <ShortcutsDialog />}
      {question && <FileQuestionDialog question={question} />}
      <div className="notices" role="status">
        {saveFailed && (
          <div className="notice error">Your browser is refusing to save this project. Export your video before closing this tab.</div>
        )}
        <Notices />
      </div>
    </div>
  );
}

function Notices() {
  const notices = useEditor((s) => s.notices);
  return notices.map((notice) => (
    <div key={notice.id} className={`notice ${notice.tone}`}>
      <span>{notice.text}</span>
      <button className="icon" aria-label="Dismiss" onClick={() => dismiss(notice.id)}>
        <Close />
      </button>
    </div>
  ));
}
