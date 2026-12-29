import { useMemo } from 'react';
import { cssFilter, LOOKS, resolveLook, WARM, COOL, warmthStrength } from '../core/effects.ts';
import { clipAt } from '../core/timeline.ts';
import type { Look, LookPreset } from '../core/types.ts';
import { finishEdit, setClip, setLookEverywhere } from '../state/actions.ts';
import { useEditor, useProject } from '../state/store.ts';
import { Filters } from './icons.tsx';
import { Button, EmptyState, PresetGrid, PresetTile, Slider } from './kit/index.ts';
import { Still } from './Still.tsx';

const PRESETS = Object.keys(LOOKS) as LookPreset[];
const SLIDERS = [
  ['brightness', 'Brightness'],
  ['contrast', 'Contrast'],
  ['saturation', 'Colour'],
  ['warmth', 'Warmth'],
] as const;

/** The selected clip, or else the one under the playhead. */
function useTargetClip() {
  const clips = useProject((p) => p.clips);
  const id = useEditor((s) =>
    s.selection?.type === 'clip' ? s.selection.id : (clipAt(clips, s.playhead) ?? { clip: clips.at(-1) }).clip?.id,
  );
  return useMemo(() => clips.find((clip) => clip.id === id), [clips, id]);
}

export function FilterPanel() {
  const clip = useTargetClip();
  const several = useProject((p) => p.clips.length > 1);
  if (!clip) {
    return (
      <div className="panel-body">
        <EmptyState title="Nothing to colour yet" icon={Filters}>
          Add a video first. Filters then change how the selected clip looks.
        </EmptyState>
      </div>
    );
  }
  const { look = {} } = clip;
  const change = (next: Look | undefined) => setClip(clip.id, { look: next });
  const choose = (preset: LookPreset | undefined) => {
    change(preset && { preset });
    finishEdit();
  };
  return (
    <div className="panel-body">
      <div className="controls">
        <PresetGrid label="Filters">
          <PresetTile name="None" selected={!look.preset} onSelect={() => choose(undefined)}>
            <Still assetId={clip.assetId} frame={clip.in} />
          </PresetTile>
          {PRESETS.map((preset) => (
            <PresetTile key={preset} name={LOOKS[preset].name} selected={look.preset === preset} onSelect={() => choose(preset)}>
              <LookStill assetId={clip.assetId} frame={clip.in} preset={preset} />
            </PresetTile>
          ))}
        </PresetGrid>
        {SLIDERS.map(([key, label]) => (
          <Slider key={key} label={label} min={-100} max={100} initial={0} value={look[key] ?? 0} onChange={(value) => change({ ...look, [key]: value })} onCommit={finishEdit} />
        ))}
        {several && (
          <Button wide hint="Gives every clip on the timeline this look" onClick={() => setLookEverywhere(clip.look)}>
            Use on all clips
          </Button>
        )}
      </div>
    </div>
  );
}

/** A small picture with the filter on it. The video itself is coloured by the engine. */
function LookStill({ assetId, frame, preset }: { assetId: string; frame: number; preset: LookPreset }) {
  const colour = resolveLook({ preset })!;
  return (
    <span className="look-still">
      <span style={{ filter: cssFilter(colour) }}>
        <Still assetId={assetId} frame={frame} />
      </span>
      <span className="look-tint" style={{ background: colour.warmth > 0 ? WARM : COOL, opacity: warmthStrength(colour.warmth) }} />
    </span>
  );
}
