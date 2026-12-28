import { useEffect, useRef, useState } from 'react';
import { formatBytes } from '../core/limits.ts';
import { shortTime } from '../core/time.ts';
import type { MediaAsset } from '../core/types.ts';
import { addToTimeline, importFiles, newProject, openSample, removeAsset } from '../state/actions.ts';
import { notify, useEditor, useProject } from '../state/store.ts';
import { ConfirmDialog } from './Dialogs.tsx';
import { Plus, Trash } from './icons.tsx';

export function AddVideoButton() {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button className="primary" onClick={() => input.current!.click()}>
        Add video
      </button>
      <input
        ref={input}
        type="file"
        accept="video/*,.mkv,.mov"
        multiple
        hidden
        onChange={(event) => {
          void importFiles([...(event.target.files ?? [])]);
          event.target.value = '';
        }}
      />
    </>
  );
}

export function MediaPanel() {
  const assets = useProject((p) => p.assets);
  const [replacing, setReplacing] = useState<'sample' | 'new' | null>(null);
  const list = Object.values(assets);
  return (
    <div className="panel-body">
      <div className="panel-actions">
        <AddVideoButton />
      </div>
      <ul className="assets">
        {list.map((asset) => (
          <Asset key={asset.id} asset={asset} />
        ))}
      </ul>
      {!list.length && <p className="hint">Videos you add are listed here. You can also drop files anywhere in this window.</p>}
      <footer className="panel-footer">
        <button className="link" onClick={() => setReplacing('new')}>
          New project
        </button>
        <button className="link" onClick={() => setReplacing('sample')}>
          Open the sample
        </button>
      </footer>
      {replacing && (
        <ConfirmDialog
          title={replacing === 'new' ? 'Start a new project?' : 'Open the sample project?'}
          body="This replaces the project you have open and removes its videos from this browser. Your original files are not touched. This can’t be undone."
          action={replacing === 'new' ? 'Start new' : 'Open sample'}
          onClose={(yes) => {
            setReplacing(null);
            if (!yes) return;
            if (replacing === 'new') newProject();
            else void openSample().catch(() => notify('The sample could not be loaded. Check your connection.', 'error'));
          }}
        />
      )}
    </div>
  );
}

function Asset({ asset }: { asset: MediaAsset }) {
  const picture = useRef<HTMLCanvasElement>(null);
  const visuals = useEditor((s) => s.visuals[asset.id]);
  const copying = useEditor((s) => s.copying[asset.id]);
  const thumb = visuals?.thumbs[0];
  useEffect(() => {
    const canvas = picture.current;
    if (!canvas || !thumb) return;
    canvas.width = thumb.width;
    canvas.height = thumb.height;
    canvas.getContext('2d')!.drawImage(thumb, 0, 0);
  }, [thumb]);
  return (
    <li className="asset">
      <canvas ref={picture} aria-hidden="true" />
      <div className="asset-text">
        <strong title={asset.name}>{asset.name}</strong>
        <span>
          {shortTime(asset.frames)} · {asset.width}×{asset.height} · {formatBytes(asset.size)}
          {!asset.hasAudio && ' · no sound'}
        </span>
        {copying !== undefined && <progress value={copying} aria-label="Saving on this device" />}
      </div>
      <button className="icon" title="Add to the end of the timeline" aria-label={`Add ${asset.name} to the timeline`} onClick={() => addToTimeline(asset.id)}>
        <Plus />
      </button>
      <button className="icon" title="Remove from the project" aria-label={`Remove ${asset.name} from the project`} onClick={() => removeAsset(asset.id)}>
        <Trash />
      </button>
    </li>
  );
}
