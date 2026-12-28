/** Taps on each side of the centre of the windowed-sinc filter. */
const HALF_TAPS = 16;
const PHASES = 256;

const kernels = new Map<number, Float32Array>();

function kernelFor(cutoff: number): Float32Array {
  const cached = kernels.get(cutoff);
  if (cached) return cached;
  const reach = reachFor(cutoff);
  const table = new Float32Array(reach * PHASES + 2);
  for (let i = 0; i <= reach * PHASES; i++) {
    const x = i / PHASES;
    const sinc = x === 0 ? 1 : Math.sin(Math.PI * x * cutoff) / (Math.PI * x * cutoff);
    const w = x / reach;
    const blackman = 0.42 + 0.5 * Math.cos(Math.PI * w) + 0.08 * Math.cos(2 * Math.PI * w);
    table[i] = cutoff * sinc * blackman;
  }
  kernels.set(cutoff, table);
  return table;
}

const reachFor = (cutoff: number) => Math.ceil(HALF_TAPS / cutoff);

/** Source samples needed either side of a position when converting between two rates. */
export function resampleReach(fromRate: number, toRate: number): number {
  return fromRate === toRate ? 1 : reachFor(Math.min(1, toRate / fromRate)) + 1;
}

/**
 * Fills `out` with band-limited samples of `source`. `source[0]` sits at sample
 * position `sourceStart`; output sample k is read at `position + k * fromRate / toRate`.
 * Positions outside the source read as silence.
 */
export function resampleInto(
  out: Float32Array,
  source: Float32Array,
  sourceStart: number,
  position: number,
  fromRate: number,
  toRate: number,
): void {
  if (fromRate === toRate) {
    const offset = Math.round(position) - sourceStart;
    for (let k = 0; k < out.length; k++) out[k] = source[offset + k] ?? 0;
    return;
  }
  const step = fromRate / toRate;
  const cutoff = Math.min(1, toRate / fromRate);
  const reach = reachFor(cutoff);
  const kernel = kernelFor(cutoff);
  for (let k = 0; k < out.length; k++) {
    const centre = position + k * step - sourceStart;
    const first = Math.max(0, Math.ceil(centre - reach));
    const last = Math.min(source.length - 1, Math.floor(centre + reach));
    let sum = 0;
    for (let i = first; i <= last; i++) {
      const at = Math.abs(i - centre) * PHASES;
      const slot = at | 0;
      const a = kernel[slot]!;
      sum += source[i]! * (a + (kernel[slot + 1]! - a) * (at - slot));
    }
    out[k] = sum;
  }
}
