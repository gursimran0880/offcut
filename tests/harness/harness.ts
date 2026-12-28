/** Drives the engine without the interface. Development and tests only; never built into the app. */
import type { Resolution } from '../../src/core/layout.ts';
import type { Project } from '../../src/core/types.ts';
import { startExport } from '../../src/engine/exportJob.ts';
import { Player } from '../../src/engine/player.ts';
import { describeMedia } from '../../src/engine/media.ts';

export type HarnessProject = Omit<Project, 'assets'>;

const files = () => [...document.querySelector<HTMLInputElement>('#file')!.files!];

const harness = {
  describe: () => Promise.all(files().map(describeMedia)),
  /** Asset ids are the positions of the chosen files: "0", "1" and so on. */
  async export(edit: HarnessProject, resolution: Resolution, cancelAt = Infinity) {
    const chosen = files();
    const project = await complete(edit);
    const started = performance.now();
    const job = startExport(project, chosen.map((f, i) => [`${i}`, f]), resolution, (frame) => {
      if (frame >= cancelAt) job.cancel();
    });
    const file = await job.result;
    const ms = performance.now() - started;
    return { ms, url: file && URL.createObjectURL(file), size: file?.size ?? 0 };
  },

  async openPreview(edit: HarnessProject, width: number, height: number) {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    canvas.id = 'preview';
    const project = await complete(edit);
    player = new Player(canvas, {
      onFrame: (frame) => log.push({ at: performance.now(), frame }),
      onPlaying: (playing) => (state.playing = playing),
      onDrawn: (frame) => {
        drawn.push({ at: performance.now(), frame });
        waiters.splice(0).forEach((done) => done(frame));
      },
      onError: (message) => state.errors.push(message),
    });
    files().forEach((file, i) => player.addFile(`${i}`, file));
    player.resize(width, height);
    const first = nextDrawn();
    player.setProject(project);
    await first;
  },

  /** Seeks, waits for that frame to be drawn, and returns its pixels (RGBA, base64). */
  async still(frame: number, wait = 200) {
    const started = performance.now();
    player.seek(frame);
    while ((await nextDrawn()) !== frame);
    const ms = performance.now() - started;
    // The page sees a worker's canvas a moment after the worker has drawn it.
    await new Promise((done) => setTimeout(done, wait));
    const source = document.querySelector<HTMLCanvasElement>('#preview')!;
    const copy = new OffscreenCanvas(source.width, source.height).getContext('2d')!;
    copy.drawImage(source, 0, 0);
    const { data } = copy.getImageData(0, 0, source.width, source.height);
    return { ms, rgba: new Uint8Array(data.buffer).toBase64() };
  },

  async play(from: number, seconds: number) {
    log.length = drawn.length = 0;
    await player.play(from);
    await new Promise((done) => setTimeout(done, seconds * 1000));
    player.pause();
    return { log, drawn, ...state };
  },
};

let player: Player;
const state = { playing: false, errors: [] as string[] };
const log: { at: number; frame: number }[] = [];
const drawn: { at: number; frame: number }[] = [];
const waiters: ((frame: number) => void)[] = [];
const nextDrawn = () => new Promise<number>((done) => waiters.push(done));

async function complete(edit: HarnessProject): Promise<Project> {
  const assets = await Promise.all(
    files().map(async (file, i) => [`${i}`, { id: `${i}`, name: file.name, ...(await describeMedia(file)) }] as const),
  );
  return { ...edit, assets: Object.fromEntries(assets) };
}

declare global {
  interface Uint8Array {
    toBase64(): string;
  }
  interface Window {
    harness: typeof harness;
  }
}
window.harness = harness;
