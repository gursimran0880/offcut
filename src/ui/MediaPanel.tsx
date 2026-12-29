import { useRef, useState } from 'react';
import { formatBytes } from '../core/limits.ts';
import { shortTime } from '../core/time.ts';
import type { MediaAsset } from '../core/types.ts';
import { addToTimeline, importFiles, newProject, openSample, removeAsset } from '../state/actions.ts';
import { getProject, notify, useEditor, useProject } from '../state/store.ts';
import { ConfirmDialog } from './Dialogs.tsx';
import { Audio, Media, Plus, Trash } from './icons.tsx';
import { Button, EmptyState, IconButton, type ControlSize } from './kit/index.ts';
import { Still } from './Still.tsx';

export function AddVideoButton({ size, wide }: { size?: ControlSize; wide?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  // Amber is kept for the start screen. Once there is a video, Export is the main action.
  return (
    <>
      <Button variant={size === 'l' ? 'primary' : 'secondary'} size={size} wide={wide} icon={Plus} onClick={() => input.current!.click()}>
        {size === 'l' ? 'Add video' : 'Add video or sound'}
      </Button>
      <input
        ref={input}
        type="file"
        accept="video/*,audio/*,.mkv,.mov"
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

const loadSample = () => void openSample().catch(() => notify('The sample could not be loaded. Check your connection.', 'error'));

const REPLACE = {
  new: { title: 'Start a new project?', action: 'Start new', run: newProject },
  sample: { title: 'Open the sample project?', action: 'Open sample', run: loadSample },
};

function ReplaceDialog({ kind, onClose }: { kind: keyof typeof REPLACE; onClose(): void }) {
  const { title, action, run } = REPLACE[kind];
  return (
    <ConfirmDialog
      title={title}
      body="This replaces the project you have open and removes its videos from this browser. Your original files are not touched. This can’t be undone."
      action={action}
      onClose={(yes) => {
        onClose();
        if (yes) run();
      }}
    />
  );
}

/** Asks first, unless there is nothing to lose. */
export function OpenSampleButton() {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button size="l" onClick={() => (Object.keys(getProject().assets).length ? setAsking(true) : loadSample())}>
        Open the sample
      </Button>
      {asking && <ReplaceDialog kind="sample" onClose={() => setAsking(false)} />}
    </>
  );
}

export function MediaPanel() {
  const assets = useProject((p) => p.assets);
  const [replacing, setReplacing] = useState<keyof typeof REPLACE | null>(null);
  const list = Object.values(assets);
  return (
    <div className="panel-body">
      <AddVideoButton wide />
      {list.length ? (
        <ul className="assets">
          {list.map((asset) => (
            <Asset key={asset.id} asset={asset} />
          ))}
        </ul>
      ) : (
        <EmptyState title="No videos yet" icon={Media}>
          Videos you add are listed here. You can also drop files anywhere in this window.
        </EmptyState>
      )}
      <footer className="panel-footer">
        <Button variant="ghost" size="s" onClick={() => setReplacing('new')}>
          New project
        </Button>
        <Button variant="ghost" size="s" onClick={() => setReplacing('sample')}>
          Open the sample
        </Button>
      </footer>
      {replacing && <ReplaceDialog kind={replacing} onClose={() => setReplacing(null)} />}
    </div>
  );
}

function Asset({ asset }: { asset: MediaAsset }) {
  const copying = useEditor((s) => s.copying[asset.id]);
  return (
    <li className="asset">
      <div className="asset-picture">
        {asset.kind === 'audio' ? <Audio /> : <Still assetId={asset.id} frame={0} />}
        <span className="chip">{shortTime(asset.frames)}</span>
      </div>
      <div className="asset-text">
        <strong title={asset.name}>{asset.name}</strong>
        <span>
          {asset.kind === 'audio' ? 'Sound' : `${asset.width}×${asset.height}${asset.hasAudio ? '' : ', no sound'}`}
        </span>
        <span>{formatBytes(asset.size)}</span>
        {copying !== undefined && <progress value={copying} aria-label="Saving on this device" />}
      </div>
      <div className="asset-actions">
        <IconButton label={`Add ${asset.name} to the timeline`} hint={asset.kind === 'audio' ? 'Use as the music' : 'Add to the end of the timeline'} icon={Plus} size="s" onClick={() => addToTimeline(asset.id)} />
        <IconButton label={`Remove ${asset.name} from the project`} hint="Remove from the project" icon={Trash} size="s" onClick={() => removeAsset(asset.id)} />
      </div>
    </li>
  );
}
