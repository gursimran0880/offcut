import { describe, expect, test } from 'vitest';
import { readProject } from '../../src/core/projectFile.ts';
import type { MediaAsset } from '../../src/core/types.ts';
import { makeZip, readZip } from '../../src/core/zip.ts';

describe('zip', () => {
  const files = [
    { name: 'project.json', data: new Blob(['{"a":1}']) },
    { name: 'videos/1 Plage d’été 🏖.mp4', data: new Blob([Uint8Array.from({ length: 70_000 }, (_, i) => i * 7)]) },
    { name: 'empty', data: new Blob([]) },
  ];

  test('gives back what went in', async () => {
    const seen: number[] = [];
    const out = (await readZip(await makeZip(files, (fraction) => seen.push(fraction))))!;
    expect([...out.keys()]).toEqual(files.map(({ name }) => name));
    for (const { name, data } of files) expect(await out.get(name)!.bytes()).toEqual(await data.bytes());
    expect(seen.at(-1)).toBe(1);
  });

  test('refuses a cut, foreign or tampered file instead of guessing', async () => {
    const zip = await makeZip(files);
    expect(await readZip(zip.slice(0, zip.size - 10))).toBeNull();
    expect(await readZip(zip.slice(100))).toBeNull();
    expect(await readZip(new Blob(['hello, this is not a project file']))).toBeNull();
    expect(await readZip(new Blob([]))).toBeNull();
    // Every single damaged byte outside the videos either still reads or is refused, but never throws.
    const bytes = await zip.bytes();
    for (let i = bytes.length - 260; i < bytes.length; i++) {
      const bad = bytes.slice();
      bad[i]! ^= 0xff;
      await readZip(new Blob([bad]));
    }
  });
});

describe('reading an edit from someone else', () => {
  let n = 0;
  const id = () => `new-${++n}`;
  const video: MediaAsset = { id: 'fresh', name: 'a.mp4', size: 10, frames: 100, width: 1920, height: 1080, hasAudio: true };
  const assets = new Map([['old', video]]);
  const clip = { id: 'c', assetId: 'old', in: 10, out: 60 };

  test('keeps a normal project, under new ids', () => {
    const project = readProject(
      {
        version: 1, id: 'theirs', name: 'Trip', aspect: 'vertical', fit: 'blur', sample: true,
        clips: [{ ...clip, speed: 2, volume: 0, look: { preset: 'glow', warmth: 5 }, placement: { rotate: 90 } }],
        cues: [{ id: 'q', assetId: 'old', start: 1, end: 2, text: 'Hi', words: [{ text: 'Hi', start: 1, end: 2 }] }],
        titles: [{ id: 't', text: 'T', from: 0, to: 30, style: 'box', size: 90, color: '#d9a652', x: 0.5, y: 0.1 }],
        captionStyle: { visible: false, position: 'top', size: 70, preset: 'box' },
      },
      assets, id,
    )!;
    expect(project).toMatchObject({
      name: 'Trip', aspect: 'vertical', fit: 'blur', assets: { fresh: video },
      clips: [{ assetId: 'fresh', in: 10, out: 60, speed: 2, volume: 0, look: { preset: 'glow', warmth: 5 }, placement: { rotate: 90 } }],
      cues: [{ assetId: 'fresh', text: 'Hi', words: [{ text: 'Hi' }] }],
      titles: [{ style: 'box', color: '#d9a652' }],
      captionStyle: { visible: false, position: 'top', size: 70, preset: 'box' },
    });
    expect(project.sample).toBeUndefined();
    for (const item of [project, ...project.clips, ...project.cues, ...project.titles!]) expect(item.id).toMatch(/^new-/);
  });

  test('drops or corrects anything that does not fit', () => {
    const project = readProject(
      {
        version: 1, name: 42, aspect: 'round', fit: {}, captionStyle: null, music: { assetId: 'nowhere' },
        clips: [
          { ...clip, out: 1e9, speed: 1000, volume: 'loud', fadeIn: -5, look: { preset: 'evil', brightness: NaN }, placement: 'x' },
          { ...clip, assetId: 'missing' }, { ...clip, in: 60, out: 60 }, { ...clip, in: null }, null, 'text',
        ],
        cues: [{ assetId: 'old', start: 5, end: 1, text: 'backwards' }, { assetId: 'old', start: 0, end: 1, text: { a: 1 }, words: 'no' }],
        titles: [{ from: 0, to: 10, color: 'url(https://example.com)', style: 'neon', size: 1e9 }, { from: 5, to: 5 }],
      },
      assets, id,
    )!;
    expect(project.clips).toEqual([{ id: expect.any(String), assetId: 'fresh', in: 10, out: 100, speed: 4, fadeIn: 0 }]);
    expect(project.cues).toEqual([{ id: expect.any(String), assetId: 'fresh', start: 0, end: 1, text: '' }]);
    expect(project.titles).toEqual([expect.objectContaining({ color: '#ffffff', style: 'plain', size: 300, text: '' })]);
    expect(project).toMatchObject({ name: 'Untitled', aspect: 'landscape', fit: 'contain', captionStyle: { visible: true, position: 'bottom', size: 64 } });
    expect(project.music).toBeUndefined();
  });

  test('refuses what is not a project of this version', () => {
    for (const value of [null, 'x', [], {}, { version: 2 }]) expect(readProject(value, assets, id)).toBeNull();
  });
});
