/**
 * Rebuilds the sample footage in public/sample.
 * Usage: node tools/make-sample.ts <speech recording>, with the dev server running.
 * The recording is President Kennedy's 1962 Rice University address, public domain:
 * https://commons.wikimedia.org/wiki/File:Jfk_rice_university_we_choose_to_go_to_the_moon.ogg
 */
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { ffmpeg } from '../tests/e2e/media.ts';

const speech = process.argv[2];
if (!speech) throw new Error('Pass the path of the speech recording.');

/** Start in the recording and length in frames. Scenes overlap by a second either side, to leave room to trim. */
const SCENES = [
  { name: 'launch', from: 527.3, frames: 327 },
  { name: 'voyage', from: 536.2, frames: 275 },
  { name: 'landing', from: 543 + 1 / 3, frames: 330 },
];

const browser = await chromium.launch({ channel: 'chrome' });
await Promise.all(
  SCENES.map(async ({ name, from, frames }) => {
    const page = await browser.newPage();
    await page.goto('http://localhost:3003/tests/harness/');
    await page.addScriptTag({ url: '/tools/scenes.js' });
    const video = await page.evaluate(([n, f]) => (window as never as { renderScene(n: string, f: number): Promise<string> }).renderScene(n, f), [name, frames] as const);
    const silent = `.tmp/${name}.mp4`;
    writeFileSync(silent, Buffer.from(video, 'base64'));
    await ffmpeg([
      '-v', 'error', '-i', silent, '-ss', `${from}`, '-t', `${frames / 30}`, '-i', speech, '-map', '0:v', '-map', '1:a',
      '-c:v', 'copy', '-c:a', 'aac', '-b:a', '96k', '-ac', '1', '-ar', '44100', '-af', 'highpass=f=80,loudnorm=I=-16:TP=-1.5',
      '-movflags', '+faststart', `public/sample/${name}.mp4`,
    ]);
  }),
);
await browser.close();
