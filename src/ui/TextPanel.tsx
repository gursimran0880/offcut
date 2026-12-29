import { titlesAt } from '../core/titles.ts';
import { timecode } from '../core/time.ts';
import type { Title, TitleStyle } from '../core/types.ts';
import { addTitle, finishEdit, removeTitle, seek, setTitle } from '../state/actions.ts';
import { rememberColor, useMemory } from '../state/memory.ts';
import { getProject, useEditor, useProject } from '../state/store.ts';
import { Trash } from './icons.tsx';
import { Field, IconButton, PresetGrid, PresetTile, Section, Segmented, Slider } from './kit/index.ts';

type Preset = Pick<Title, 'text' | 'style' | 'size' | 'color' | 'x' | 'y'>;

const PRESETS: readonly [name: string, preset: Preset][] = [
  ['Title', { text: 'Your title', style: 'bold', size: 150, color: '#ffffff', x: 0.5, y: 0.45 }],
  ['Label', { text: 'Your label', style: 'box', size: 72, color: '#d9a652', x: 0.5, y: 0.15 }],
  ['Name', { text: 'Name here', style: 'lower', size: 70, color: '#ffffff', x: 0.25, y: 0.8 }],
  ['Simple', { text: 'Your text', style: 'plain', size: 80, color: '#eef1d6', x: 0.5, y: 0.5 }],
];

const STYLES: readonly { value: TitleStyle; label: string }[] = [
  { value: 'plain', label: 'Plain' },
  { value: 'bold', label: 'Bold' },
  { value: 'box', label: 'Box' },
  { value: 'lower', label: 'Bar' },
];

export function TextPanel() {
  const titles = useProject((p) => p.titles);
  const empty = useProject((p) => p.clips.length === 0);
  const sorted = titles?.toSorted((a, b) => a.from - b.from) ?? [];
  return (
    <div className="panel-body">
      <PresetGrid label="Add text at the playhead">
        {PRESETS.map(([name, preset]) => (
          <PresetTile key={name} name={name} selected={false} disabled={empty} onSelect={() => addTitle(preset)}>
            <span className="title-sample" data-style={preset.style}>
              {name}
            </span>
          </PresetTile>
        ))}
      </PresetGrid>
      {sorted.length ? (
        <ol className="cues">
          {sorted.map((title) => (
            <TitleRow key={title.id} title={title} />
          ))}
        </ol>
      ) : (
        <p className="hint">{empty ? 'Add a video first, then choose a style to put text on it.' : 'Choose a style to add text at the playhead. Drag it on the picture to move it.'}</p>
      )}
    </div>
  );
}

function TitleRow({ title }: { title: Title }) {
  const { id, from, to, text } = title;
  const selected = useEditor((s) => s.selection?.type === 'title' && s.selection.id === id);
  const active = useEditor((s) => s.playhead >= from && s.playhead < to);
  return (
    <li className="cue" data-selected={selected} data-active={active}>
      <button type="button" className="cue-time" title="Go to this text" onClick={() => showTitle(title)}>
        {timecode(from)}
      </button>
      <textarea
        aria-label={`Text at ${timecode(from)}`} rows={1} value={text} onFocus={() => showTitle(title)}
        onChange={(event) => setTitle(id, { text: event.target.value })} onBlur={finishEdit}
      />
      <IconButton label={`Delete text at ${timecode(from)}`} hint="Delete this text" icon={Trash} size="s" onClick={() => removeTitle(id)} />
    </li>
  );
}

/** Selects a title and, if it is not on screen, moves to where it is fully shown. */
export function showTitle(title: Title) {
  useEditor.setState({ selection: { type: 'title', id: title.id } });
  const visible = titlesAt(getProject().titles, useEditor.getState().playhead).some(({ id }) => id === title.id);
  if (!visible) seek(Math.min(title.from + 9, title.to - 1));
}

const percent = (value: number) => `${Math.round(value * 100)}%`;

/** White, then the app's own amber and cream. */
const COLORS = ['#ffffff', '#d9a652', '#eef1d6'];

/** The usual colours, then the ones this person has chosen before. */
function Colors({ value, onChange }: { value: string; onChange(color: string): void }) {
  const mine = useMemory((m) => m.colors);
  return (
    <div className="colors" role="group" aria-label="Recent colours">
      {[...COLORS, ...mine].map((color) => (
        <button key={color} type="button" aria-label={`Use ${color}`} title={color} aria-pressed={color === value} onClick={() => onChange(color)}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <circle cx="10" cy="10" r="9.5" fill={color} />
          </svg>
        </button>
      ))}
    </div>
  );
}

/** For the inspector. */
export function TitleControls({ title }: { title: Title }) {
  const change = (more: Partial<Preset>) => setTitle(title.id, more);
  return (
    <>
      <Section title="Text style">
        <div className="controls">
          <Segmented
            wide label="Text style" value={title.style} options={STYLES}
            onChange={(style) => {
              change({ style });
              finishEdit();
            }}
          />
          <Slider label="Size" min={30} max={300} value={title.size} onChange={(size) => change({ size })} onCommit={finishEdit} />
          <Field label="Colour" inline>
            <input
              type="color" className="swatch" value={title.color} onChange={(event) => change({ color: event.target.value })}
              onBlur={() => {
                finishEdit();
                if (!COLORS.includes(title.color)) rememberColor(title.color);
              }}
            />
          </Field>
          <Colors
            value={title.color}
            onChange={(color) => {
              change({ color });
              finishEdit();
            }}
          />
        </div>
      </Section>
      <Section title="Place">
        <div className="controls">
          <Slider label="Left and right" min={0} max={1} step={0.01} initial={0.5} value={title.x} format={percent} onChange={(x) => change({ x })} onCommit={finishEdit} />
          <Slider label="Up and down" min={0} max={1} step={0.01} initial={0.5} value={title.y} format={percent} onChange={(y) => change({ y })} onCommit={finishEdit} />
          <p className="hint">You can also drag the text on the picture.</p>
        </div>
      </Section>
    </>
  );
}
