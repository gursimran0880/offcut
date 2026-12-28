import type { Aspect } from '../core/types.ts';
import { finishEdit, redoEdit, setProjectField, undoEdit } from '../state/actions.ts';
import { useEditor, useProject } from '../state/store.ts';
import { Keyboard, Redo, Undo } from './icons.tsx';

const SHAPES: { value: Aspect; label: string; w: number; h: number }[] = [
  { value: 'landscape', label: 'Landscape', w: 16, h: 9 },
  { value: 'square', label: 'Square', w: 12, h: 12 },
  { value: 'vertical', label: 'Vertical', w: 9, h: 16 },
];

export function TopBar() {
  const name = useProject((p) => p.name);
  const aspect = useProject((p) => p.aspect);
  const fit = useProject((p) => p.fit);
  const empty = useProject((p) => p.clips.length === 0);
  const canUndo = useEditor((s) => s.history.past.length > 0);
  const canRedo = useEditor((s) => s.history.future.length > 0);
  const copying = Object.values(useEditor((s) => s.copying));
  const saveFailed = useEditor((s) => s.saveFailed);
  const saving = copying.length ? Math.min(...copying) : null;

  return (
    <header className="topbar">
      <div className="brand">
        <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" width="24" height="24" />
        <span>Offcut</span>
      </div>
      <input
        className="project-name"
        aria-label="Project name"
        value={name}
        maxLength={80}
        onChange={(event) => setProjectField('name', event.target.value)}
        onBlur={finishEdit}
        onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
      />
      <span className="saved">
        {saveFailed ? 'Not saved' : saving === null ? 'Saved on this device' : `Saving video ${Math.round(saving * 100)}%`}
      </span>
      <div className="group">
        <button className="icon" title="Undo (Ctrl+Z)" aria-label="Undo" disabled={!canUndo} onClick={undoEdit}>
          <Undo />
        </button>
        <button className="icon" title="Redo (Ctrl+Shift+Z)" aria-label="Redo" disabled={!canRedo} onClick={redoEdit}>
          <Redo />
        </button>
      </div>
      <div className="spacer" />
      <div className="segmented" role="radiogroup" aria-label="Video shape">
        {SHAPES.map(({ value, label, w, h }) => (
          <button key={value} role="radio" aria-checked={aspect === value} title={label} onClick={() => setProjectField('aspect', value)}>
            <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
              <rect x={9 - w / 2} y={9 - h / 2} width={w} height={h} rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <span>{label}</span>
          </button>
        ))}
      </div>
      <div className="segmented" role="radiogroup" aria-label="How the picture sits in the frame">
        <button role="radio" aria-checked={fit === 'contain'} title="Show the whole picture, with bars if needed" onClick={() => setProjectField('fit', 'contain')}>
          Fit
        </button>
        <button role="radio" aria-checked={fit === 'cover'} title="Fill the frame, cropping the edges if needed" onClick={() => setProjectField('fit', 'cover')}>
          Fill
        </button>
      </div>
      <button className="icon" title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts" onClick={() => useEditor.setState({ dialog: 'shortcuts' })}>
        <Keyboard />
      </button>
      <button className="primary" title="Export (Ctrl+E)" disabled={empty} onClick={() => useEditor.setState({ dialog: 'export' })}>
        Export
      </button>
    </header>
  );
}
