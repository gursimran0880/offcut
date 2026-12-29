/**
 * Makes docs/how-offcut-works.pdf from tools/guide/. Needs only Chrome: node tools/guide.ts.
 * It stops if words do not fit, boxes overlap or an arrow runs through a box.
 * Add a folder name to also get a picture of every page: node tools/guide.ts .tmp/guide
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import ffmpeg from 'ffmpeg-static';
import { keyRow, pages, type Facts } from './guide/pages.ts';

const OUT = 'docs/how-offcut-works.pdf';
const DATE = '29 December 2026';
const dataUrl = (path: string, type: string) => `data:${type};base64,${readFileSync(path).toString('base64')}`;
const facts: Facts = {
  logo: dataUrl('docs/brand/logo-colour-on-dark.svg', 'image/svg+xml'),
  /** As JPEG, which a PDF can hold as it is. Other kinds are stored several times larger. */
  picture: (path) =>
    `data:image/jpeg;base64,${execFileSync(ffmpeg as unknown as string, ['-loglevel', 'error', '-i', path, '-c:v', 'mjpeg', '-q:v', '3', '-f', 'image2pipe', '-']).toString('base64')}`,
  count(folder) {
    const all = execFileSync('git', ['ls-files', folder], { encoding: 'utf8' }).split('\n').filter((name) => /\.(tsx?|css)$/.test(name));
    return { files: all.length, lines: all.reduce((sum, name) => sum + readFileSync(name, 'utf8').split('\n').length - 1, 0) };
  },
};

const all = Object.entries(pages(facts));
const total = all.length + 2;
const foot = (n: number) => `<div class="foot"><a href="#start">How Offcut works</a><span>${n} of ${total}</span></div>`;

const cover = `<section class="page cover" id="cover"><img class="light" src="${facts.picture('src/landing/glow.webp')}" alt=""><img class="logo" src="${facts.logo}" alt="Offcut">
  <h1>How Offcut works</h1><p>The whole project explained in pictures and plain words. You do not need to know anything about computers.</p>
  <p class="date">${DATE} &nbsp; <a href="https://offcut-app.pages.dev">offcut-app.pages.dev</a></p></section>`;

const start = `<section class="page" id="start"><h1>Start here</h1>
  <p class="lead">Offcut is a video editor that works inside your web browser. This guide shows how it is built, one idea on each page.</p>
  <div class="body"><div class="abs" style="left:0;top:0;width:430px"><h2 style="margin-bottom:12px">What the shapes mean</h2><div class="key">
    ${keyRow('you', 'Orange, round', 'Something <b>you</b> do')}${keyRow('does', 'Dark green', 'Something <b>Offcut</b> does for you')}${keyRow('keep', 'Light green', 'Something that is <b>kept</b>, like a file')}
    ${keyRow('ask', 'Pointed', 'A <b>question</b>. The answer decides which way to go')}${keyRow('net', 'Blue, dashed', 'Something on the <b>internet</b>, outside your computer')}${keyRow('stop', 'Red', 'Something <b>stops</b> or is removed')}${keyRow('plain', 'White', 'Just a <b>thing</b> or a place')}</div>
    <h2 style="margin:24px 0 4px">How to read a page</h2><p style="font-size:13.5px;color:var(--soft)">Follow the arrows. If you are in a hurry, read only the title and the sentence under it. The line at the bottom, <b>In the code</b>, is for programmers, so feel free to skip it.</p></div>
    <div class="abs" style="left:480px;right:0;top:0"><h2 style="margin-bottom:6px">What is inside</h2><ol class="contents">${all.map(([id, page], i) => `<li><a href="#${id}">${page.short ?? page.title}<span>${i + 3}</span></a></li>`).join('')}</ol></div>
  </div>${foot(2)}</section>`;

const font = dataUrl('node_modules/@fontsource-variable/google-sans-flex/files/google-sans-flex-latin-rond-normal.woff2', 'font/woff2');
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>How Offcut works</title>
  <style>@font-face{font-family:Guide;font-weight:1 1000;src:url(${font})}${readFileSync('tools/guide/guide.css', 'utf8')}</style></head><body>${cover}${start}
  ${all.map(([id, page], i) => `<section class="page" id="${id}"><h1>${page.title}</h1><p class="lead">${page.lead}</p><div class="body">${page.body}</div><p class="code"><b>In the code</b><span>${page.code}</span></p>${foot(i + 3)}</section>`).join('')}</body></html>`;

/** Everything a person would notice at a glance, found by measuring. Runs in the page. */
function findProblems(): string[] {
  const problems: string[] = [];
  type Box = { left: number; top: number; right: number; bottom: number };
  const hit = (a: Box, b: Box, gap = 0) => a.left < b.right - gap && b.left < a.right - gap && a.top < b.bottom - gap && b.top < a.bottom - gap;
  for (const page of document.querySelectorAll<HTMLElement>('.page')) {
    const say = (text: string) => problems.push(`${page.id}: ${text}`);
    const edge = page.getBoundingClientRect();
    const code = page.querySelector('.code')?.getBoundingClientRect().top ?? edge.bottom - 40;
    const body = page.querySelector('.body');
    if (!body) continue;
    const above = page.querySelector('.lead')!.getBoundingClientRect().bottom;
    if (above > body.getBoundingClientRect().top - 8) say('the introduction touches the drawing');
    const range = document.createRange();
    const texts: { box: DOMRect; text: string; parent: Element }[] = [];
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent!.trim() || node.parentElement!.closest('.layer')) continue;
      range.selectNodeContents(node);
      for (const box of range.getClientRects()) texts.push({ box, text: node.textContent!.trim().slice(0, 40), parent: node.parentElement! });
    }
    for (const { box, text, parent } of texts) {
      if (box.bottom > code || box.right > edge.right - 40 || box.left < edge.left + 40) say(`“${text}” runs off its space`);
      const holder = parent.closest('.node')?.getBoundingClientRect();
      const slack = parent.closest('.node.ask') ? 14 : 6;
      if (holder && (box.top < holder.top + 2 || box.bottom > holder.bottom - 2 || box.left < holder.left + slack || box.right > holder.right - slack)) say(`“${text}” does not fit its box`);
    }
    for (let i = 0; i < texts.length; i++) {
      for (let j = i + 1; j < texts.length; j++) {
        if (texts[i]!.parent !== texts[j]!.parent && hit(texts[i]!.box, texts[j]!.box, 2)) say(`“${texts[i]!.text}” and “${texts[j]!.text}” overlap`);
      }
    }
    for (const drawing of page.querySelectorAll('.flow')) {
      const nodes = [...drawing.querySelectorAll<HTMLElement>('.node')].map((el) => ({ id: el.dataset.id!, box: el.getBoundingClientRect() }));
      nodes.forEach((a, i) => nodes.slice(i + 1).forEach((b) => hit(a.box, b.box) && say(`boxes ${a.id} and ${b.id} overlap`)));
      for (const label of drawing.querySelectorAll('.edge-label')) {
        for (const node of nodes) if (hit(label.getBoundingClientRect(), node.box)) say(`label “${label.textContent}” covers box ${node.id}`);
      }
      const origin = drawing.getBoundingClientRect();
      for (const path of drawing.querySelectorAll<SVGPathElement>('.arrows > path')) {
        const length = path.getTotalLength();
        if (length < 18) say(`arrow ${path.dataset.from} to ${path.dataset.to} is too short`);
        const crossed = new Set<string>();
        for (let at = 0; at <= length; at += 4) {
          const { x, y } = path.getPointAtLength(at);
          const dot = { left: origin.left + x, right: origin.left + x, top: origin.top + y, bottom: origin.top + y };
          for (const node of nodes) if (hit(dot, node.box, 2)) crossed.add(node.id);
        }
        for (const id of crossed) say(`arrow ${path.dataset.from} to ${path.dataset.to} runs through ${id}`);
      }
    }
  }
  return [...new Set(problems)];
}

const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 1123, height: 794 }, deviceScaleFactor: 1.5 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const problems = await page.evaluate(findProblems);
  const folder = process.argv[2];
  if (folder) {
    mkdirSync(folder, { recursive: true });
    const sheets = await page.locator('.page').all();
    for (const [i, sheet] of sheets.entries()) await sheet.screenshot({ path: `${folder}/${String(i + 1).padStart(2, '0')}.png` });
  }
  await page.pdf({ path: OUT, preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
  console.log(problems.length ? problems.join('\n') : `${OUT}: ${total} pages, everything fits`);
  if (problems.length) process.exitCode = 1;
} finally {
  await browser.close();
}
