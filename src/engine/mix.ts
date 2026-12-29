import { changesSound, gainAt } from '../core/effects.ts';
import { musicGainAt, musicSegments } from '../core/music.ts';
import { toSegments } from '../core/segments.ts';
import { placeClips, timelineLength } from '../core/timeline.ts';
import { SAMPLE_RATE, SAMPLES_PER_FRAME, type Project } from '../core/types.ts';
import { renderAudio, type AudioBlock } from './audio.ts';
import type { MediaPool } from './media.ts';

const CHANNELS = 2;
/** Loudness jumps are spread over 5 ms, which is too quick to hear and too slow to click. */
const MAX_STEP = 1 / (0.005 * SAMPLE_RATE);

/** Music drops to this share of its loudness while the clips are louder than the threshold. */
const DUCKED = 0.25;
const DUCK_THRESHOLD = 0.02;
const DUCK_CHUNK = SAMPLE_RATE / 100;
const DUCK_ATTACK = 1 - Math.exp(-1 / 6);
const DUCK_RELEASE = 1 - Math.exp(-1 / 45);

/** Leaves normal levels alone and bends louder ones, so a loud mix never crackles. */
const KNEE = 0.85;
const limit = (x: number) => {
  const over = Math.abs(x) - KNEE;
  return over <= 0 ? x : Math.sign(x) * (KNEE + (1 - KNEE) * Math.tanh(over / (1 - KNEE)));
};

/** Everything heard on the timeline: clips with their volume and fades, then music underneath. */
export async function* renderMix(
  pool: MediaPool,
  project: Project,
  { from = 0, blockFrames = 3 }: { from?: number; blockFrames?: number } = {},
): AsyncGenerator<AudioBlock> {
  const options = { rate: SAMPLE_RATE, channels: CHANNELS, blockFrames };
  const clips = renderAudio(pool, toSegments(project.clips, from), options);
  const placed = placeClips(project.clips);
  const { music } = project;
  const track = music && project.assets[music.assetId];
  const shaped = placed.some(changesSound);
  if (!shaped && !track) return yield* clips;

  const length = timelineLength(project.clips);
  const under = track ? new Feed(renderAudio(pool, musicSegments(music, track.frames, from, length), options)) : null;
  let gain = -1;
  let duck = 1;
  let current = 0;
  try {
    for await (const block of clips) {
      const [left, right] = block.channels as [Float32Array, Float32Array];
      if (shaped) {
        for (let k = 0; k < left.length; k++) {
          const frame = (block.start + k) / SAMPLES_PER_FRAME;
          while (placed[current + 1] && frame >= placed[current]!.end) current++;
          const wanted = gainAt(placed[current]!, frame);
          gain = gain < 0 ? wanted : gain + Math.max(-MAX_STEP, Math.min(MAX_STEP, wanted - gain));
          left[k]! *= gain;
          right[k]! *= gain;
        }
      }
      if (under && music) {
        const sound = await under.take(block.start, left.length);
        for (let chunk = 0; chunk < left.length; chunk += DUCK_CHUNK) {
          const end = Math.min(left.length, chunk + DUCK_CHUNK);
          let power = 0;
          for (let k = chunk; k < end; k++) power += left[k]! ** 2 + right[k]! ** 2;
          const loud = Math.sqrt(power / (2 * (end - chunk))) > DUCK_THRESHOLD;
          const target = music.duck && loud ? DUCKED : 1;
          const before = duck;
          duck += (target - duck) * (target < duck ? DUCK_ATTACK : DUCK_RELEASE);
          for (let k = chunk; k < end; k++) {
            const level =
              musicGainAt(music, track!.frames, length, (block.start + k) / SAMPLES_PER_FRAME) *
              (before + ((duck - before) * (k - chunk + 1)) / (end - chunk));
            left[k]! += sound[0]![k]! * level;
            right[k]! += sound[1]![k]! * level;
          }
        }
      }
      for (const plane of block.channels) for (let k = 0; k < plane.length; k++) plane[k] = limit(plane[k]!);
      yield block;
    }
  } finally {
    await Promise.allSettled([clips.return(undefined), under?.close()]);
  }
}

/** Hands out a track by timeline position, whatever block sizes it arrives in. */
class Feed {
  private blocks: AsyncGenerator<AudioBlock>;
  private block: AudioBlock | null = null;
  private ended = false;

  constructor(blocks: AsyncGenerator<AudioBlock>) {
    this.blocks = blocks;
  }

  async take(start: number, count: number): Promise<Float32Array[]> {
    const out = Array.from({ length: CHANNELS }, () => new Float32Array(count));
    for (;;) {
      if (this.block) {
        const { start: at, channels } = this.block;
        const end = at + channels[0]!.length;
        const first = Math.max(start, at);
        const last = Math.min(start + count, end);
        if (last > first) channels.forEach((plane, i) => out[i]!.set(plane.subarray(first - at, last - at), first - start));
        if (end >= start + count) return out;
      }
      if (this.ended) return out;
      const next = await this.blocks.next();
      this.block = next.done ? null : next.value;
      this.ended = !!next.done;
    }
  }

  close() {
    return this.blocks.return(undefined);
  }
}
