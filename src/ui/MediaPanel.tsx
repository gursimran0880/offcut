import { useRef } from 'react';
import { formatBytes } from '../core/limits.ts';
import { shortTime } from '../core/time.ts';
import type { MediaAsset } from '../core/types.ts';
import { addToTimeline, importFiles, newProject, openSample, removeAsset } from '../state/actions.ts';
import { useEditor, useProject } from '../state/store.ts';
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

export function MediaPanel() {
  const assets = useProject((p) => p.assets);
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
        <Button variant="ghost" size="s" onClick={() => void newProject()}>
          New project
        </Button>
        <Button variant="ghost" size="s" onClick={() => void openSample()}>
          Open the sample
        </Button>
      </footer>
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
