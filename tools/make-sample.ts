/**
 * Rebuilds the sample footage in public/sample: node tools/make-sample.ts <speech recording>
 *
 * The pictures are real footage from NASA's public library. FFmpeg reads only the seconds it
 * needs from each file. The recording is President Kennedy's 1962 Rice University address,
 * marked public domain:
 * https://commons.wikimedia.org/wiki/File:Jfk_rice_university_we_choose_to_go_to_the_moon.ogg
 */
import { ffmpeg } from '../tests/e2e/media.ts';

const speech = process.argv[2];
if (!speech) throw new Error('Pass the path of the speech recording.');

/** Scenes run a second longer than the sample uses at both ends, to leave room to trim. */
const SCENES = [
  {
    name: 'launch', nasa: 'KSC-20221116-MH-NAS01-0001-Artemis_I_Launch_Engineering_Views_Tracking_LC_39B-3319023', file: 'orig',
    // The crop leaves out the camera labels in the corners.
    start: 53, crop: 'crop=iw*0.84:ih*0.84', from: 527.3, frames: 327,
  },
  {
    name: 'earth', nasa: 'jsc2021m000138_4K_Earth_Views_Extended_Cut_for_Earth_Day_ 2021_210422-4KMP4', file: 'large',
    start: 296, crop: 'crop=iw*0.96:ih*0.96', from: 536.2, frames: 275,
  },
  {
    name: 'moonwalk', nasa: 'Apollo_11_moonwalk_montage_720p', file: 'medium',
    start: 97, crop: 'crop=ih*1.3:ih*0.94', from: 543 + 1 / 3, frames: 330,
  },
];

await Promise.all(
  SCENES.map(async ({ name, nasa, file, start, crop, from, frames }) => {
    const reply = await fetch(`https://images-api.nasa.gov/asset/${encodeURIComponent(nasa)}`);
    const { collection } = (await reply.json()) as { collection: { items: { href: string }[] } };
    const href = collection.items.map((item) => item.href).find((h) => new RegExp(`~${file}\\.(mp4|mov)$`).test(h));
    if (!href) throw new Error(`NASA has no ${file} file for ${nasa}.`);
    const seconds = `${frames / 30}`;
    await ffmpeg([
      '-v', 'error', '-ss', `${start}`, '-t', `${frames / 30 + 1}`, '-i', encodeURI(decodeURI(href.replace('http:', 'https:'))),
      '-ss', `${from}`, '-t', seconds, '-i', speech, '-map', '0:v', '-map', '1:a',
      '-vf', `${crop},scale=1280:720:force_original_aspect_ratio=increase:flags=lanczos,crop=1280:720,setsar=1,fps=30,format=yuv420p`,
      '-frames:v', `${frames}`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-maxrate', '3M', '-bufsize', '6M', '-g', '60',
      '-c:a', 'aac', '-b:a', '96k', '-ac', '1', '-ar', '44100', '-af', 'highpass=f=80,loudnorm=I=-16:TP=-1.5',
      '-map_metadata', '-1', '-movflags', '+faststart', `public/sample/${name}.mp4`,
    ]);
  }),
);
