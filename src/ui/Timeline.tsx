import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ComponentType, type CSSProperties, type PointerEvent, type ReactNode, type RefObject } from 'react';
import { placeCues, type PlacedCue } from '../core/captions.ts';
import { clipLength, placeClips, timelineLength, type Edge, type PlacedClip } from '../core/timeline.ts';
import { shortTime, timecode } from '../core/time.ts';
import { FPS } from '../core/types.ts';
import {
  editCueTime, finishEdit, pause, peek, removeSelected, reorder, seek, setCaptionStyle, split, trim, trimToPlayhead,
} from '../state/actions.ts';
import { getProject, useEditor, useProject } from '../state/store.ts';
import { ClipPicture } from './ClipPicture.tsx';
import { clipMenu } from './clipMenu.ts';
import { Captions, Eye, EyeOff, Fit, Media, Minus, Plus, Split, Trash, TrimEnd, TrimStart } from './icons.tsx';
import { IconButton, Menu, Slider } from './kit/index.ts';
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
        </div>
        <div className="scroller" ref={scroller}>
          <div className="tracks" style={{ width }}>
            <Ruler scale={scale} view={view} width={width} scrub={scrub} />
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

const snap = (frame: number, scale: number) => {
  const { playhead } = useEditor.getState();
  return Math.abs(frame - playhead) * scale <= SNAP_PIXELS ? playhead : frame;
};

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
      const wanted =
        edge === 'in'
          ? from.in + snap(from.start + by, scale) - from.start
          : from.in + snap(from.start + from.out - from.in + by, scale) - from.start;
      trim(clip.id, edge, wanted);
      const now = getProject().clips[index]!;
      if (edge === 'in') onShift({ index, frames: now.in - from.in });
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
  const { cue, from, to, text, origin } = placed;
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
      editCueTime(cue.id, which, (frame - origin) / FPS);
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
