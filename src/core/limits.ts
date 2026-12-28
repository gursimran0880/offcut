import { FPS, type MediaAsset } from './types.ts';

const GB = 1024 ** 3;
const LARGE_FILE = 1 * GB;
const LONG_SECONDS = 10 * 60;
const FULL_HD = 1920 * 1088;

export const formatBytes = (bytes: number) =>
  bytes >= GB
    ? `${(bytes / GB).toFixed(1)} GB`
    : bytes >= 1024 ** 2
      ? `${Math.round(bytes / 1024 ** 2)} MB`
      : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export interface FileVerdict {
  level: 'ok' | 'warn' | 'block';
  reasons: string[];
}

/** Decides whether a video is comfortable, slow, or too big for this device. */
export function checkFile(
  media: Pick<MediaAsset, 'size' | 'frames' | 'width' | 'height'>,
  freeBytes: number,
): FileVerdict {
  // An export of the same clip needs room as well as the saved copy.
  if (media.size * 1.5 > freeBytes) {
    return {
      level: 'block',
      reasons: [
        `This video is ${formatBytes(media.size)}, but the browser only has ${formatBytes(freeBytes)} free for Offcut. Free some disk space or use a shorter clip.`,
      ],
    };
  }
  const reasons: string[] = [];
  if (media.size > LARGE_FILE) reasons.push(`It is ${formatBytes(media.size)}, so saving a copy on this device will take a while.`);
  if (media.frames / FPS > LONG_SECONDS) {
    reasons.push(`It is ${Math.round(media.frames / FPS / 60)} minutes long. Offcut is built for short clips, so captions and export will be slow.`);
  }
  if (media.width * media.height > FULL_HD) {
    reasons.push(`It is ${media.width} × ${media.height}. Scrubbing may stutter, and exports are made at 1080p or smaller.`);
  }
  return { level: reasons.length ? 'warn' : 'ok', reasons };
}

/** Bytes an export will need, with a little room to spare. */
export const estimateExportBytes = (width: number, height: number, frames: number) =>
  ((width * height * 4 + 160_000) / 8) * (frames / FPS) * 1.1;
