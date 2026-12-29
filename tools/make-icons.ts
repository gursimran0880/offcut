/** Redraws the PNG icons and the link preview from the SVG files: node tools/make-icons.ts. */
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const GREEN = '#0B2D1B';
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url));
const embed = (path: string, type: string) => `data:${type};base64,${read(path).toString('base64')}`;

const icon = embed('public/icon.svg', 'image/svg+xml');
const mark = embed('docs/brand/mark-colour-on-dark.svg', 'image/svg+xml');
const logo = embed('docs/brand/logo-colour-on-dark.svg', 'image/svg+xml');
const font = embed('node_modules/@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2', 'font/woff2');

/** A square filled to its edges, for systems that cut icons to their own shape. */
const fullBleed = (share: number) =>
  `<body style="background:${GREEN};display:grid;place-items:center;height:100vh"><img src="${mark}" style="width:${share * 100}%">`;

/** The light lies along the mark's own 1:2 cut. The grain hides banding in the soft colours. */
const social = `
<style>
  @font-face { font-family: Archivo; src: url(${font}); font-weight: 100 900 }
  body { background: ${GREEN}; overflow: hidden; font-family: Archivo; color: #EEF1D6 }
  i { position: absolute; transform: rotate(26.565deg) }
  .grain { position: absolute; inset: 0; mix-blend-mode: soft-light; opacity: .4 }
  img { position: absolute; left: 80px; top: 176px; height: 136px }
  p { position: absolute; left: 90px; top: 362px; width: 620px; margin: 0; font-size: 46px; line-height: 1.22; font-weight: 500; letter-spacing: -.01em }
</style>
<i style="left:640px;top:-260px;width:420px;height:1150px;background:#4E7A4A;filter:blur(90px);opacity:.75"></i>
<i style="left:930px;top:-330px;width:300px;height:1000px;background:#D9A652;filter:blur(80px)"></i>
<i style="left:1010px;top:-60px;width:60px;height:560px;background:#F0BE68;filter:blur(46px);opacity:.8"></i>
<i style="left:1120px;top:260px;width:420px;height:800px;background:#071D12;filter:blur(80px);opacity:.9"></i>
<svg class="grain" width="1200" height="630"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="7"/><feColorMatrix type="saturate" values="0"/></filter><rect width="1200" height="630" filter="url(#g)"/></svg>
<img src="${logo}">
<p>Trim, caption and export video in your browser</p>`;

const browser = await chromium.launch({ channel: 'chrome' });

async function draw(path: string, width: number, height: number, html: string) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<!doctype html><style>body { margin: 0 } img { display: block }</style>${html}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path, omitBackground: true });
  await page.close();
}

await Promise.all([
  draw('public/icon-192.png', 192, 192, `<img src="${icon}" width="192">`),
  draw('public/icon-512.png', 512, 512, `<img src="${icon}" width="512">`),
  // A maskable icon may lose everything outside a centred circle 80% as wide as the picture.
  draw('public/icon-maskable.png', 512, 512, fullBleed(0.66)),
  draw('public/apple-touch-icon.png', 180, 180, fullBleed(0.76)),
  draw('public/social.png', 1200, 630, social),
]);
await browser.close();
