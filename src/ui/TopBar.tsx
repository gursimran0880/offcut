import { finishEdit, redoEdit, setProjectField, undoEdit } from '../state/actions.ts';
import { useEditor, useProject } from '../state/store.ts';
import { Check, Device, Export, Folder, Redo, Undo, Warning } from './icons.tsx';
import { Button, IconButton } from './kit/index.ts';
import { Logo } from './Logo.tsx';

export function TopBar() {
  const name = useProject((p) => p.name);
  const empty = useProject((p) => p.clips.length === 0);
  const canUndo = useEditor((s) => s.history.past.length > 0);
  const canRedo = useEditor((s) => s.history.future.length > 0);
  return (
    <header className="topbar">
      <div className="brand">
        <Logo size={26} />
        <Button variant="ghost" icon={Folder} onClick={() => useEditor.setState({ dialog: 'projects' })}>
          Projects
        </Button>
      </div>
      <div className="history">
        <IconButton label="Undo" icon={Undo} shortcut="Ctrl + Z" disabled={!canUndo} onClick={undoEdit} />
        <IconButton label="Redo" icon={Redo} shortcut="Ctrl + Shift + Z" disabled={!canRedo} onClick={redoEdit} />
      </div>
      <div className="project">
        <input
          className="project-name"
          aria-label="Project name"
          value={name}
          maxLength={80}
          spellCheck={false}
          onChange={(event) => setProjectField('name', event.target.value)}
          onBlur={finishEdit}
          onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
        />
        <SaveState />
      </div>
      <Button variant="primary" icon={Export} shortcut="Ctrl + E" disabled={empty} onClick={() => useEditor.setState({ dialog: 'export' })}>
        Export
      </Button>
    </header>
  );
}

function SaveState() {
  const copying = Object.values(useEditor((s) => s.copying));
  const saveFailed = useEditor((s) => s.saveFailed);
  if (saveFailed) {
    return (
      <span className="saved" data-state="failed">
        <Warning /> Not saved
      </span>
    );
  }
  if (copying.length) {
    return (
      <span className="saved">
        <Device /> Saving video {Math.round(Math.min(...copying) * 100)}%
      </span>
    );
  }
  return (
    <span className="saved">
      <Check /> Saved on this device
    </span>
  );
}
