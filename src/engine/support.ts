import { canEncodeVideo } from 'mediabunny';

export interface Support {
  ok: boolean;
  missing: string[];
  /** Runs, but has not been tested here. */
  untested: boolean;
}

/** Checks what the editor cannot work without, in words a person can act on. */
export async function checkSupport(): Promise<Support> {
  const missing: string[] = [];
  if (!window.isSecureContext) missing.push('a secure (https) connection');
  if (!('VideoDecoder' in window) || !('AudioDecoder' in window)) missing.push('reading video frame by frame (WebCodecs)');
  if (!('OffscreenCanvas' in window) || !('transferControlToOffscreen' in HTMLCanvasElement.prototype)) {
    missing.push('drawing in the background (OffscreenCanvas)');
  }
  if (!navigator.storage?.getDirectory) missing.push('private file storage');
  if (typeof Promise.withResolvers !== 'function' || !('toSpliced' in Array.prototype)) missing.push('recent JavaScript features');
  if (!('VideoEncoder' in window)) missing.push('creating video files (WebCodecs)');
  else {
    // Asking about hardware first makes a freshly started browser take about three seconds to answer.
    const h264 =
      (await canEncodeVideo('avc', { hardwareAcceleration: 'prefer-software' }).catch(() => false)) ||
      (await canEncodeVideo('avc').catch(() => false));
    if (!h264) missing.push('creating H.264 video');
  }
  const brands = (navigator as { userAgentData?: { brands: { brand: string }[]; mobile: boolean } }).userAgentData;
  const tested = !!brands && !brands.mobile && brands.brands.some(({ brand }) => /Google Chrome|Microsoft Edge/.test(brand));
  return { ok: missing.length === 0, missing, untested: !tested };
}
