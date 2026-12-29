/** Makes the test clips with FFmpeg, so the engine is checked against files it did not write. */
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import ffmpegPath from 'ffmpeg-static';

const run = promisify(execFile);
export const ffmpeg = (args: string[]) =>
  run(ffmpegPath as unknown as string, ['-hide_banner', '-nostdin', '-y', ...args], {
    encoding: 'buffer',
    maxBuffer: 1 << 30,
  });

const DIR = resolve('.tmp/media');
export const mediaPath = (name: string) => resolve(DIR, name);

/** Each second starts with a white flash and a beep, both lasting two frames of 30 fps. */
const PULSE = 1 / 15;

async function flashBeep(name: string, o: { fps: string; rate: number; seconds: number; size: string; codec: string[] }) {
  const path = mediaPath(name);
  if (existsSync(path)) return;
  await ffmpeg([
    '-f', 'lavfi', '-i', `testsrc2=s=${o.size}:r=${o.fps}:d=${o.seconds}`,
    '-f', 'lavfi', '-i', `aevalsrc='0.5*sin(2*PI*1000*t)*lt(mod(t,1),${PULSE})':s=${o.rate}:d=${o.seconds}`,
    '-vf', `eq=brightness=-0.35,drawbox=t=fill:color=white:enable='lt(mod(t+0.001,1),${PULSE})'`,
    ...o.codec, '-shortest', path,
  ]);
}

const h264 = ['-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-g', '250', '-bf', '3', '-c:a', 'aac'];

export default async function setup() {
  mkdirSync(DIR, { recursive: true });
  await Promise.all([
    flashBeep('a30.mp4', { fps: '30', rate: 44100, seconds: 12, size: '1280x720', codec: h264 }),
    flashBeep('b2997.mp4', { fps: '30000/1001', rate: 48000, seconds: 8, size: '720x1280', codec: h264 }),
    flashBeep('minute.mp4', { fps: '30', rate: 44100, seconds: 62, size: '1280x720', codec: h264 }),
    flashBeep('c30.webm', {
      fps: '30', rate: 48000, seconds: 6, size: '640x360',
      codec: ['-c:v', 'libvpx', '-deadline', 'realtime', '-b:v', '1M', '-c:a', 'libopus'],
    }),
  ]);
  // Steady tones, to hear whether pitch and loudness come out right.
  const tone = mediaPath('tone.mp4');
  if (!existsSync(tone)) {
    await ffmpeg(['-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=30:d=6', '-f', 'lavfi', '-i', 'sine=f=440:r=48000:d=6,volume=3', ...h264, tone]);
  }
  const music = mediaPath('music.wav');
  if (!existsSync(music)) await ffmpeg(['-f', 'lavfi', '-i', 'sine=f=3000:r=44100:d=1.5,volume=3', music]);
  // Phones store upright video sideways, with a note to turn it.
  const turned = mediaPath('phone.mp4');
  if (!existsSync(turned)) await ffmpeg(['-display_rotation', '-90', '-i', mediaPath('a30.mp4'), '-c', 'copy', turned]);
  const mute = mediaPath('mute.mp4');
  if (!existsSync(mute)) await ffmpeg(['-i', mediaPath('a30.mp4'), '-c', 'copy', '-an', mute]);
  // The sample's public-domain speech, with six seconds of silence between its parts.
  const pauses = mediaPath('pauses.mp4');
  if (!existsSync(pauses)) {
    const parts = [['launch', 1, 9.6], ['voyage', 0.5, 7.95], ['landing', 0.5, 10.9]] as const;
    const trims = parts.map(([, start, end], i) => `[${i + 1}:a]atrim=${start}:${end},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=mono,apad=pad_dur=6[a${i}];`);
    await ffmpeg([
      '-f', 'lavfi', '-i', 'testsrc2=s=320x240:r=30:d=60', ...parts.flatMap(([name]) => ['-i', `public/sample/${name}.mp4`]),
      '-filter_complex', `${trims.join('')}[a0][a1][a2]concat=n=3:v=0:a=1[a]`, '-map', '0:v', '-map', '[a]', ...h264, '-shortest', pauses,
    ]);
  }
}
