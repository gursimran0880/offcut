import { useMemo, type ReactNode } from 'react';
import { placeCues, type PlacedCue } from '../core/captions.ts';
import { outputSize } from '../core/layout.ts';
import { timecode } from '../core/time.ts';
import { clipLength, placeClips, timelineLength, type PlacedClip } from '../core/timeline.ts';
import { FPS, type Title } from '../core/types.ts';
import { useEditor, useProject } from '../state/store.ts';
import { clipMenu } from './clipMenu.ts';
import { More } from './icons.tsx';
import { Details, MenuButton, Section } from './kit/index.ts';
import { Still } from './Still.tsx';
import { TitleControls } from './TextPanel.tsx';

/** The clip selected on the timeline and where it sits, or undefined. */
export function useSelectedClip(): PlacedClip | undefined {
  const clips = useProject((p) => p.clips);
  const id = useEditor((s) => (s.selection?.type === 'clip' ? s.selection.id : null));
  return useMemo(() => placeClips(clips).find(({ clip }) => clip.id === id), [clips, id]);
}

function useSelectedCue(): PlacedCue | undefined {
  const clips = useProject((p) => p.clips);
  const cues = useProject((p) => p.cues);
  const id = useEditor((s) => (s.selection?.type === 'cue' ? s.selection.id : null));
  return useMemo(() => (id === null ? undefined : placeCues(clips, cues).find(({ cue }) => cue.id === id)), [clips, cues, id]);
}

/**
 * The right-hand column. It names the selected item and lists its facts. Sections passed as
 * children are controls for a clip: they show above its facts while one is selected, and can
 * read it with `useSelectedClip`.
 */
export function Inspector({ children: clipSections }: { children?: ReactNode }) {
  const clip = useSelectedClip();
  const cue = useSelectedCue();
  const titleId = useEditor((s) => (s.selection?.type === 'title' ? s.selection.id : null));
  const title = useProject((p) => p.titles?.find(({ id }) => id === titleId));
  return (
    <aside className="inspector" aria-label="Details">
      {clip ? <ClipDetails placed={clip}>{clipSections}</ClipDetails> : cue ? <CueDetails placed={cue} /> : title ? <TitleDetails title={title} /> : <ProjectDetails />}
    </aside>
  );
}

function ClipDetails({ placed, children }: { placed: PlacedClip; children: ReactNode }) {
  const { clip, start, end } = placed;
  const asset = useProject((p) => p.assets[clip.assetId]);
  const count = useProject((p) => p.clips.length);
  // Subscribed, because the menu offers a split only while the playhead is over this clip.
  useEditor((s) => s.playhead > start && s.playhead < end);
  if (!asset) return null;
  return (
    <>
      <header className="inspector-head">
        <Still assetId={clip.assetId} frame={clip.in} />
        <div>
          <h2 title={asset.name}>{asset.name}</h2>
          <p>
            Clip {placed.index + 1} of {count}
          </p>
        </div>
        <MenuButton label="Clip actions" icon={More} items={clipMenu(placed, count)} />
      </header>
      <div className="inspector-body">
        {children}
        <Section title="Timing">
          <Details
            rows={[
              ['Length', timecode(clipLength(clip))],
              ['Starts at', timecode(start)],
              ['Ends at', timecode(end)],
            ]}
          />
        </Section>
        <Section title="Source">
          <Details
            rows={[
              ['Used from', timecode(clip.in)],
              ['Used to', timecode(clip.out)],
              ['Full length', timecode(asset.frames)],
              ['Picture', `${asset.width} × ${asset.height}`],
              ['Sound', asset.hasAudio ? 'Yes' : 'None'],
            ]}
          />
        </Section>
      </div>
    </>
  );
}

function CueDetails({ placed }: { placed: PlacedCue }) {
  const { from, to, text } = placed;
  return (
    <>
      <header className="inspector-head">
        <div>
          <h2>Caption</h2>
          <p className="cue-quote">{text}</p>
        </div>
      </header>
      <div className="inspector-body">
        <Section title="Timing">
          <Details
            rows={[
              ['Length', timecode(to - from)],
              ['Starts at', timecode(from)],
              ['Ends at', timecode(to)],
            ]}
          />
          <p className="hint">Drag either end of the caption on the timeline to change these.</p>
        </Section>
      </div>
    </>
  );
}

function TitleDetails({ title }: { title: Title }) {
  return (
    <>
      <header className="inspector-head">
        <div>
          <h2>Text</h2>
          <p className="cue-quote">{title.text}</p>
        </div>
      </header>
      <div className="inspector-body">
        <TitleControls title={title} />
        <Section title="Timing">
          <Details
            rows={[
              ['Length', timecode(title.to - title.from)],
              ['Starts at', timecode(title.from)],
              ['Ends at', timecode(title.to)],
            ]}
          />
        </Section>
      </div>
    </>
  );
}

function ProjectDetails() {
  const project = useProject((p) => p);
  const placed = useMemo(() => placeCues(project.clips, project.cues).length, [project.clips, project.cues]);
  const { width, height } = outputSize(project.aspect, 1080);
  return (
    <>
      <header className="inspector-head">
        <div>
          <h2>Project</h2>
          <p>{project.clips.length ? 'Select a clip to see its details' : 'Add a video to begin'}</p>
        </div>
      </header>
      <div className="inspector-body">
        <Section title="Video">
          <Details
            rows={[
              ['Length', timecode(timelineLength(project.clips))],
              ['Frame', `${width} × ${height}`],
              ['Speed', `${FPS} frames a second`],
              ['Clips', project.clips.length],
              ['Captions', placed],
            ]}
          />
        </Section>
      </div>
    </>
  );
}
