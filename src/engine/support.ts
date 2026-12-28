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
    const h264 = await VideoEncoder.isConfigSupported({ codec: 'avc1.64001f', width: 1280, height: 720, framerate: 30, bitrate: 4e6 }).catch(() => null);
    if (!h264?.supported) missing.push('creating H.264 video');
  }
  const brands = (navigator as { userAgentData?: { brands: { brand: string }[]; mobile: boolean } }).userAgentData;
  const tested = !!brands && !brands.mobile && brands.brands.some(({ brand }) => /Google Chrome|Microsoft Edge/.test(brand));
  return { ok: missing.length === 0, missing, untested: !tested };
}
