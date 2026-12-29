import { useRef } from 'react';
import { shortTime } from '../core/time.ts';
import { FPS, type MediaAsset, type Music } from '../core/types.ts';
import { finishEdit, importFiles, removeMusic, setMusic, setMusicTrack } from '../state/actions.ts';
import { useProject } from '../state/store.ts';
import { Audio, Plus, Trash } from './icons.tsx';
import { Button, EmptyState, IconButton, Slider, Switch } from './kit/index.ts';

const MAX_FADE = 5 * FPS;
const percent = (value: number) => `${Math.round(value * 100)}%`;
const seconds = (frames: number) => `${(frames / FPS).toFixed(1)} s`;

export function AudioPanel() {
  const music = useProject((p) => p.music);
  const assets = useProject((p) => p.assets);
  const input = useRef<HTMLInputElement>(null);
  const others = Object.values(assets).filter((asset) => asset.kind === 'audio' && asset.id !== music?.assetId);
  const track = music && assets[music.assetId];
  return (
    <div className="panel-body">
      <Button wide icon={Plus} onClick={() => input.current!.click()}>
        {track ? 'Choose other music' : 'Add music'}
      </Button>
      <input
        ref={input} type="file" accept="audio/*" hidden aria-label="Music file"
        onChange={(event) => {
          void importFiles([...(event.target.files ?? [])]);
          event.target.value = '';
        }}
      />
      {track ? (
        <MusicControls music={music} track={track} />
      ) : (
        <EmptyState title="No music yet" icon={Audio}>
          Add an MP3, M4A or WAV file. It plays under your video and gets quieter when the clips have sound.
        </EmptyState>
      )}
      {others.length > 0 && (
        <ul className="assets">
          {others.map((asset) => (
            <li key={asset.id} className="sound-row">
              <span title={asset.name}>{asset.name}</span>
              <Button size="s" onClick={() => setMusicTrack(asset.id)}>
                Use
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function MusicControls({ music, track }: { music: Music; track: MediaAsset }) {
  const once = (change: Partial<Music>) => {
    setMusic(change);
    finishEdit();
  };
  return (
    <div className="controls">
      <div className="sound-row">
        <span title={track.name}>{track.name}</span>
        <span className="dim">{shortTime(track.frames)}</span>
        <IconButton label="Remove the music" icon={Trash} size="s" onClick={removeMusic} />
      </div>
      <Slider label="Volume" min={0} max={1.5} step={0.05} initial={0.6} value={music.volume} format={percent} onChange={(volume) => setMusic({ volume })} onCommit={finishEdit} />
      <Switch label="Quieter under other sound" checked={music.duck} onChange={(duck) => once({ duck })} />
      <Switch label="Repeat to the end" checked={music.loop} onChange={(loop) => once({ loop })} />
      <Slider label="Fade in" min={0} max={MAX_FADE} step={3} initial={15} value={music.fadeIn} format={seconds} onChange={(fadeIn) => setMusic({ fadeIn })} onCommit={finishEdit} />
      <Slider label="Fade out" min={0} max={MAX_FADE} step={3} initial={60} value={music.fadeOut} format={seconds} onChange={(fadeOut) => setMusic({ fadeOut })} onCommit={finishEdit} />
      <Slider label="Skip the beginning" min={0} max={Math.max(0, track.frames - FPS)} step={3} initial={0} value={music.in} format={seconds} onChange={(start) => setMusic({ in: start })} onCommit={finishEdit} />
    </div>
  );
}
