/**
 * Just enough of the ZIP format to put a project and its videos in one file. Nothing is
 * compressed, because videos already are. That also means the parts of a big file are
 * pointed at rather than copied into memory, and any unzip program can get the videos out.
 */

const MAX = 0xffffffff;
export const ZIP_LIMIT = MAX;

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

async function checksum(blob: Blob, onBytes: (count: number) => void): Promise<number> {
  let crc = -1;
  const reader = blob.stream().getReader();
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    for (const byte of part.value) crc = TABLE[(crc ^ byte) & 255]! ^ (crc >>> 8);
    onBytes(part.value.length);
  }
  return ~crc >>> 0;
}

const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;
const UTF8_NAMES = 0x0800;
/** 1 January 1980, the earliest date the format has. */
const NO_DATE = 0x21;

function record(size: number, fields: readonly (readonly [at: number, bytes: 2 | 4, value: number])[]) {
  const view = new DataView(new ArrayBuffer(size));
  for (const [at, bytes, value] of fields) bytes === 2 ? view.setUint16(at, value, true) : view.setUint32(at, value, true);
  return view.buffer;
}

export async function makeZip(files: readonly { name: string; data: Blob }[], onProgress: (fraction: number) => void = () => {}): Promise<Blob> {
  const total = files.reduce((sum, { data }) => sum + data.size, 0);
  if (total > MAX - 1024 * 1024) throw new RangeError('Too big for a ZIP file');
  const body: BlobPart[] = [];
  const index: BlobPart[] = [];
  let at = 0;
  let indexSize = 0;
  let read = 0;
  for (const { name, data } of files) {
    const label = new TextEncoder().encode(name);
    const crc = await checksum(data, (count) => onProgress((read += count) / total));
    body.push(
      record(30, [[0, 4, LOCAL], [4, 2, 20], [6, 2, UTF8_NAMES], [12, 2, NO_DATE], [14, 4, crc], [18, 4, data.size], [22, 4, data.size], [26, 2, label.length]]),
      label, data,
    );
    index.push(
      record(46, [[0, 4, CENTRAL], [4, 2, 20], [6, 2, 20], [8, 2, UTF8_NAMES], [14, 2, NO_DATE], [16, 4, crc], [20, 4, data.size], [24, 4, data.size], [28, 2, label.length], [42, 4, at]]),
      label,
    );
    at += 30 + label.length + data.size;
    indexSize += 46 + label.length;
  }
  const end = record(22, [[0, 4, END], [8, 2, files.length], [10, 2, files.length], [12, 4, indexSize], [16, 4, at]]);
  return new Blob([...body, ...index, end], { type: 'application/zip' });
}

/** The files inside, or null if this is not a ZIP that `makeZip` could have made. */
export async function readZip(zip: Blob): Promise<Map<string, Blob> | null> {
  const view = async (from: number, to: number) => new DataView(await zip.slice(from, to).arrayBuffer());
  if (zip.size < 22) return null;
  const end = await view(zip.size - 22, zip.size);
  if (end.getUint32(0, true) !== END) return null;
  const [count, indexSize, indexAt] = [end.getUint16(10, true), end.getUint32(12, true), end.getUint32(16, true)];
  if (indexAt + indexSize > zip.size - 22) return null;
  const index = await view(indexAt, indexAt + indexSize);
  const files = new Map<string, Blob>();
  for (let i = 0, p = 0; i < count; i++) {
    if (p + 46 > index.byteLength || index.getUint32(p, true) !== CENTRAL) return null;
    const [method, size, nameSize, at] = [index.getUint16(p + 10, true), index.getUint32(p + 24, true), index.getUint16(p + 28, true), index.getUint32(p + 42, true)];
    if (method !== 0 || p + 46 + nameSize > index.byteLength) return null;
    const name = new TextDecoder().decode(new Uint8Array(index.buffer, p + 46, nameSize));
    if (at + 30 > indexAt) return null;
    const local = await view(at, at + 30);
    const from = at + 30 + local.getUint16(26, true) + local.getUint16(28, true);
    if (local.getUint32(0, true) !== LOCAL || from + size > indexAt) return null;
    files.set(name, zip.slice(from, from + size));
    p += 46 + nameSize + index.getUint16(p + 30, true) + index.getUint16(p + 32, true);
  }
  return files;
}
