import { FPS, type Clip, type Placement } from '../core/types.ts';
import { MAX_SPEED, MIN_SPEED } from '../core/effects.ts';
import type { ClipSettings } from '../core/timeline.ts';
import { finishEdit, setClip } from '../state/actions.ts';
import { useProject } from '../state/store.ts';
import { FlipX, FlipY, Muted, Turn, Volume } from './icons.tsx';
import { useSelectedClip } from './Inspector.tsx';
import { Button, IconButton, Section, Segmented, Slider } from './kit/index.ts';

const percent = (value: number) => `${Math.round(value * 100)}%`;
const seconds = (frames: number) => `${(frames / FPS).toFixed(1)} s`;
/** Values at their normal setting are left out of the project, so an untouched clip stays small. */
const unless = <T,>(normal: T, value: T) => (value === normal ? undefined : value);

const SPEEDS = ['0.5', '1', '1.5', '2', '4'].map((value) => ({ value, label: `${value}×` }));
const MAX_FADE = 3 * FPS;

const Reset = ({ show, onClick }: { show: boolean; onClick(): void }) =>
  show && (
    <Button size="s" variant="ghost" onClick={onClick}>
      Reset
    </Button>
  );

/** How the selected clip plays and sits in the frame. Colour has its own panel. */
export function ClipControls() {
  const placed = useSelectedClip();
  const hasAudio = useProject((p) => !!placed && !!p.assets[placed.clip.assetId]?.hasAudio);
  if (!placed) return null;
  const { clip } = placed;
  const change = (settings: ClipSettings) => setClip(clip.id, settings);
  const once = (settings: ClipSettings) => {
    change(settings);
    finishEdit();
  };
  return (
    <>
      <Speed clip={clip} change={change} once={once} />
      {hasAudio && <Sound clip={clip} change={change} once={once} />}
      <Fades clip={clip} change={change} once={once} />
      <Position clip={clip} change={change} once={once} />
    </>
  );
}

interface ControlProps {
  clip: Clip;
  change(settings: ClipSettings): void;
  /** For a click, which is an undo step of its own. */
  once(settings: ClipSettings): void;
}

function Speed({ clip, change, once }: ControlProps) {
  const { speed = 1 } = clip;
  return (
    <Section title="Speed" action={<Reset show={speed !== 1} onClick={() => once({ speed: undefined })} />}>
      <div className="controls">
        <Segmented wide label="Common speeds" value={String(speed)} options={SPEEDS} onChange={(value) => once({ speed: unless(1, Number(value)) })} />
        <Slider
          label="Speed" min={MIN_SPEED} max={MAX_SPEED} step={0.05} initial={1} value={speed} format={(value) => `${value.toFixed(2)}×`}
          onChange={(value) => change({ speed: unless(1, Math.round(value * 100) / 100) })} onCommit={finishEdit}
        />
      </div>
    </Section>
  );
}

function Sound({ clip, change, once }: ControlProps) {
  const { volume = 1 } = clip;
  const muted = volume === 0;
  return (
    <Section
      title="Sound"
      action={
        <IconButton label={muted ? 'Turn the sound on' : 'Mute this clip'} shortcut="M" icon={muted ? Muted : Volume} size="s" pressed={muted} onClick={() => once({ volume: muted ? undefined : 0 })} />
      }
    >
      <Slider label="Volume" min={0} max={2} step={0.05} initial={1} value={volume} format={percent} onChange={(value) => change({ volume: unless(1, value) })} onCommit={finishEdit} />
    </Section>
  );
}

function Fades({ clip, change, once }: ControlProps) {
  const { fadeIn = 0, fadeOut = 0 } = clip;
  return (
    <Section title="Fades" action={<Reset show={fadeIn + fadeOut > 0} onClick={() => once({ fadeIn: undefined, fadeOut: undefined })} />}>
      <div className="controls">
        <Slider label="Fade in" min={0} max={MAX_FADE} step={3} initial={0} value={fadeIn} format={seconds} onChange={(value) => change({ fadeIn: unless(0, value) })} onCommit={finishEdit} />
        <Slider label="Fade out" min={0} max={MAX_FADE} step={3} initial={0} value={fadeOut} format={seconds} onChange={(value) => change({ fadeOut: unless(0, value) })} onCommit={finishEdit} />
      </div>
    </Section>
  );
}

function Position({ clip, change, once }: ControlProps) {
  const { placement = {} } = clip;
  const { rotate = 0, flipX = false, flipY = false, scale = 1, x = 0, y = 0 } = placement;
  const place = (more: Placement) => ({ placement: { ...placement, ...more } });
  return (
    <Section title="Position" action={<Reset show={clip.placement !== undefined} onClick={() => once({ placement: undefined })} />}>
      <div className="controls">
        <div className="button-row">
          <IconButton label="Turn right" icon={Turn} variant="secondary" onClick={() => once(place({ rotate: (((rotate + 90) % 360) || undefined) as Placement['rotate'] }))} />
          <IconButton label="Flip sideways" icon={FlipX} variant="secondary" pressed={flipX} onClick={() => once(place({ flipX: !flipX }))} />
          <IconButton label="Flip upside down" icon={FlipY} variant="secondary" pressed={flipY} onClick={() => once(place({ flipY: !flipY }))} />
        </div>
        <Slider label="Zoom" min={0.25} max={4} step={0.05} initial={1} value={scale} format={percent} onChange={(value) => change(place({ scale: value }))} onCommit={finishEdit} />
        <Slider label="Left and right" min={-1} max={1} step={0.01} initial={0} value={x} format={percent} onChange={(value) => change(place({ x: value }))} onCommit={finishEdit} />
        <Slider label="Up and down" min={-1} max={1} step={0.01} initial={0} value={y} format={percent} onChange={(value) => change(place({ y: value }))} onCommit={finishEdit} />
      </div>
    </Section>
  );
}
