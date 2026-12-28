/** Drives the engine without the interface. Development and tests only; never built into the app. */
import type { Resolution } from '../../src/core/layout.ts';
import type { Project } from '../../src/core/types.ts';
import { startExport } from '../../src/engine/exportJob.ts';
import { describeMedia } from '../../src/engine/media.ts';

export type HarnessProject = Omit<Project, 'assets'>;

const files = () => [...document.querySelector<HTMLInputElement>('#file')!.files!];

const harness = {
  describe: () => Promise.all(files().map(describeMedia)),
  /** Asset ids are the positions of the chosen files: "0", "1" and so on. */
  async export(edit: HarnessProject, resolution: Resolution, cancelAt = Infinity) {
    const chosen = files();
    const assets = Object.fromEntries(
      await Promise.all(
        chosen.map(async (file, i) => [`${i}`, { id: `${i}`, name: file.name, ...(await describeMedia(file)) }]),
      ),
    );
    const started = performance.now();
    const job = startExport({ ...edit, assets }, chosen.map((f, i) => [`${i}`, f]), resolution, (frame) => {
      if (frame >= cancelAt) job.cancel();
    });
    const file = await job.result;
    const ms = performance.now() - started;
    return { ms, url: file && URL.createObjectURL(file), size: file?.size ?? 0 };
  },
};

declare global {
  interface Window {
    harness: typeof harness;
  }
}
window.harness = harness;
