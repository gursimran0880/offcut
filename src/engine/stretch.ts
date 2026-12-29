/** Samples at 48 kHz: 40 ms windows that overlap by half, joined within 10 ms of the ideal place. */
const HOP = 960;
const WINDOW = HOP * 2;
const SEARCH = 480;
/** Comparing every fourth sample finds the same join at a fraction of the work. */
const STRIDE = 4;

type Read = (at: number, count: number, keepFrom: number) => Promise<Float32Array[]>;

const RISE = Float32Array.from({ length: HOP }, (_, i) => 0.5 - 0.5 * Math.cos((Math.PI * (i + 0.5)) / HOP));

/**
 * Plays sound faster or slower without changing its pitch (WSOLA). Short windows of the
 * source are laid over each other at a new spacing, each shifted slightly to where its
 * wave best continues the one before.
 */
export class Stretcher {
  static readonly LEAD = SEARCH;
  static readonly TAIL = WINDOW + SEARCH;

  private speed: number;
  private hops = 0;
  /** Second half of the last window, still waiting for the next one to overlap it. */
  private tail: Float32Array[] | null = null;
  private ready: Float32Array[];

  constructor(speed: number, channels: number) {
    this.speed = speed;
    this.ready = Array.from({ length: channels }, () => new Float32Array(0));
  }

  /** The next `count` output samples of every channel. */
  async next(count: number, read: Read): Promise<Float32Array[]> {
    const parts: Float32Array[][] = [this.ready];
    let have = this.ready[0]!.length;
    while (have < count) {
      parts.push(await this.hop(read));
      have += HOP;
    }
    const joined = this.ready.map((_, channel) => {
      const plane = new Float32Array(have);
      let at = 0;
      for (const part of parts) {
        plane.set(part[channel]!, at);
        at += part[channel]!.length;
      }
      return plane;
    });
    this.ready = joined.map((plane) => plane.slice(count));
    return joined.map((plane) => plane.slice(0, count));
  }

  private async hop(read: Read): Promise<Float32Array[]> {
    const ideal = Math.round(this.hops++ * HOP * this.speed);
    const start = ideal - SEARCH;
    const nextStart = Math.round(this.hops * HOP * this.speed) - SEARCH;
    const source = await read(start, WINDOW + 2 * SEARCH, Math.min(start, nextStart));
    const shift = this.tail ? bestShift(this.tail, source) : SEARCH;
    const out = source.map((plane, channel) => {
      const mixed = plane.slice(shift, shift + HOP);
      const before = this.tail?.[channel];
      if (before) for (let i = 0; i < HOP; i++) mixed[i] = mixed[i]! * RISE[i]! + before[i]! * (1 - RISE[i]!);
      return mixed;
    });
    this.tail = source.map((plane) => plane.slice(shift + HOP, shift + WINDOW));
    return out;
  }
}

/** Where in `source` the wave looks most like `tail`, the natural continuation. */
function bestShift(tail: Float32Array[], source: Float32Array[]): number {
  const score = (shift: number) => {
    let match = 0;
    let energy = 1e-9;
    tail.forEach((plane, channel) => {
      const other = source[channel]!;
      for (let i = 0; i < HOP; i += STRIDE) {
        const value = other[shift + i]!;
        match += plane[i]! * value;
        energy += value * value;
      }
    });
    return match / Math.sqrt(energy);
  };
  let best = SEARCH;
  let top = score(SEARCH);
  const consider = (shift: number) => {
    const value = score(shift);
    if (value > top) {
      top = value;
      best = shift;
    }
  };
  for (let shift = 0; shift <= 2 * SEARCH; shift += STRIDE) consider(shift);
  const coarse = best;
  for (let shift = Math.max(0, coarse - 3); shift <= Math.min(2 * SEARCH, coarse + 3); shift++) consider(shift);
  return best;
}
