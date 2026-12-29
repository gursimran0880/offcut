import { useEffect, useRef, useState } from 'react';
import { outputSize, type Resolution } from '../core/layout.ts';
import { estimateExportBytes, formatBytes } from '../core/limits.ts';
import { shortTime } from '../core/time.ts';
import { timelineLength } from '../core/timeline.ts';
import { FPS } from '../core/types.ts';
import { removeOutput, startExport, type ExportJob } from '../engine/exportJob.ts';
import { filesInUse, pause, previewCanvas } from '../state/actions.ts';
import { remember, useMemory } from '../state/memory.ts';
import { safeName } from '../state/projectFiles.ts';
import { freeSpace } from '../state/storage.ts';
import { getProject, useEditor } from '../state/store.ts';
import { Button, Details, Dialog, DialogActions } from './kit/index.ts';

type State =
  | { step: 'ready' }
  | { step: 'working'; frame: number; started: number }
  | { step: 'done'; url: string; name: string; size: number; seconds: number }
  | { step: 'failed'; message: string };

const fileName = (name: string) => `${safeName(name)}.mp4`;

export function ExportDialog() {
  const [project] = useState(getProject);
  const resolution: Resolution = useMemory((m) => m.resolution);
  const [state, setState] = useState<State>({ step: 'ready' });
  const job = useRef<ExportJob>(null);
  const url = useRef('');
  const frames = timelineLength(project.clips);
  const size = outputSize(project.aspect, resolution);
  const estimate = estimateExportBytes(size.width, size.height, frames);

  useEffect(() => {
    pause();
    return () => {
      job.current?.cancel();
      if (url.current) {
        URL.revokeObjectURL(url.current);
        void removeOutput();
      }
    };
  }, []);

  async function begin() {
    if ((await freeSpace()) < estimate) {
      setState({ step: 'failed', message: `This export needs about ${formatBytes(estimate)} of free disk space. Free some space or choose 720p.` });
      return;
    }
    const started = performance.now();
    setState({ step: 'working', frame: 0, started });
    job.current = startExport(project, filesInUse(), resolution, (frame) => setState({ step: 'working', frame, started }));
    try {
      const file = await job.current.result;
      job.current = null;
      if (!file) return setState({ step: 'ready' });
      url.current = URL.createObjectURL(file);
      const name = fileName(project.name);
      setState({ step: 'done', url: url.current, name, size: file.size, seconds: (performance.now() - started) / 1000 });
      Object.assign(document.createElement('a'), { href: url.current, download: name }).click();
    } catch (error) {
      job.current = null;
      setState({ step: 'failed', message: error instanceof Error ? error.message : String(error) });
    }
  }

  const close = () => useEditor.setState({ dialog: null });
  const working = state.step === 'working';

  return (
    <Dialog
      title={state.step === 'done' ? 'Your video is ready' : 'Export video'}
      onClose={() => (working ? job.current?.cancel() : close())}
      art={state.step === 'done' ? <video className="result" src={state.url} controls /> : <Frame />}
    >
      {state.step === 'done' ? (
        <>
          <p className="dialog-text">
            Saved to your downloads as <strong>{state.name}</strong>.
          </p>
          <Details
            rows={[
              ['File size', formatBytes(state.size)],
              ['Video length', shortTime(frames)],
              ['Time to export', `${state.seconds.toFixed(1)} seconds`],
            ]}
          />
          <DialogActions>
            <Button href={state.url} download={state.name}>
              Download again
            </Button>
            <Button variant="primary" onClick={close}>
              Done
            </Button>
          </DialogActions>
        </>
      ) : working ? (
        <>
          <Progress frame={state.frame} total={frames} started={state.started} />
          <DialogActions>
            <Button onClick={() => job.current?.cancel()}>Cancel export</Button>
          </DialogActions>
        </>
      ) : (
        <>
          <fieldset className="choices">
            <legend>Quality</legend>
            {([1080, 720] as const).map((value) => {
              const { width, height } = outputSize(project.aspect, value);
              return (
                <label key={value}>
                  <input type="radio" name="resolution" checked={resolution === value} onChange={() => remember({ resolution: value })} />
                  <strong>{value}p</strong>
                  <span>
                    {width} × {height}
                  </span>
                  <span>up to {formatBytes(estimateExportBytes(width, height, frames))}</span>
                </label>
              );
            })}
          </fieldset>
          <p className="dialog-text">
            {shortTime(frames)} MP4 (H.264 and AAC, {FPS} fps), made on this computer. Change the shape below the preview.
          </p>
          {state.step === 'failed' && (
            <p className="dialog-text problem" role="alert">
              The export did not finish. {state.message}
            </p>
          )}
          <DialogActions>
            <Button onClick={close}>Close</Button>
            <Button variant="primary" onClick={() => void begin()}>
              Export MP4
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}

/** A copy of what the preview shows, in the shape the file will have. */
function Frame() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    let retry = 0;
    // Right after the page opens, the preview's worker may not have drawn yet.
    const copy = () => {
      canvas.width = previewCanvas.width;
      canvas.height = previewCanvas.height;
      const g = canvas.getContext('2d')!;
      g.drawImage(previewCanvas, 0, 0);
      const drawn = g.getImageData(canvas.width >> 1, canvas.height >> 1, 1, 1).data[3] !== 0;
      canvas.hidden = !drawn;
      if (!drawn) retry = window.setTimeout(copy, 100);
    };
    copy();
    return () => clearTimeout(retry);
  }, []);
  return <canvas ref={ref} className="export-frame" aria-hidden="true" hidden />;
}

function Progress({ frame, total, started }: { frame: number; total: number; started: number }) {
  const seconds = (performance.now() - started) / 1000;
  const left = frame > FPS ? Math.ceil((seconds / frame) * (total - frame)) : null;
  return (
    <div className="export-progress" role="status">
      <div className="row">
        <span className="big">{Math.floor((frame / total) * 100)}%</span>
        <span className="dim">{left === null ? 'Starting' : left > 1 ? `About ${left} seconds left` : 'Finishing'}</span>
      </div>
      <progress value={frame} max={total} aria-label="Export progress" />
      <p className="hint">You can switch to another window. Keep this tab open.</p>
    </div>
  );
}
