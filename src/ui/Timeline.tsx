import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ComponentType, type CSSProperties, type PointerEvent, type ReactNode, type RefObject } from 'react';
import { placeCues, type PlacedCue } from '../core/captions.ts';
import { clipLength, placeClips, timelineLength, type Edge, type PlacedClip } from '../core/timeline.ts';
import { shortTime, timecode } from '../core/time.ts';
import { FPS, type Music, type Title } from '../core/types.ts';
import { musicEnd } from '../core/music.ts';
import {
  duplicateSelected, editCueTime, finishEdit, moveTitle, pause, peek, removeSelected, reorder, seek, setCaptionStyle, setMusic, split, trim, trimToPlayhead,
} from '../state/actions.ts';
import { getProject, useEditor, useProject } from '../state/store.ts';
import { ClipPicture, drawWave } from './ClipPicture.tsx';
import { clipMenu } from './clipMenu.ts';
import { Audio, Captions, Copy, Eye, EyeOff, Fit, Media, Minus, Plus, Split, Text, Trash, TrimEnd, TrimStart } from './icons.tsx';
import { IconButton, Menu, Slider } from './kit/index.ts';
import { showTitle } from './TextPanel.tsx';
import { setFitted, setZoomLevel, zoomBy, zoomLevel } from './zoom.ts';

const PAD = 16;
const SNAP_PIXELS = 8;
const DRAG_THRESHOLD = 4;

export interface View {
  left: number;
  width: number;
}

/** While a clip's start is dragged, it and everything after shift so the handle stays under the pointer. */
interface Shift {
  index: number;
  frames: number;
}

export function Timeline() {
  const scroller = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ left: 0, width: 0 });
  const [shift, setShift] = useState<Shift | null>(null);
  const [insertAt, setInsertAt] = useState<number | null>(null);
  const clips = useProject((p) => p.clips);
  const cues = useProject((p) => p.cues);
  const titles = useProject((p) => p.titles);
  const music = useProject((p) => p.music);
  const selection = useEditor((s) => s.selection);
  const zoom = useEditor((s) => s.zoom);
  const captionsShown = useProject((p) => p.captionStyle.visible);
  const length = timelineLength(clips);

  const fitted = Math.min(8, Math.max(0.02, (view.width - 2 * PAD) / Math.max(length, 3 * FPS)));
  const scale = zoom ?? fitted;
  useEffect(() => void setFitted(fitted), [fitted]);

  const placed = useMemo(() => placeClips(clips), [clips]);
  const placedCues = useMemo(() => placeCues(clips, cues), [clips, cues]);
  const width = Math.max(view.width, length * scale + 2 * PAD);

  useLayoutEffect(() => {
    const element = scroller.current!;
    const update = () => setView({ left: element.scrollLeft, width: element.clientWidth });
    const observer = new ResizeObserver(update);
    observer.observe(element);
    element.addEventListener('scroll', update, { passive: true });
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey) {
        event.preventDefault();
        zoomBy(Math.exp(-event.deltaY / 300));
      } else if (event.deltaY && !event.shiftKey) {
        element.scrollLeft += event.deltaY;
      }
    };
    element.addEventListener('wheel', wheel, { passive: false });
    return () => {
      observer.disconnect();
      element.removeEventListener('scroll', update);
      element.removeEventListener('wheel', wheel);
    };
  }, []);

  // Zooming keeps the playhead where it is on screen.
  const lastScale = useRef(scale);
  useLayoutEffect(() => {
    const element = scroller.current!;
    const at = useEditor.getState().playhead;
    element.scrollLeft += at * (scale - lastScale.current);
    lastScale.current = scale;
  }, [scale]);

  const frameAtPointer = (event: PointerEvent) =>
    Math.round((event.clientX - scroller.current!.getBoundingClientRect().left + scroller.current!.scrollLeft - PAD) / scale);

  const scrub = {
    onPointerDown(event: PointerEvent<HTMLDivElement>) {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      seek(frameAtPointer(event));
    },
    onPointerMove(event: PointerEvent<HTMLDivElement>) {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) seek(frameAtPointer(event));
    },
  };

  return (
    <section className="timeline" aria-label="Timeline">
      <div className="toolbar">
        <div className="tools">
          <IconButton label="Split" hint="Split at the playhead" icon={Split} shortcut="S" side="top" disabled={!clips.length} onClick={split} />
          <IconButton label="Trim start" hint="Trim start to the playhead" icon={TrimStart} shortcut="[" side="top" disabled={!clips.length} onClick={() => trimToPlayhead('in')} />
          <IconButton label="Trim end" hint="Trim end to the playhead" icon={TrimEnd} shortcut="]" side="top" disabled={!clips.length} onClick={() => trimToPlayhead('out')} />
          <span className="divider" />
          <IconButton label="Duplicate" icon={Copy} shortcut="D" side="top" disabled={selection?.type !== 'clip' && selection?.type !== 'title'} onClick={duplicateSelected} />
          <IconButton label="Delete" hint="Delete the selection" icon={Trash} shortcut="Delete" side="top" disabled={!selection} onClick={removeSelected} />
        </div>
        <div className="tools">
          <IconButton label="Fit the timeline" icon={Fit} shortcut="0" side="top" disabled={zoom === null} onClick={() => useEditor.setState({ zoom: null })} />
          <span className="divider" />
          <IconButton label="Zoom out" icon={Minus} shortcut="−" side="top" disabled={zoom === null} onClick={() => zoomBy(1 / 1.4)} />
          <Slider bare label="Timeline zoom" min={0} max={100} value={zoomLevel(zoom, fitted)} format={(level) => `${Math.round(level)}%`} disabled={!clips.length} onChange={setZoomLevel} />
          <IconButton label="Zoom in" icon={Plus} shortcut="+" side="top" onClick={() => zoomBy(1.4)} />
        </div>
      </div>
      <div className="track-area">
        <div className="track-headers">
          <div className="ruler-space" />
          {!!titles?.length && <TrackHeader track="titles" label="Text" icon={Text} />}
          <TrackHeader track="captions" label="Captions" icon={Captions}>
            {placedCues.length > 0 && (
              <IconButton
                label={captionsShown ? 'Hide captions in the video' : 'Show captions in the video'}
                icon={captionsShown ? Eye : EyeOff}
                size="s"
                side="right"
                onClick={() => setCaptionStyle({ visible: !captionsShown })}
              />
            )}
          </TrackHeader>
          <TrackHeader track="video" label="Video" icon={Media} />
          {music && <TrackHeader track="music" label="Music" icon={Audio} />}
        </div>
        <div className="scroller" ref={scroller}>
          <div className="tracks" style={{ width }}>
            <Ruler scale={scale} view={view} width={width} scrub={scrub} />
            {!!titles?.length && (
              <div className="lane" data-track="titles" {...scrub}>
                {titles.map((title) => (
                  <TitleBlock key={title.id} title={title} placed={placed} scale={scale} selected={selection?.type === 'title' && selection.id === title.id} />
                ))}
              </div>
            )}
            <div className="lane" data-track="captions" data-off={!captionsShown || undefined} {...scrub}>
              {placedCues.map((cue) => (
                <CueBlock key={cue.key} placed={cue} scale={scale} selected={selection?.type === 'cue' && selection.id === cue.cue.id} />
              ))}
            </div>
            <div className="lane" data-track="video" {...scrub}>
              {placed.map((item) => (
                <ClipBlock
                  key={item.clip.id}
                  placed={item}
                  all={placed}
                  scale={scale}
                  view={view}
                  shift={shift && item.index >= shift.index ? shift.frames : 0}
                  selected={selection?.type === 'clip' && selection.id === item.clip.id}
                  onShift={setShift}
                  onInsertAt={setInsertAt}
                />
              ))}
              {insertAt !== null && <div className="insert" style={{ left: PAD + insertAt * scale }} />}
            </div>
            {music && (
              <div className="lane" data-track="music" {...scrub}>
                <MusicBlock music={music} length={length} scale={scale} view={view} selected={selection?.type === 'music'} />
              </div>
            )}
            <Playhead scale={scale} view={view} scroller={scroller} />
          </div>
        </div>
      </div>
    </section>
  );
}

/** The name of a lane. `track` sets its height and colour, and must match the lane beside it. */
function TrackHeader({ track, label, icon: Icon, children }: { track: string; label: string; icon: ComponentType; children?: ReactNode }) {
  return (
    <div className="track-header" data-track={track}>
      <Icon />
      <span>{label}</span>
      {children}
    </div>
  );
}

function Playhead({ scale, view, scroller }: { scale: number; view: View; scroller: RefObject<HTMLDivElement | null> }) {
  const playhead = useEditor((s) => s.playhead);
  const playing = useEditor((s) => s.playing);
  const x = PAD + playhead * scale;
  useEffect(() => {
    if (playing && (x > view.left + view.width - 40 || x < view.left)) scroller.current!.scrollLeft = x - 80;
  }, [x, playing]);
  return (
    <div className="playhead" style={{ transform: `translateX(${x}px)` }} data-frame={playhead}>
      <span />
    </div>
  );
}

const STEPS = [1, 5, 15, 30, 60, 150, 300, 900, 1800, 3600, 9000, 18000];

interface RulerProps {
  scale: number;
  view: View;
  /** Of the whole timeline. A label that would be cut off at its end is left out. */
  width: number;
  scrub: Pick<ComponentProps<'div'>, 'onPointerDown' | 'onPointerMove'>;
}

function Ruler({ scale, view, width, scrub }: RulerProps) {
  const step = STEPS.find((frames) => frames * scale >= 72) ?? 18000;
  const first = Math.max(0, Math.floor((view.left - PAD) / scale / step) * step);
  const last = (Math.min(view.left + view.width, width - 40) - PAD) / scale;
  const marks: number[] = [];
  for (let frame = first; frame <= last; frame += step) marks.push(frame);
  return (
    <div className="ruler" style={{ '--tick': `${(step * scale) / 5}px` } as CSSProperties} {...scrub}>
      {marks.map((frame) => (
        <span key={frame} style={{ left: PAD + frame * scale }}>
          {step >= FPS ? shortTime(frame) : timecode(frame)}
        </span>
      ))}
    </div>
  );
}

/** Catches on the playhead and any other `points` that are close enough on screen. */
const snap = (frame: number, scale: number, points: readonly number[] = []) => {
  const near = [useEditor.getState().playhead, ...points].sort((a, b) => Math.abs(a - frame) - Math.abs(b - frame))[0]!;
  return Math.abs(frame - near) * scale <= SNAP_PIXELS ? near : frame;
};

const cutPoints = (placed: readonly PlacedClip[]) => [0, ...placed.map(({ end }) => end)];

interface ClipBlockProps {
  placed: PlacedClip;
  all: PlacedClip[];
  scale: number;
  view: View;
  shift: number;
  selected: boolean;
  onShift(shift: Shift | null): void;
  onInsertAt(frame: number | null): void;
}

function ClipBlock({ placed, all, scale, view, shift, selected, onShift, onInsertAt }: ClipBlockProps) {
  const { clip, index, start } = placed;
  const [dragBy, setDragBy] = useState<number | null>(null);
  const [menuAt, setMenuAt] = useState<{ x: number; y: number } | null>(null);
  const press = useRef<{ x: number; start: number; in: number; out: number; to: number } | null>(null);
  const name = useProject((p) => p.assets[clip.assetId]?.name ?? '');
  const left = PAD + (start + shift) * scale;
  const width = clipLength(clip) * scale;

  const begin = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return false;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    press.current = { x: event.clientX, start, in: clip.in, out: clip.out, to: index };
    useEditor.setState({ selection: { type: 'clip', id: clip.id } });
    pause();
    return true;
  };
  const held = (event: PointerEvent<HTMLElement>) => event.currentTarget.hasPointerCapture(event.pointerId) && press.current;

  const trimEdge = (edge: Edge) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => void begin(event),
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const from = held(event);
      if (!from) return;
      const by = (event.clientX - from.x) / scale;
      const { speed = 1 } = clip;
      const length = (from.out - from.in) / speed;
      const wanted = snap(from.start + by + (edge === 'in' ? 0 : length), scale) - from.start;
      trim(clip.id, edge, from.in + wanted * speed);
      const now = getProject().clips[index]!;
      if (edge === 'in') onShift({ index, frames: (now.in - from.in) / speed });
      peek(edge === 'in' ? from.start : from.start + clipLength(now) - 1);
    },
    onLostPointerCapture() {
      press.current = null;
      onShift(null);
      finishEdit();
      seek(useEditor.getState().playhead);
    },
  });

  const body = {
    onPointerDown: (event: PointerEvent<HTMLElement>) => void begin(event),
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const from = held(event);
      if (!from) return;
      const by = event.clientX - from.x;
      if (dragBy === null && Math.abs(by) < DRAG_THRESHOLD) return;
      setDragBy(by);
      const centre = start + clipLength(clip) / 2 + by / scale;
      from.to = all.filter((other) => other.index !== index && (other.start + other.end) / 2 < centre).length;
      onInsertAt(from.to === index ? null : from.to < index ? all[from.to]!.start : all[from.to]!.end);
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const from = held(event);
      if (!from) return;
      if (dragBy !== null) reorder(clip.id, from.to);
      else seek(start + Math.max(0, Math.min(clipLength(clip) - 1, (event.nativeEvent.clientX - event.currentTarget.getBoundingClientRect().left) / scale)));
    },
    onLostPointerCapture() {
      press.current = null;
      setDragBy(null);
      onInsertAt(null);
    },
  };

  return (
    <>
      <div
        className="clip"
        role="button"
        tabIndex={0}
        aria-pressed={selected}
        aria-label={`Clip ${index + 1}, ${name}, ${shortTime(clipLength(clip))} long`}
        data-selected={selected}
        data-dragging={dragBy !== null}
        style={{ left, width, transform: dragBy === null ? undefined : `translateX(${dragBy}px)` }}
        onFocus={() => useEditor.setState({ selection: { type: 'clip', id: clip.id } })}
        onContextMenu={(event) => {
          event.preventDefault();
          useEditor.setState({ selection: { type: 'clip', id: clip.id } });
          // The menu key gives no useful position, so open under the clip's corner.
          const box = event.currentTarget.getBoundingClientRect();
          setMenuAt(event.button === 2 ? { x: event.clientX, y: event.clientY } : { x: Math.max(8, box.left + 16), y: box.top + 16 });
        }}
        {...body}
      >
        <ClipPicture clip={clip} scale={scale} left={left} view={view} />
        {width > 60 && (
          <span className="clip-name">
            <span>{name}</span>
            {width > 150 && <span className="dim">{shortTime(clipLength(clip))}</span>}
            {clip.speed && <span className="dim">{clip.speed}×</span>}
            {clip.volume === 0 && <span className="dim">Muted</span>}
          </span>
        )}
        <div className="handle in" title="Drag to trim the start" {...trimEdge('in')} />
        <div className="handle out" title="Drag to trim the end" {...trimEdge('out')} />
      </div>
      {menuAt && <Menu label="Clip actions" items={clipMenu(placed, all.length)} at={menuAt} onClose={() => setMenuAt(null)} />}
    </>
  );
}

function CueBlock({ placed, scale, selected }: { placed: PlacedCue; scale: number; selected: boolean }) {
  const { cue, from, to, text, origin, speed } = placed;
  const edge = (which: 'start' | 'end') => ({
    onPointerDown(event: PointerEvent<HTMLElement>) {
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      useEditor.setState({ selection: { type: 'cue', id: cue.id } });
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
      const lane = event.currentTarget.closest('.lane')!.getBoundingClientRect();
      const frame = snap(Math.round((event.clientX - lane.left - PAD) / scale), scale);
      editCueTime(cue.id, which, ((frame - origin) * speed) / FPS);
    },
    onLostPointerCapture: finishEdit,
  });
  return (
    <button
      className="cue-block"
      aria-pressed={selected}
      data-selected={selected}
      title={text}
      style={{ left: PAD + from * scale, width: Math.max(3, (to - from) * scale - 1) }}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={() => {
        useEditor.setState({ selection: { type: 'cue', id: cue.id }, panel: 'captions' });
        seek(from);
      }}
    >
      {text}
      <span className="handle in" {...edge('start')} />
      <span className="handle out" {...edge('end')} />
    </button>
  );
}

function TitleBlock({ title, placed, scale, selected }: { title: Title; placed: readonly PlacedClip[]; scale: number; selected: boolean }) {
  const { id, from, to, text } = title;
  const press = useRef<{ x: number; from: number; to: number; moved: boolean } | null>(null);
  const part = (which: 'move' | 'from' | 'to') => ({
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.button !== 0) return;
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      press.current = { x: event.clientX, from, to, moved: false };
      useEditor.setState({ selection: { type: 'title', id }, panel: 'text' });
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const start = press.current;
      if (!start || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
      if (!start.moved && Math.abs(event.clientX - start.x) < DRAG_THRESHOLD) return;
      start.moved = true;
      const by = (event.clientX - start.x) / scale;
      const points = cutPoints(placed);
      if (which !== 'move') return moveTitle(id, which, snap(start[which] + by, scale, points));
      // Whichever end catches first wins, so text can line up at its start or its end.
      const head = snap(start.from + by, scale, points);
      const tail = snap(start.to + by, scale, points);
      moveTitle(id, 'move', head === start.from + by ? tail - (start.to - start.from) : head);
    },
    onLostPointerCapture() {
      if (press.current && !press.current.moved) showTitle(title);
      press.current = null;
      finishEdit();
    },
  });
  return (
    <button
      className="track-block"
      aria-pressed={selected}
      aria-label={`Text, ${text}`}
      data-selected={selected}
      style={{ left: PAD + from * scale, width: Math.max(3, (to - from) * scale - 1) }}
      onFocus={() => useEditor.setState({ selection: { type: 'title', id } })}
      {...part('move')}
    >
      {text}
      <span className="handle in" {...part('from')} />
      <span className="handle out" {...part('to')} />
    </button>
  );
}

const MUSIC_HEIGHT = 36;

function MusicBlock({ music, length, scale, view, selected }: { music: Music; length: number; scale: number; view: View; selected: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const press = useRef<{ x: number; at: number } | null>(null);
  const track = useProject((p) => p.assets[music.assetId]);
  const peaks = useEditor((s) => s.visuals[music.assetId]?.peaks);
  const frames = track?.frames ?? 0;
  const left = PAD + music.at * scale;
  const total = Math.max(3, (musicEnd(music, frames, length) - music.at) * scale);
  // Only the part on screen is drawn, because a zoomed-in track can be wider than any canvas.
  const from = Math.max(0, Math.min(total, view.left - left));
  const width = Math.ceil(Math.max(0, Math.min(total, view.left + view.width - left) - from));
  useEffect(() => {
    const element = canvas.current;
    if (!element || !peaks || !width || !frames) return;
    element.width = width * devicePixelRatio;
    element.height = MUSIC_HEIGHT * devicePixelRatio;
    const g = element.getContext('2d')!;
    g.scale(devicePixelRatio, devicePixelRatio);
    drawWave(g, peaks, width, MUSIC_HEIGHT / 2, MUSIC_HEIGHT - 8, (x) => {
      const at = music.in + (from + x) / scale;
      return at < frames ? at : (at - frames) % frames;
    });
  }, [peaks, frames, music.in, from, width, scale]);
  return (
    <button
      className="track-block music-block"
      aria-pressed={selected}
      aria-label={`Music, ${track?.name ?? ''}`}
      data-selected={selected}
      style={{ left, width: total }}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        press.current = { x: event.clientX, at: music.at };
        useEditor.setState({ selection: { type: 'music', id: music.assetId }, panel: 'audio' });
      }}
      onPointerMove={(event) => {
        const start = press.current;
        if (!start || Math.abs(event.clientX - start.x) < DRAG_THRESHOLD) return;
        const at = snap(start.at + (event.clientX - start.x) / scale, scale, [0]);
        setMusic({ at: Math.round(Math.max(0, Math.min(length - FPS, at))) });
      }}
      onLostPointerCapture={() => {
        press.current = null;
        finishEdit();
      }}
    >
      <canvas ref={canvas} aria-hidden="true" style={{ left: from, width, height: MUSIC_HEIGHT }} />
      <span className="music-name">{track?.name}</span>
    </button>
  );
}
