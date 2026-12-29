import { useEffect, useState } from 'react';
import { importFiles } from '../state/actions.ts';
import { dismiss, notify, useEditor } from '../state/store.ts';
import { ClipControls } from './ClipControls.tsx';
import { FileQuestionDialog, ShortcutsDialog } from './Dialogs.tsx';
import { ExportDialog } from './ExportDialog.tsx';
import { Close, Warning } from './icons.tsx';
import { Inspector } from './Inspector.tsx';
import { IconButton } from './kit/index.ts';
import { Panel, Rail } from './panels.tsx';
import { ProjectsDialog } from './ProjectsDialog.tsx';
import { useShortcuts } from './shortcuts.ts';
import { Stage } from './Stage.tsx';
import { Timeline } from './Timeline.tsx';
import { TopBar } from './TopBar.tsx';

export function App({ untested, loading }: { untested: boolean; loading: Promise<void> }) {
  const [ready, setReady] = useState(false);
  const [dropping, setDropping] = useState(false);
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
      <Rail />
      <Panel />
      <Stage ready={ready} />
      <Inspector>
        <ClipControls />
      </Inspector>
      <Timeline />
      {dropping && (
        <div className="dropzone glow">
          <span>Drop to add to the timeline</span>
        </div>
      )}
      {dialog === 'export' && <ExportDialog />}
      {dialog === 'shortcuts' && <ShortcutsDialog />}
      {dialog === 'projects' && <ProjectsDialog />}
      {question && <FileQuestionDialog question={question} />}
      <div className="notices" role="status">
        {saveFailed && (
          <div className="notice error">
            <Warning />
            <span>Your browser is refusing to save this project. Export your video before closing this tab.</span>
          </div>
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
      {notice.tone === 'error' && <Warning />}
      <span>{notice.text}</span>
      <IconButton label="Dismiss" icon={Close} size="s" onClick={() => dismiss(notice.id)} />
    </div>
  ));
}
