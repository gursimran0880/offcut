import { useEffect, useMemo, useRef } from 'react';
import { placeCues, type PlacedCue } from '../core/captions.ts';
import { formatBytes } from '../core/limits.ts';
import { timecode } from '../core/time.ts';
import type { CaptionPosition } from '../core/types.ts';
import {
  addCueAtPlayhead, cancelCaptions, editCueText, finishEdit, generateCaptions, removeCue, seek, setCaptionStyle,
} from '../state/actions.ts';
import { useEditor, useProject } from '../state/store.ts';
import { Trash } from './icons.tsx';

export function CaptionPanel() {
  const clips = useProject((p) => p.clips);
  const cues = useProject((p) => p.cues);
  const style = useProject((p) => p.captionStyle);
  const placed = useMemo(() => placeCues(clips, cues), [clips, cues]);
  return (
    <div className="panel-body">
      <Generate hasCues={placed.length > 0} disabled={!clips.length} />
      {placed.length > 0 && (
        <div className="caption-style">
          <label className="check">
            <input type="checkbox" checked={style.visible} onChange={(e) => setCaptionStyle({ visible: e.target.checked })} />
            Show in video
          </label>
          <label>
            Position
            <select value={style.position} onChange={(e) => setCaptionStyle({ position: e.target.value as CaptionPosition })}>
              <option value="top">Top</option>
              <option value="middle">Middle</option>
              <option value="bottom">Bottom</option>
            </select>
          </label>
          <label>
            Size
            <input type="range" min="36" max="110" value={style.size} onChange={(e) => setCaptionStyle({ size: +e.target.value })} onPointerUp={finishEdit} onBlur={finishEdit} />
          </label>
        </div>
      )}
      <ol className="cues">
        {placed.map((cue) => (
          <CueRow key={cue.key} placed={cue} />
        ))}
      </ol>
      <button className="quiet" disabled={!clips.length} onClick={addCueAtPlayhead}>
        Add a caption at the playhead
      </button>
    </div>
  );
}

function Generate({ hasCues, disabled }: { hasCues: boolean; disabled: boolean }) {
  const job = useEditor((s) => s.captionJob);
  if (!job) {
    return (
      <div className="generate">
        <button className={hasCues ? 'quiet' : 'primary'} disabled={disabled} onClick={generateCaptions}>
          {hasCues ? 'Generate captions again' : 'Generate captions'}
        </button>
        <p className="hint">
          {hasCues
            ? 'This replaces the captions on your timeline. You can undo it.'
            : 'English speech only. The first time, this downloads about 60 MB: a speech model and the code to run it. Both then stay on your device.'}
        </p>
      </div>
    );
  }
  const model = job.stage === 'model';
  const value = model ? (job.total ? job.loaded / job.total : undefined) : job.fraction || undefined;
  return (
    <div className="generate" role="status">
      <div className="row">
        <span>{model ? 'Getting the speech model' : 'Listening to your video'}</span>
        <span className="dim">
          {model ? (job.total ? `${formatBytes(job.loaded)} of ${formatBytes(job.total)}` : '') : `${Math.round(job.fraction * 100)}%`}
        </span>
      </div>
      <progress value={value} aria-label={model ? 'Model download' : 'Transcription'} />
      <button className="quiet" onClick={cancelCaptions}>
        Cancel
      </button>
    </div>
  );
}

function CueRow({ placed }: { placed: PlacedCue }) {
  const { cue, from, to, text } = placed;
  const row = useRef<HTMLLIElement>(null);
  const selected = useEditor((s) => s.selection?.type === 'cue' && s.selection.id === cue.id);
  const active = useEditor((s) => s.playhead >= from && s.playhead < to);
  useEffect(() => {
    if (selected || active) row.current?.scrollIntoView({ block: 'nearest' });
  }, [selected, active]);
  return (
    <li ref={row} className="cue" data-selected={selected} data-active={active}>
      <button className="cue-time" title="Go to this caption" onClick={() => seek(from)}>
        {timecode(from)}
      </button>
      <textarea
        aria-label={`Caption at ${timecode(from)}`}
        rows={1}
        value={text}
        onFocus={() => {
          useEditor.setState({ selection: { type: 'cue', id: cue.id } });
          if (!active) seek(from);
        }}
        onChange={(event) => editCueText(cue.id, event.target.value)}
        onBlur={finishEdit}
      />
      <button className="icon" title="Delete this caption" aria-label={`Delete caption at ${timecode(from)}`} onClick={() => removeCue(cue.id)}>
        <Trash />
      </button>
    </li>
  );
}
