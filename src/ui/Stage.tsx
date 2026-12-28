import { useEffect, useRef } from 'react';
import { outputSize } from '../core/layout.ts';
import { timelineLength } from '../core/timeline.ts';
import { timecode } from '../core/time.ts';
import { previewCanvas, resizePreview, seek, togglePlay } from '../state/actions.ts';
import { getLength, useEditor, useProject } from '../state/store.ts';
import { AddVideoButton } from './MediaPanel.tsx';
import { End, Pause, Play, Start } from './icons.tsx';

export function Stage() {
  const area = useRef<HTMLDivElement>(null);
  const aspect = useProject((p) => p.aspect);
  const empty = useProject((p) => p.clips.length === 0);

  useEffect(() => {
    const host = area.current!;
    host.prepend(previewCanvas);
    previewCanvas.setAttribute('role', 'img');
    previewCanvas.setAttribute('aria-label', 'Preview');
    const fit = () => {
      const shape = outputSize(aspect, 1080);
      const scale = Math.min(host.clientWidth / shape.width, host.clientHeight / shape.height);
      if (scale <= 0) return;
      previewCanvas.style.width = `${Math.floor(shape.width * scale)}px`;
      previewCanvas.style.height = `${Math.floor(shape.height * scale)}px`;
      const short = Math.min(1080, Math.min(shape.width, shape.height) * scale * devicePixelRatio);
      const size = outputSize(aspect, Math.max(180, short));
      resizePreview(size.width, size.height);
    };
    const observer = new ResizeObserver(fit);
    observer.observe(host);
    fit();
    return () => observer.disconnect();
  }, [aspect]);

  return (
    <main className="stage">
      <div className="screen" ref={area} data-empty={empty}>
        {empty && (
          <div className="empty">
            <h1>Drop a video here to start</h1>
            <p>It stays on your computer. Nothing is uploaded.</p>
            <AddVideoButton />
          </div>
        )}
      </div>
      <Transport />
    </main>
  );
}

function Transport() {
  const playing = useEditor((s) => s.playing);
  const playhead = useEditor((s) => s.playhead);
  const length = useProject((p) => timelineLength(p.clips));
  return (
    <div className="transport">
      <output className="timecode" aria-label="Playhead position">
        {timecode(playhead)}
      </output>
      <div className="group">
        <button className="icon" title="Go to start (Home)" aria-label="Go to start" onClick={() => seek(0)}>
          <Start />
        </button>
        <button className="icon play" title="Play or pause (Space)" aria-label={playing ? 'Pause' : 'Play'} disabled={!length} onClick={togglePlay}>
          {playing ? <Pause /> : <Play />}
        </button>
        <button className="icon" title="Go to end (End)" aria-label="Go to end" onClick={() => seek(getLength())}>
          <End />
        </button>
      </div>
      <span className="timecode dim" aria-label="Video length">
        {timecode(length)}
      </span>
    </div>
  );
}
