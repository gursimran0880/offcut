/**
 * Retakes the landing page's pictures from the built site and the sample video:
 * npm run build, npm run preview, then node tools/landing-pictures.ts. Commit what it writes.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Page } from '@playwright/test';
import ffmpeg from 'ffmpeg-static';

const OUT = 'src/landing';
const work = mkdtempSync(join(tmpdir(), 'offcut-landing-'));

const save = (name: string, quality: number, input: string[], filter = 'null') =>
  execFileSync(ffmpeg as unknown as string, [
    '-loglevel', 'error', '-y', ...input, '-frames:v', '1', '-vf', filter, '-c:v', 'libwebp', '-quality', String(quality), `${OUT}/${name}.webp`,
  ]);

/** Green-to-amber light falling on a cut edge: soft on one side, crisp on the other, with film grain. */
const drawGlow = (page: Page) =>
  page.evaluate(() => {
    const [width, height] = [1800, 1100];
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const context = canvas.getContext('2d')!;
    const image = context.createImageData(width, height);
    const stops = [
      [0, 7, 16, 11], [0.22, 11, 45, 27], [0.5, 62, 104, 62], [0.72, 190, 146, 66], [0.88, 224, 172, 84], [1, 245, 212, 140],
    ];
    const colour = (t: number, channel: number) => {
      const i = Math.max(1, stops.findIndex(([at]) => t <= at!));
      const [a, b] = [stops[i - 1]!, stops[i]!];
      return a[channel]! + ((b[channel]! - a[channel]!) * (t - a[0]!)) / (b[0]! - a[0]!);
    };
    const fall = (d: number, before: number, after: number) => Math.exp(-((d / (d < 0 ? before : after)) ** 2));
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const [u, v] = [x / height, y / height];
        // Distance along and across the logo's own slant, one unit across for every two up.
        const along = (2 * v - u) / Math.sqrt(5);
        const across = (2 * u + v) / Math.sqrt(5) + 0.05 * Math.sin(along * 2.6 + 0.6) + 0.025 * Math.sin(along * 5.1 + u * 1.7);
        const edge = fall(1.42 - across, 0.05 + 0.05 * Math.abs(along), 0.62) * (0.98 - 0.25 * Math.max(0, along));
        const second = fall(1.66 - across, 0.1, 0.2) * 0.33 * (1 - 0.5 * along);
        const haze = 0.16 * fall(0.72 - across, 0.3, 0.5);
        const light = (0.06 + 0.78 * edge + second + haze) * (1 - 0.35 * Math.max(0, v - 0.55));
        const grain = (random() + random() - 1) * 15;
        const at = (y * width + x) * 4;
        for (let c = 0; c < 3; c++) image.data[at + c] = colour(Math.min(1, Math.max(0, light)), c + 1) + grain;
        image.data[at + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    return canvas.toDataURL('image/png').split(',')[1]!;
  });

const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  writeFileSync(join(work, 'glow.png'), await drawGlow(page), 'base64');
  save('glow', 70, ['-i', join(work, 'glow.png')]);

  await page.goto(`http://localhost:${process.env.OFFCUT_PORT ?? 3003}/edit`);
  await page.waitForSelector('[data-ready=true]');
  await page.getByRole('tab', { name: 'Captions' }).click();
  for (let i = 0; i < 7; i++) await page.keyboard.press('Shift+ArrowRight');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(work, 'editor.png') });
  await page.locator('.timeline').screenshot({ path: join(work, 'timeline.png') });
  save('editor', 84, ['-i', join(work, 'editor.png')], 'scale=2240:-2');
  save('timeline', 84, ['-i', join(work, 'timeline.png')], 'crop=iw:iw*0.1275:0:0,scale=2240:-2');

  // One moment for each caption in the page's example.
  [0.8, 3, 5, 7.2].forEach((second, i) => save(`launch-${i + 1}`, 82, ['-ss', String(second), '-i', 'public/sample/launch.mp4']));
} finally {
  await browser.close();
  rmSync(work, { recursive: true });
}
