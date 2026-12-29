import { useEffect, useMemo, useRef, useState } from 'react';
import { placeCues, type PlacedCue } from '../core/captions.ts';
import { inUse } from '../core/words.ts';
import { formatBytes } from '../core/limits.ts';
import { timecode } from '../core/time.ts';
import type { CaptionPosition, CaptionPreset } from '../core/types.ts';
import {
  addCueAtPlayhead, cancelCaptions, downloadSubtitles, editCueText, finishEdit, generateCaptions, removeCue, seek, setCaptionStyle,
} from '../state/actions.ts';
import { addFix, forgetFix, learnFrom, useMemory } from '../state/memory.ts';
import { useEditor, useProject, type CaptionJob } from '../state/store.ts';
import { Captions, Plus, Trash } from './icons.tsx';
import { Button, EmptyState, Field, IconButton, PresetGrid, PresetTile, Segmented, Slider, Switch, Tabs, type SegmentedOption, type TabItem } from './kit/index.ts';

const POSITIONS: readonly SegmentedOption<CaptionPosition>[] = [
  { value: 'top', label: 'Top' },
  { value: 'middle', label: 'Middle' },
  { value: 'bottom', label: 'Bottom' },
];

const PRESETS: readonly [CaptionPreset, string][] = [
  ['outline', 'Outline'],
  ['box', 'Box'],
  ['highlight', 'Word by word'],
];

type View = 'list' | 'style' | 'words';
const VIEWS: readonly TabItem<View>[] = [
  { value: 'list', label: 'List' },
  { value: 'style', label: 'Style' },
  { value: 'words', label: 'Words' },
];

export function CaptionPanel() {
  const clips = useProject((p) => p.clips);
  const cues = useProject((p) => p.cues);
  const job = useEditor((s) => s.captionJob);
  const [view, setView] = useState<View>('list');
  const placed = useMemo(() => placeCues(clips, cues), [clips, cues]);
  const addButton = (
    <Button wide icon={Plus} hint="Add a caption at the playhead" shortcut="C" disabled={!clips.length} onClick={addCueAtPlayhead}>
      Add a caption
    </Button>
  );
  if (!placed.length) {
    return (
      <div className="panel-body">
        {job ? <Progress job={job} /> : <FirstCaptions disabled={!clips.length} />}
        {addButton}
      </div>
    );
  }
  return (
    <div className="panel-body">
      <Tabs label="Caption views" value={view} items={VIEWS} controls="caption-view" onChange={setView} />
      {job && <Progress job={job} />}
      <div id="caption-view" className="caption-view" role="tabpanel" aria-label={VIEWS.find(({ value }) => value === view)!.label}>
        {view === 'style' ? (
          <Style />
        ) : view === 'words' ? (
          <Words />
        ) : (
          <ol className="cues">
            {placed.map((cue) => (
              <CueRow key={cue.key} placed={cue} />
            ))}
          </ol>
        )}
      </div>
      {view === 'list' && (
        <div className="panel-end">
          {addButton}
          {!job && (
            <Button wide variant="ghost" hint="This replaces the captions on your timeline. You can undo it." onClick={generateCaptions}>
              Generate captions again
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function Style() {
  const style = useProject((p) => p.captionStyle);
  return (
    <div className="controls">
      <PresetGrid label="Caption style">
        {PRESETS.map(([preset, name]) => (
          <PresetTile key={preset} name={name} selected={(style.preset ?? 'outline') === preset} onSelect={() => setCaptionStyle({ preset })}>
            <span className="caption-sample" data-style={preset}>
              <span>
                Say <b>it</b>
              </span>
            </span>
          </PresetTile>
        ))}
      </PresetGrid>
      <Switch label="Show in video" checked={style.visible} onChange={(visible) => setCaptionStyle({ visible })} />
      <Field label="Position" inline group>
        <Segmented label="Position" value={style.position} options={POSITIONS} onChange={(position) => setCaptionStyle({ position })} />
      </Field>
      <Slider label="Size" min={36} max={110} initial={64} value={style.size} onChange={(size) => setCaptionStyle({ size })} onCommit={finishEdit} />
      <Field label="Subtitle file" hint="For YouTube and video players that show their own captions." inline group>
        <div className="button-row">
          <Button size="s" onClick={() => downloadSubtitles('srt')}>
            SRT
          </Button>
          <Button size="s" onClick={() => downloadSubtitles('vtt')}>
            VTT
          </Button>
        </div>
      </Field>
    </div>
  );
}

/** Names and words the speech model keeps getting wrong. */
function Words() {
  const fixes = inUse(useMemory((m) => m.fixes));
  const [heard, setHeard] = useState('');
  const [write, setWrite] = useState('');
  return (
    <div className="controls">
      <p className="hint">Useful for names. Offcut corrects these the next time it generates captions. It also learns a word when you correct it twice.</p>
      <form
        className="word-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!heard.trim() || !write.trim()) return;
          addFix(heard, write);
          setHeard('');
          setWrite('');
        }}
      >
        <label>
          It hears
          <input value={heard} maxLength={60} autoComplete="off" onChange={(event) => setHeard(event.target.value)} />
        </label>
        <label>
          Write
          <input value={write} maxLength={60} autoComplete="off" onChange={(event) => setWrite(event.target.value)} />
        </label>
        <button type="submit" className="button" data-variant="secondary" data-size="m" disabled={!heard.trim() || !write.trim()}>
          <Plus />
          Add word
        </button>
      </form>
      {fixes.length > 0 && (
        <ul className="words">
          {fixes.map((fix) => (
            <li key={fix.heard}>
              <span>
                <s>{fix.heard}</s> <strong>{fix.write}</strong>
              </span>
              <IconButton label={`Forget ${fix.write}`} hint="Stop correcting this word" icon={Trash} size="s" onClick={() => forgetFix(fix.heard)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const FirstCaptions = ({ disabled }: { disabled: boolean }) => (
  <EmptyState
    title="No captions yet"
    icon={Captions}
    action={
      <Button variant="primary" disabled={disabled} onClick={generateCaptions}>
        Generate captions
      </Button>
    }
  >
    English speech only. The first time, this downloads about 60 MB: a speech model and the code to run it. Both then stay on your device.
  </EmptyState>
);

function Progress({ job }: { job: CaptionJob }) {
  const model = job.stage === 'model';
  const value = model ? (job.total ? job.loaded / job.total : undefined) : job.fraction || undefined;
  return (
    <div className="working" role="status">
      <div className="row">
        <span>{model ? 'Getting the speech model' : 'Listening to your video'}</span>
        <span className="dim">
          {model ? (job.total ? `${formatBytes(job.loaded)} of ${formatBytes(job.total)}` : '') : `${Math.round(job.fraction * 100)}%`}
        </span>
      </div>
      <progress value={value} aria-label={model ? 'Model download' : 'Transcription'} />
      <Button size="s" onClick={cancelCaptions}>
        Cancel
      </Button>
    </div>
  );
}

function CueRow({ placed }: { placed: PlacedCue }) {
  const { cue, from, to, text } = placed;
  const row = useRef<HTMLLIElement>(null);
  /** The recognised wording, while someone is correcting it. */
  const heard = useRef<string | null>(null);
  const selected = useEditor((s) => s.selection?.type === 'cue' && s.selection.id === cue.id);
  const active = useEditor((s) => s.playhead >= from && s.playhead < to);
  useEffect(() => {
    if (selected || active) row.current?.scrollIntoView({ block: 'nearest' });
  }, [selected, active]);
  return (
    <li ref={row} className="cue" data-selected={selected} data-active={active}>
      <button type="button" className="cue-time" title="Go to this caption" onClick={() => seek(from)}>
        {timecode(from)}
      </button>
      <textarea
        aria-label={`Caption at ${timecode(from)}`}
        rows={1}
        value={text}
        onFocus={() => {
          heard.current = cue.words && text === cue.text ? text : null;
          useEditor.setState({ selection: { type: 'cue', id: cue.id } });
          if (!active) seek(from);
        }}
        onChange={(event) => editCueText(cue.id, event.target.value)}
        onBlur={() => {
          finishEdit();
          if (heard.current !== null) learnFrom(heard.current, text);
          heard.current = null;
        }}
      />
      <IconButton label={`Delete caption at ${timecode(from)}`} hint="Delete this caption" icon={Trash} size="s" onClick={() => removeCue(cue.id)} />
    </li>
  );
}
