import { useEffect, useRef, type ComponentType, type PointerEvent } from 'react';
import { outputSize } from '../core/layout.ts';
import { timelineLength } from '../core/timeline.ts';
import { titlesAt } from '../core/titles.ts';
import { timecode } from '../core/time.ts';
import type { Aspect, Fit } from '../core/types.ts';
import { finishEdit, openSample, previewCanvas, resizePreview, seek, setProjectField, setTitle, togglePlay } from '../state/actions.ts';
import { getLength, getProject, useEditor, useProject } from '../state/store.ts';
import { Captions, End, Export, Media, Pause, Play, Start } from './icons.tsx';
import { Button, IconButton, Segmented, type SegmentedOption } from './kit/index.ts';
import { AddVideoButton } from './MediaPanel.tsx';

const shape = (w: number, h: number) => () => (
  <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
    <rect x={9 - w / 2} y={9 - h / 2} width={w} height={h} rx="1.8" fill="none" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

const SHAPES: readonly SegmentedOption<Aspect>[] = [
  { value: 'landscape', label: 'Landscape', hint: 'Landscape, 16:9', icon: shape(15, 9) },
  { value: 'square', label: 'Square', hint: 'Square, 1:1', icon: shape(11, 11) },
  { value: 'vertical', label: 'Vertical', hint: 'Vertical, 9:16', icon: shape(8, 14) },
];

const FITS: readonly SegmentedOption<Fit>[] = [
  { value: 'contain', label: 'Fit', hint: 'Show the whole picture, with bars if needed' },
  { value: 'cover', label: 'Fill', hint: 'Fill the frame, cropping the edges if needed' },
  { value: 'blur', label: 'Blur', hint: 'Show the whole picture, with a blurred copy behind it' },
];

/** The selected text while it is on screen, which can then be dragged on the picture. */
function movableTitle() {
  const { selection, playhead } = useEditor.getState();
  return selection?.type === 'title' ? titlesAt(getProject().titles, playhead).find(({ id }) => id === selection.id) : undefined;
}

/** Keeps text on the picture, and catches the middle so centring is easy. */
const settle = (share: number) => (Math.abs(share - 0.5) < 0.015 ? 0.5 : Math.max(0, Math.min(1, share)));

function useTitleDrag() {
  const from = useRef<{ id: string; clientX: number; clientY: number; x: number; y: number } | null>(null);
  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      const title = movableTitle();
      if (!title || event.button !== 0 || event.target !== previewCanvas) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      from.current = { id: title.id, clientX: event.clientX, clientY: event.clientY, x: title.x, y: title.y };
    },
    onPointerMove({ clientX, clientY }: PointerEvent<HTMLElement>) {
      const start = from.current;
      if (!start) return;
      const { width, height } = previewCanvas.getBoundingClientRect();
      setTitle(start.id, { x: settle(start.x + (clientX - start.clientX) / width), y: settle(start.y + (clientY - start.clientY) / height) });
    },
    onLostPointerCapture() {
      from.current = null;
      finishEdit();
    },
  };
}

export function Stage({ ready }: { ready: boolean }) {
  const area = useRef<HTMLDivElement>(null);
  const aspect = useProject((p) => p.aspect);
  const empty = useProject((p) => p.clips.length === 0);
  const movable = useEditor(() => movableTitle() !== undefined);
  const dragTitle = useTitleDrag();

  useEffect(() => {
    const host = area.current!;
    host.prepend(previewCanvas);
    previewCanvas.setAttribute('role', 'img');
    previewCanvas.setAttribute('aria-label', 'Preview');
    const fit = () => {
      const frame = outputSize(aspect, 1080);
      const scale = Math.min(host.clientWidth / frame.width, host.clientHeight / frame.height);
      if (scale <= 0) return;
      previewCanvas.style.width = `${Math.floor(frame.width * scale)}px`;
      previewCanvas.style.height = `${Math.floor(frame.height * scale)}px`;
      const short = Math.min(1080, Math.min(frame.width, frame.height) * scale * devicePixelRatio);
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
      <div className="screen" ref={area} data-empty={empty} data-movable={movable} {...dragTitle}>
        {empty && (ready ? <StartScreen /> : <div className="start glow" role="status"><h1>Opening your project</h1></div>)}
      </div>
      <Transport />
    </main>
  );
}

/** Each line is something the editor does, so a new visitor knows what to expect. */
const FACTS: readonly [icon: ComponentType, text: string][] = [
  [Media, 'MP4, MOV and WebM'],
  [Captions, 'Captions from English speech'],
  [Export, 'MP4 export up to 1080p'],
];

function StartScreen() {
  return (
    <div className="start glow">
      <div className="start-text">
        <h1>Drop a video here to start</h1>
        <p>It stays on your computer. Nothing is uploaded.</p>
        <div className="start-actions">
          <AddVideoButton size="l" />
          <Button size="l" onClick={() => void openSample()}>
            Open the sample
          </Button>
        </div>
      </div>
      <ul className="pills">
        {FACTS.map(([Icon, text]) => (
          <li key={text}>
            <span>
              <Icon />
            </span>
            {text}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Transport() {
  const playing = useEditor((s) => s.playing);
  const playhead = useEditor((s) => s.playhead);
  const length = useProject((p) => timelineLength(p.clips));
  const aspect = useProject((p) => p.aspect);
  const fit = useProject((p) => p.fit);
  return (
    <div className="transport">
      <div className="times">
        <output className="timecode" aria-label="Playhead position">
          {timecode(playhead)}
        </output>
        <span className="timecode dim" aria-label="Video length">
          {timecode(length)}
        </span>
      </div>
      <div className="transport-buttons">
        <IconButton label="Go to start" icon={Start} shortcut="Home" side="top" onClick={() => seek(0)} />
        <IconButton
          label={playing ? 'Pause' : 'Play'}
          icon={playing ? Pause : Play}
          shortcut="Space"
          side="top"
          size="l"
          variant="secondary"
          disabled={!length}
          onClick={togglePlay}
        />
        <IconButton label="Go to end" icon={End} shortcut="End" side="top" onClick={() => seek(getLength())} />
      </div>
      <div className="frame-options">
        <Segmented label="Video shape" value={aspect} options={SHAPES} iconsOnly onChange={(value) => setProjectField('aspect', value)} />
        <Segmented label="How the picture sits in the frame" value={fit} options={FITS} onChange={(value) => setProjectField('fit', value)} />
      </div>
    </div>
  );
}
