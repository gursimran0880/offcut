import { area, flow, type Node } from './draw.ts';

/** What the guide says. Facts are from the code and README; check them here when those change. */

export interface Page {
  title: string;
  lead: string;
  body: string;
  /** Where to find it in the code, for the curious. */
  code: string;
  /** Shorter name for the contents list. */
  short?: string;
}

export interface Facts {
  logo: string;
  /** Data addresses of pictures, by file name. */
  picture(path: string): string;
  /** Files and lines in a folder. */
  count(folder: string): { files: number; lines: number };
}

const at = (x: number, y: number, w: number, h: number): Node['at'] => [x, y, w, h];
const points = (top: number, ...items: [string, string][]) =>
  `<div class="points abs" style="left:0;right:0;top:${top}px">${items.map(([title, text]) => `<div><h2>${title}</h2><p>${text}</p></div>`).join('')}</div>`;
const go = (page: string, text: string) => `<a href="#${page}">${text}</a>`;

export function pages({ picture, count }: Facts): Record<string, Page> {
  return {
    screen: {
      title: 'What you see when you open it',
      short: 'What you see on the screen',
      lead: 'Offcut is a website that edits videos. You cut them, add captions and music, and get a finished video file. All of it happens on this one screen.',
      body: `
        <div class="shot abs" style="left:0;top:0;width:690px"><img src="${picture('src/landing/editor.webp')}" alt="The Offcut editor">
          ${([[16.6, 3], [3, 21.5], [16, 47], [53.5, 27], [90.5, 43], [55, 83.5], [90.4, 3]] as const).map(([x, y], i) => `<span class="pin" style="left:${x}%;top:${y}%">${i + 1}</span>`).join('')}
        </div>
        <ol class="pinned abs" style="left:722px;right:0;top:0">
          ${[
            ['Projects', 'Every video you have worked on. Open, copy or delete one here.'],
            ['Tools', 'Pick what to work on: videos, captions, text, music or colour.'],
            ['The open tool', 'Shows whatever you picked. Here it is the list of captions.'],
            ['The picture', 'Your video as it looks right now, with captions and text on it.'],
            ['Settings', 'Speed, volume, fades and position of the piece you clicked.'],
            ['The timeline', 'Your video laid out from left to right, like a strip of film. Each row is one kind of thing.'],
            ['Export', 'Makes the finished video file and saves it to your computer.'],
          ].map(([title, text], i) => `<li><span class="pin">${i + 1}</span><span><b>${title}.</b> ${text}</span></li>`).join('')}
        </ol>
        <p class="abs" style="left:0;top:452px;width:690px;font-size:13.5px;color:var(--soft)">The thin orange line on the timeline is the <b>playhead</b>. It marks the moment you are looking at. Everything in this guide explains what happens behind this screen.</p>`,
      code: 'The screen is built in <code>src/ui</code>. Each area has its own file, such as <code>Timeline.tsx</code>, <code>CaptionPanel.tsx</code> and <code>TopBar.tsx</code>.',
    },

    idea: {
      title: 'The big idea: your video never leaves your computer',
      short: 'The big idea',
      lead: 'Many online editors send your video to a company’s computers, which do the work. Offcut sends the <b>tools to you</b> instead, and your own computer does the work.',
      body: flow(1018, 390, 'An online editor uploads your video. Offcut keeps it on your computer.', [
        { id: 'a1', kind: 'plain', at: at(30, 62, 170, 64), title: 'Your video', icon: 'film' },
        { id: 'a2', kind: 'net', at: at(394, 62, 310, 64), title: 'A company’s computers', text: 'Your video is copied here and edited', icon: 'globe' },
        { id: 'a3', kind: 'plain', at: at(818, 62, 170, 64), title: 'Finished video', icon: 'check' },
        { id: 'b0', kind: 'net', at: at(394, 190, 310, 60), title: 'Offcut’s website', text: 'Sends the tools, like a toolbox by post', icon: 'globe' },
        { id: 'b1', kind: 'plain', at: at(30, 304, 170, 64), title: 'Your video', icon: 'film' },
        { id: 'b2', kind: 'does', at: at(394, 304, 310, 64), title: 'Your browser does the work', text: 'Chrome or Edge, on your computer', icon: 'cut' },
        { id: 'b3', kind: 'plain', at: at(818, 304, 170, 64), title: 'Finished video', icon: 'check' },
      ], [
        { from: 'a1', to: 'a2', label: 'upload and wait' }, { from: 'a2', to: 'a3', label: 'download' },
        { from: 'b0', to: 'b2' }, { from: 'b1', to: 'b2', label: 'stays here' }, { from: 'b2', to: 'b3', label: 'stays here' },
      ], area(at(0, 0, 1018, 146), 'A usual online editor') + area(at(0, 270, 1018, 118), 'Offcut: everything in this box is your computer')) + points(416,
        ['Private', 'Nobody else gets a copy of your video. Offcut has no place it could be uploaded to.'],
        ['Free to run', 'The website only hands out files. It has no expensive video machines to pay for.'],
        ['The catch', 'Speed depends on your computer. A fast laptop finishes sooner than a slow one.'],
      ),
      code: 'There is no server code anywhere in the project. The website is a folder of plain files, and <code>public/_headers</code> limits what the page may connect to.',
    },

    journey: {
      title: 'The journey of one video, in six steps',
      short: 'The journey of one video',
      lead: 'This is the whole story in one picture. Each step has its own page later, so you can jump to the part you care about.',
      body: flow(1018, 520, 'Add, check, cut, caption, decorate, export', [
        { id: 'add', kind: 'you', at: at(20, 20, 270, 118), title: '1. You add a video', text: `Drop a file on the page. Nothing is sent anywhere. ${go('adding', 'See Adding a video')}`, icon: 'film' },
        { id: 'check', kind: 'does', at: at(374, 20, 270, 118), title: '2. Offcut checks it', text: 'Can it be opened? Is there room? Then it keeps a private copy on your disk.', icon: 'shield' },
        { id: 'cut', kind: 'you', at: at(728, 20, 270, 118), title: '3. You cut and arrange', text: `Your original is never changed. ${go('recipe', 'See Editing')}`, icon: 'cut' },
        { id: 'cap', kind: 'does', at: at(728, 214, 270, 118), title: '4. Offcut writes captions', text: `It listens to the talking and types the words. ${go('captions', 'See Automatic captions')}`, icon: 'words' },
        { id: 'deco', kind: 'you', at: at(374, 214, 270, 118), title: '5. You decorate', text: `Add text, music and colour. ${go('layers', 'See Painting a picture')}`, icon: 'brush' },
        { id: 'out', kind: 'does', at: at(20, 214, 270, 118), title: '6. Offcut makes the video', text: `It paints every picture and mixes the sound. ${go('export', 'See Making the finished video')}`, icon: 'box' },
        { id: 'done', kind: 'keep', at: at(20, 404, 270, 84), title: 'Your finished MP4', text: 'Ready to post or send. MP4 is the video type almost everything can play.', icon: 'check' },
      ], [
        { from: 'add', to: 'check' }, { from: 'check', to: 'cut' }, { from: 'cut', to: 'cap' }, { from: 'cap', to: 'deco' }, { from: 'deco', to: 'out' }, { from: 'out', to: 'done' },
      ]) + `<p class="abs" style="left:374px;top:404px;width:600px;color:var(--soft)">You can do steps 3, 4 and 5 in any order, as often as you like, and undo any of them. You can also skip captions or decoration completely. Pressing Play at any moment shows what the finished video will look like.</p>`,
      code: 'Every one of these actions goes through one file, <code>src/state/actions.ts</code>. It is the best place to start reading.',
    },

    map: {
      title: 'The whole machine on one page',
      short: 'The whole machine on one page',
      lead: 'Think of a small film studio. There is a front desk, a rule book, four helpers, one shared workshop and a storage room. They all live in one browser tab.',
      body: flow(1018, 543, 'You use the screen. The screen asks helpers. Helpers share one workshop and one storage room.', [
        { id: 'you', kind: 'you', at: at(22, 62, 130, 62), title: 'You', icon: 'person' },
        { id: 'ui', kind: 'does', at: at(189, 58, 232, 70), title: 'The screen (front desk)', text: 'Shows buttons and takes your clicks', icon: 'screen' },
        { id: 'rules', kind: 'does', at: at(580, 58, 212, 70), title: 'The rule book', text: 'Knows how cutting, moving and undoing work', icon: 'list' },
        { id: 'recipe', kind: 'keep', at: at(580, 160, 212, 66), title: 'The project (a recipe)', text: 'A short list of what you want done', icon: 'list' },
        { id: 'helpers', kind: 'ghost', at: at(14, 256, 780, 118), title: '' },
        { id: 'g1', kind: 'ghost', at: at(299, 256, 12, 118), title: '' }, { id: 'g2', kind: 'ghost', at: at(680, 256, 12, 118), title: '' },
        { id: 'h1', kind: 'does', at: at(28, 290, 172, 70), title: 'Preview', text: 'Plays the video on screen', icon: 'play' },
        { id: 'h2', kind: 'does', at: at(219, 290, 172, 70), title: 'Thumbnails', text: 'Draws the timeline’s little pictures', icon: 'film' },
        { id: 'h3', kind: 'does', at: at(410, 290, 172, 70), title: 'Export', text: 'Makes the finished file', icon: 'box' },
        { id: 'h4', kind: 'does', at: at(600, 290, 172, 70), title: 'Captions', text: 'Listens and types', icon: 'words' },
        { id: 'shop', kind: 'does', at: at(224, 404, 360, 54), title: 'The shared workshop', text: 'Opens videos, paints pictures, mixes sound', icon: 'brush' },
        { id: 'disk', kind: 'keep', at: at(28, 484, 752, 48), title: 'The storage room: your videos, projects and settings, in a private part of your own disk', icon: 'disk' },
        { id: 'site', kind: 'net', at: at(846, 66, 156, 96), title: 'Offcut’s website', text: 'Sends the app to your browser' },
        { id: 'model', kind: 'net', at: at(846, 278, 156, 94), title: 'Hugging Face', text: 'Sends the listening program, once' },
      ], [
        { from: 'you', to: 'ui' }, { from: 'ui', to: 'rules' }, { from: 'rules', to: 'recipe' },
        { from: 'ui', to: 'g1', sides: 'bt', both: true, label: 'please do this / here it is' },
        { from: 'recipe', to: 'g2', sides: 'bt' },
        { from: 'helpers', to: 'shop', both: true }, { from: 'shop', to: 'disk', both: true },
        { from: 'site', to: 'ui', sides: 'tt', bend: 37, dashed: true }, { from: 'model', to: 'h4', dashed: true },
      ], area(at(0, 0, 808, 543), 'Your browser tab') + area(at(826, 0, 192, 543), 'The internet', 'outside') + area(at(14, 256, 780, 118), 'Four helpers')) +
        `<small class="abs" style="left:844px;top:416px;width:158px">Both dashed arrows point <b>in</b>. Files come to you. Your videos never go out.</small>`,
      code: 'Screen <code>src/ui</code> · rule book <code>src/core</code> · helpers <code>src/workers</code> · workshop <code>src/engine</code> · storage and actions <code>src/state</code>',
    },

    helpers: {
      title: 'Four helpers, so the screen never freezes',
      short: 'The four helpers',
      lead: 'A web page can only do one thing at a time. If it stopped to make a video, your clicks would do nothing. So the heavy work goes to <b>helpers</b> that run beside the page.',
      body: `
        <h2 class="abs" style="left:0;top:0">Without helpers</h2>
        ${lane(30, [['work', 0, 700, 'Making the video. Every click waits until this is finished.'], ['click', 700, 90, 'Click 1'], ['click', 795, 90, 'Click 2']])}
        <h2 class="abs" style="left:0;top:92px">With helpers (what Offcut does)</h2>
        ${lane(122, [['click', 90, 90, 'Click 1'], ['click', 330, 90, 'Click 2'], ['click', 560, 90, 'Click 3']], 'The page')}
        ${lane(164, [['work', 0, 700, 'Making the video']], 'A helper')}
        <table class="abs" style="top:236px"><thead><tr><th style="width:150px">Helper</th><th style="width:330px">Its one job</th><th style="width:250px">When it works</th><th>What it sends back</th></tr></thead><tbody>
          <tr><td><b>Preview</b></td><td>Opens your videos and paints the picture you see. Prepares the sound.</td><td>As long as the page is open</td><td>Sound to play, and “this picture is shown”</td></tr>
          <tr><td><b>Thumbnails</b></td><td>Makes up to 90 little pictures and the wavy sound line for each file.</td><td>Once for each video, then it leaves</td><td>Little pictures and loudness numbers</td></tr>
          <tr><td><b>Captions</b></td><td>Listens to the talking and types the words.</td><td>From your click until it is done</td><td>Words, each with its time</td></tr>
          <tr><td><b>Export</b></td><td>Makes the finished video file.</td><td>From your click until it is done</td><td>How far it has got, then “finished”</td></tr>
        </tbody></table>
        <p class="abs" style="left:0;top:462px;width:960px;color:var(--soft)">The page and its helpers cannot touch each other’s things. They only <b>pass notes</b>: the page sends “please make this video”, and the helper answers “picture 120 of 900 done”. If a helper breaks, the page is still there and can tell you.</p>`,
      code: 'The proper name is a <b style="color:inherit">web worker</b>. They are in <code>src/workers</code>: <code>preview.worker.ts</code>, <code>analyse.worker.ts</code>, <code>caption.worker.ts</code>, <code>export.worker.ts</code>.',
    },

    flipbook: {
      title: 'A video is a fast flipbook with sound',
      short: 'What a video really is',
      lead: 'A video is many still pictures shown so quickly that they seem to move. Each picture is called a <b>frame</b>. Offcut always works with 30 frames for every second.',
      body: `
        <svg class="abs" style="left:0;top:0" width="1018" height="312" viewBox="0 0 1018 312" role="img" aria-label="One second holds 30 pictures and 48,000 sound measurements. One picture lasts as long as 1,600 of them.">
          <text x="0" y="16" font-size="14" font-weight="650" fill="#0b2d1b">One second of video: 30 pictures</text>
          ${Array.from({ length: 30 }, (_, i) => `<rect x="${i * 34}" y="28" width="31" height="44" rx="4" fill="${i === 12 ? '#d9a652' : '#0b2d1b'}"/><circle cx="${i * 34 + 8 + (i / 29) * 15}" cy="${58 - Math.sin((i / 29) * Math.PI) * 18}" r="4.5" fill="${i === 12 ? '#0b2d1b' : '#eef1d6'}"/>`).join('')}
          <path d="M408 74L300 142M439 74L718 142" stroke="#d9a652" stroke-width="1.5" stroke-dasharray="4 4"/>
          <rect x="300" y="142" width="418" height="122" rx="12" fill="#fff" stroke="#d9a652" stroke-width="2"/>
          <text x="318" y="166" font-size="13" font-weight="650" fill="#0b2d1b">The sound that belongs to one picture</text>
          <path d="M318 214${Array.from({ length: 96 }, (_, i) => `L${318 + i * 4} ${(214 + Math.sin(i * 0.55) * 22 * (0.45 + 0.55 * Math.sin(i * 0.09))).toFixed(1)}`).join('')}" fill="none" stroke="#4e7a4a" stroke-width="2"/>
          <text x="318" y="255" font-size="12" fill="#4b5c50">1,600 tiny loudness measurements</text>
          <text x="0" y="300" font-size="13.500" fill="#4b5c50">Sound is measured 48,000 times a second. 48,000 shared by 30 pictures is exactly 1,600 each, with nothing left over.</text>
        </svg>` + points(342,
          ['Cuts are picture numbers', 'Offcut never says “cut at 3.337 seconds”. It says “cut at picture 100”. Whole numbers cannot be slightly wrong.'],
          ['Sound and picture share one ruler', 'Because one picture is always exactly 1,600 sound steps, sound cannot slowly slide away from the lips.'],
          ['Other videos are fitted in', 'A phone video with 60 pictures a second uses every second one. With 25, some pictures are shown twice.'],
        ) + `<p class="abs" style="left:0;top:478px;color:var(--soft)"><b>Try it in your head:</b> a one-minute video is 60 × 30 = 1,800 pictures. Offcut paints every one of them when it makes your file.</p>`,
      code: 'The three numbers are at the top of <code>src/core/types.ts</code>: <code>FPS = 30</code>, <code>SAMPLE_RATE = 48_000</code> and <code>SAMPLES_PER_FRAME</code>.',
    },

    adding: {
      title: 'Adding a video: what happens when you drop a file',
      short: 'Adding a video',
      lead: 'Offcut asks a few questions before it accepts a file. A clear “no” at the start is kinder than a crash in the middle.',
      body: flow(1018, 543, 'Checks made when a file is added', [
        { id: 'drop', kind: 'you', at: at(0, 14, 186, 62), title: 'You drop a file', icon: 'film' },
        { id: 'q0', kind: 'ask', at: at(240, 8, 214, 74), title: 'Is it a saved Offcut project?' },
        { id: 'proj', kind: 'does', at: at(566, 14, 260, 62), title: 'Open it as a project', text: go('file', 'See Project files'), icon: 'box' },
        { id: 'q1', kind: 'ask', at: at(240, 128, 214, 74), title: 'Can the browser open and show it?' },
        { id: 'no1', kind: 'stop', at: at(566, 134, 452, 62), title: 'Stop, and say why in plain words', text: 'For example: “This browser cannot decode the video in this file.”', icon: 'cross' },
        { id: 'q2', kind: 'ask', at: at(240, 248, 214, 74), title: 'Is there enough free disk space?' },
        { id: 'no2', kind: 'stop', at: at(566, 254, 452, 62), title: 'Stop, and show how much is free', text: 'It needs one and a half times the size: a copy, plus room for the export.', icon: 'cross' },
        { id: 'q3', kind: 'ask', at: at(240, 368, 214, 74), title: 'Is it very big or long?' },
        { id: 'warn', kind: 'you', at: at(566, 374, 452, 62), title: 'You decide: add it anyway?', text: 'Over 1 GB, 10 minutes or Full HD. If you say no, it is left out.', icon: 'person' },
        { id: 't1', kind: 'does', at: at(0, 484, 318, 56), title: 'Put it on the timeline', text: 'Straight away, so you can start', icon: 'cut' },
        { id: 't2', kind: 'keep', at: at(350, 484, 318, 56), title: 'Copy it to private storage', text: 'So it is still there tomorrow', icon: 'disk' },
        { id: 't3', kind: 'does', at: at(700, 484, 318, 56), title: 'Draw the little pictures', text: 'And the wavy line for the sound', icon: 'film' },
      ], [
        { from: 'drop', to: 'q0' }, { from: 'q0', to: 'proj', label: 'yes' }, { from: 'q0', to: 'q1', label: 'no' },
        { from: 'q1', to: 'no1', label: 'no' }, { from: 'q1', to: 'q2', label: 'yes' }, { from: 'q2', to: 'no2', label: 'no' }, { from: 'q2', to: 'q3', label: 'yes' },
        { from: 'q3', to: 'warn', label: 'yes' }, { from: 'q3', to: 't1', sides: 'bt', bend: 463 }, { from: 'q3', to: 't2', sides: 'bt', bend: 463 }, { from: 'q3', to: 't3', sides: 'bt', bend: 463 }, { from: 'warn', to: 't3', sides: 'bt', bend: 463 },
      ]) + `<small class="abs" style="left:0;top:366px;width:200px">The last three jobs all start <b>at the same moment</b>. You do not have to wait for the copy to finish before you edit.</small>`,
      code: '<code>importFiles</code> in <code>src/state/actions.ts</code> asks the questions. The size limits are in <code>src/core/limits.ts</code>, and <code>src/engine/media.ts</code> opens the file.',
    },

    recipe: {
      title: 'Editing writes a recipe. Your video is never touched',
      short: 'Editing: a recipe, not a knife',
      lead: 'When you “cut” a video in Offcut, nothing is really cut. Offcut writes down <b>which part to show</b>. The original file stays whole, so every cut can be undone.',
      body: `
        <h2 class="abs" style="left:0;top:0">Your original file, always complete</h2>
        <svg class="abs" style="left:0;top:28px" width="1018" height="184" viewBox="0 0 1018 184" role="img" aria-label="A clip uses pictures 90 to 300 of a file with 450 pictures">
          <rect x="0" y="0" width="1018" height="54" rx="10" fill="#dfe7c9"/><rect x="204" y="0" width="475" height="54" fill="#0b2d1b"/>
          <text x="102" y="32" font-size="13" fill="#4b5c50" text-anchor="middle">not used</text><text x="441" y="32" font-size="14" font-weight="650" fill="#eef1d6" text-anchor="middle">the part you want</text><text x="848" y="32" font-size="13" fill="#4b5c50" text-anchor="middle">not used, but still there</text>
          <text x="204" y="74" font-size="12" fill="#4b5c50" text-anchor="middle">picture 90</text><text x="679" y="74" font-size="12" fill="#4b5c50" text-anchor="middle">picture 300</text><text x="1018" y="74" font-size="12" fill="#4b5c50" text-anchor="end">picture 450</text>
          <path d="M441 58V112" stroke="#6d8068" stroke-width="1.800"/><path d="M435 106L441 116L447 106z" fill="#6d8068"/>
        </svg>
        <div class="abs" style="left:220px;top:148px;width:442px;padding:14px 20px;border-radius:12px;background:#fff;border:1.500px solid var(--rule);font-size:13.500px;line-height:1.620;color:var(--soft)">
          <h2 style="margin-bottom:4px">The recipe Offcut writes</h2>
          <b>Video:</b> beach.mp4<br><b>Start at picture:</b> 90 &nbsp; <b>Stop at picture:</b> 300<br><b>Speed:</b> twice as fast &nbsp; <b>Volume:</b> 80%<br><b>Colour:</b> Glow filter &nbsp; <b>Fade in:</b> half a second
        </div>
        <small class="abs" style="left:0;top:172px;width:190px">The recipe is a few lines of text. The video may be a million times bigger. That is why every edit feels instant.</small>
        <small class="abs" style="left:694px;top:172px;width:300px">This clip lasts 3.5 seconds: 300 minus 90 is 210 pictures, which is 7 seconds, played at double speed.</small>
        <h2 class="abs" style="left:0;top:326px">What the whole project’s recipe holds</h2>
        <table class="abs" style="top:356px"><tbody>
          <tr><td style="width:130px"><b>Clips</b></td><td style="width:360px">The pieces of video, in order, each with its settings</td><td style="width:130px"><b>Text</b></td><td>Titles: words, place, colour, and when they show</td></tr>
          <tr><td><b>Captions</b></td><td>The spoken words, with a start and an end time</td><td><b>Shape</b></td><td>Wide, square or tall, and how to fill the edges</td></tr>
          <tr><td><b>Music</b></td><td>One song, its loudness, fades and repeating</td><td><b>File list</b></td><td>Name, length and size of each video used</td></tr>
        </tbody></table>`,
      code: 'The recipe is called <code>Project</code> and is defined in <code>src/core/types.ts</code>. The rules for cutting, trimming and moving are in <code>src/core/timeline.ts</code>.',
    },

    undo: {
      title: 'Undo is a pile of old recipes',
      short: 'Undo, redo and saving',
      lead: 'Offcut never crosses out the old recipe. It writes a new one and keeps the old one on a pile. To undo, it simply takes the last one back.',
      body: flow(1018, 200, 'Old recipes, the recipe now, and recipes that were undone', [
        { id: 'p1', kind: 'keep', at: at(20, 58, 130, 74), title: 'Video added', text: 'oldest' },
        { id: 'p2', kind: 'keep', at: at(174, 58, 130, 74), title: 'Cut in two' },
        { id: 'p3', kind: 'keep', at: at(328, 58, 130, 74), title: 'Start trimmed' },
        { id: 'now', kind: 'does', at: at(518, 54, 170, 82), title: 'Music added', text: 'What you see right now', icon: 'screen' },
        { id: 'f1', kind: 'plain', at: at(748, 58, 118, 74), title: 'Title typed' },
        { id: 'f2', kind: 'plain', at: at(884, 58, 118, 74), title: 'Made louder' },
      ], [
        { from: 'now', to: 'p3', sides: 'bb', bend: 168, label: 'Undo: one step back' }, { from: 'now', to: 'f1', sides: 'bb', bend: 168, label: 'Redo' },
      ], area(at(0, 0, 478, 146), 'Before (up to 200 steps)') + area(at(728, 0, 290, 146), 'Undone, waiting for Redo')) + `
        <h2 class="abs" style="left:0;top:226px">What happens after every single change</h2>` +
        `<div class="abs" style="left:0;top:262px">${flow(1018, 84, 'Each change makes a new recipe, saves it and redraws the picture', [
          { id: 'a', kind: 'you', at: at(0, 6, 190, 66), title: 'You change something', icon: 'person' },
          { id: 'b', kind: 'does', at: at(238, 6, 230, 66), title: 'The rules write a new recipe', text: 'The old one goes on the pile', icon: 'list' },
          { id: 'c', kind: 'keep', at: at(516, 6, 230, 66), title: 'It is saved at once', text: 'Before you can close the tab', icon: 'disk' },
          { id: 'd', kind: 'does', at: at(794, 6, 224, 66), title: 'The picture is redrawn', text: 'So you see the change', icon: 'screen' },
        ], [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'c', to: 'd' }])}</div>` + points(380,
          ['One drag is one step', 'Dragging a slider makes many tiny changes. Offcut glues them together, so a single Undo takes back the whole drag.'],
          ['A new change clears Redo', 'If you undo and then do something different, the undone steps are thrown away. The path has split.'],
          ['There is no Save button', 'Saving is automatic. If you refresh the page, your work is still there. The undo pile starts again, though.'],
        ),
      code: 'The pile is <code>src/core/history.ts</code>, only 45 lines long. <code>apply</code> in <code>src/state/actions.ts</code> does the saving and redrawing.',
    },

    playing: {
      title: 'Pressing Play: the pictures follow the sound',
      short: 'Pressing Play',
      lead: 'Ears notice a tiny gap in sound. Eyes hardly notice one missing picture. So the sound is the leader, like a drummer, and the pictures keep up with it.',
      body: flow(1018, 372, 'The sound clock decides which picture is shown', [
        { id: 'play', kind: 'you', at: at(0, 100, 142, 62), title: 'You press Play', icon: 'play' },
        { id: 'pics', kind: 'does', at: at(206, 20, 230, 74), title: 'Open the next pictures', text: 'The preview helper keeps up to 8 ready', icon: 'film' },
        { id: 'snd', kind: 'does', at: at(206, 168, 230, 74), title: 'Mix the next sound', text: 'About a second and a half ahead', icon: 'sound' },
        { id: 'spk', kind: 'plain', at: at(500, 168, 210, 74), title: 'Your speakers play it', text: 'Their clock says what time it is', icon: 'clock' },
        { id: 'q', kind: 'ask', at: at(500, 14, 210, 86), title: 'Is the next picture due now?' },
        { id: 'show', kind: 'does', at: at(790, 20, 228, 74), title: 'Paint it on the screen', text: 'If it is not due yet, it waits', icon: 'screen' },
        { id: 'late', kind: 'ask', at: at(500, 292, 210, 74), title: 'More than 15 pictures late?' },
        { id: 'skip', kind: 'does', at: at(206, 292, 230, 74), title: 'Skip ahead', text: 'Jump to where the sound is now', icon: 'play' },
        { id: 'fine', kind: 'plain', at: at(790, 292, 228, 74), title: 'Carry on as normal', icon: 'check' },
      ], [
        { from: 'play', to: 'pics', sides: 'rl' }, { from: 'play', to: 'snd', sides: 'rl' }, { from: 'snd', to: 'spk' }, { from: 'pics', to: 'q' },
        { from: 'spk', to: 'q', sides: 'tb', label: 'the time' }, { from: 'q', to: 'show', label: 'yes' },
        { from: 'spk', to: 'late', sides: 'bt' }, { from: 'late', to: 'skip', label: 'yes' }, { from: 'late', to: 'fine', label: 'no' },
      ]) + points(402,
        ['A short warm-up', 'Playing starts once a few pictures and some sound are ready. That avoids a stutter in the first moment.'],
        ['Never more than a handful', 'One opened Full HD picture takes about 3 MB of memory. Keeping hundreds would fill it, so only a few are open at once.'],
        ['On a slow computer', 'The sound stays smooth and some pictures are skipped. You may see a jump, but voices keep their normal speed.'],
      ),
      code: '<code>src/engine/player.ts</code> plays the sound and reads its clock. <code>src/workers/preview.worker.ts</code> prepares and paints the pictures.',
    },

    layers: {
      title: 'Every picture is painted in layers, like a sandwich',
      short: 'Painting one picture',
      lead: 'For each frame, Offcut starts with an empty sheet and adds one layer at a time, always in the same order. What you see is the stack from above.',
      body: `
        ${[
          ['background:#000', '', '1. Background', 'Black, or a blurred copy of your video'],
          ['', `<img src="${picture('src/landing/launch-4.webp')}" alt="">`, '2. Your picture', 'Turned, zoomed and placed'],
          ['background:linear-gradient(120deg,rgb(217 166 82/.75),rgb(217 166 82/.35))', '', '3. Colour', 'The filter’s tint and darker edges'],
          ['background:rgb(0 0 0/.55)', '', '4. Fade', 'A see-through black sheet'],
          ['', '<svg viewBox="0 0 300 169"><text x="150" y="146" text-anchor="middle" font-size="19" font-weight="800" fill="#fff" stroke="#111" stroke-width="4" paint-order="stroke">but because they are hard,</text></svg>', '5. Caption', 'The words being spoken'],
          ['', '<svg viewBox="0 0 300 169"><text x="150" y="88" text-anchor="middle" font-size="25" font-weight="800" fill="#d9a652" stroke="#0b2d1b" stroke-width="1.500" paint-order="stroke">We choose the Moon</text></svg>', '6. Text', 'Titles you added yourself'],
        ].map(([style, inside, name, text], i) => `<div class="layer" style="left:${i * 160 - 42}px;top:30px;${style}">${inside}</div><div class="layer-name" style="left:${i * 160 + 38}px;top:256px"><b>${name}</b>${text}</div>`).join('')}
        <div class="abs" style="left:0;top:334px">${flow(1018, 128, 'The same painter makes the preview and the finished video', [
          { id: 'one', kind: 'does', at: at(130, 28, 260, 72), title: 'One painter for both', text: 'The same code, following the same recipe', icon: 'brush' },
          { id: 'a', kind: 'plain', at: at(530, 0, 330, 54), title: 'The preview on your screen', icon: 'screen' },
          { id: 'b', kind: 'keep', at: at(530, 74, 330, 54), title: 'The finished video file', icon: 'film' },
        ], [{ from: 'one', to: 'a', sides: 'rl' }, { from: 'one', to: 'b', sides: 'rl' }])}</div>
        <p class="abs" style="left:0;top:482px;color:var(--soft)">This is one of the most important choices in the project. If two different painters did the job, the finished video could look different from the preview. With only one, <b>what you see is what you get</b>.</p>`,
      code: '<code>Compositor.draw</code> in <code>src/engine/compositor.ts</code>. Read it from top to bottom and you will see these layers in this order.',
    },

    sound: {
      title: 'How the sound is mixed',
      short: 'Mixing the sound',
      lead: 'Sound goes through a row of small stations. Each one does a single job and passes the sound on. The preview and the finished video use the same row.',
      body: flow(1018, 300, 'Sound passes through converting, speed, volume, music and a safety limit', [
        { id: 'c', kind: 'plain', at: at(0, 40, 150, 74), title: 'Sound from your clips', icon: 'film' },
        { id: 's1', kind: 'does', at: at(196, 40, 178, 74), title: 'Same measure', text: '48,000 steps a second for everything' },
        { id: 's2', kind: 'does', at: at(416, 40, 178, 74), title: 'Speed', text: 'Faster or slower, without a squeaky voice' },
        { id: 's3', kind: 'does', at: at(636, 40, 162, 74), title: 'Volume and fades', text: 'As set for each clip' },
        { id: 'add', kind: 'does', at: at(848, 40, 170, 74), title: 'Add together', text: 'Clips and music' },
        { id: 'm', kind: 'plain', at: at(0, 196, 150, 74), title: 'Your music', text: 'One song', icon: 'sound' },
        { id: 'm1', kind: 'does', at: at(196, 196, 178, 74), title: 'Repeat and fade', text: 'If the song is shorter than the video' },
        { id: 'duck', kind: 'ask', at: at(410, 190, 210, 86), title: 'Do the clips have sound right now?' },
        { id: 'low', kind: 'does', at: at(690, 196, 180, 74), title: 'Turn the music down', text: 'To a quarter of its loudness' },
      ], [
        { from: 'c', to: 's1' }, { from: 's1', to: 's2' }, { from: 's2', to: 's3' }, { from: 's3', to: 'add' },
        { from: 'm', to: 'm1' }, { from: 'm1', to: 'duck' }, { from: 'duck', to: 'low', label: 'yes' },
        { from: 'duck', to: 'add', sides: 'tb', bend: 152, label: 'no: full loudness' }, { from: 'low', to: 'add', sides: 'rb' },
      ]) + `
        <svg class="abs" style="left:0;top:306px" width="1018" height="112" viewBox="0 0 1018 112" role="img" aria-label="Music gets quieter while someone speaks and louder again afterwards">
          <text x="0" y="14" font-size="13" font-weight="650" fill="#0b2d1b">Music steps back when someone speaks</text>
          <text x="0" y="50" font-size="12" fill="#4b5c50">Voice</text><text x="0" y="98" font-size="12" fill="#4b5c50">Music</text>
          ${[[250, 170], [600, 230]].map(([x, w]) => `<rect x="${x}" y="32" width="${w}" height="28" rx="8" fill="#b2b773"/><text x="${x! + w! / 2}" y="51" font-size="12" font-weight="600" fill="#1b1d0a" text-anchor="middle">talking</text>`).join('')}
          <path d="M70 108V76H244C252 76 254 100 262 100H416C436 100 448 76 474 76H594C602 76 604 100 612 100H826C846 100 858 76 884 76H1018V108z" fill="#68ada8"/>
        </svg>` + points(442,
          ['A soft ceiling', 'Many sounds added together can get too loud and crackle. The last step gently squashes only the very loudest moments.'],
          ['No clicks', 'A sudden jump in loudness makes a click. Offcut spreads every jump over five thousandths of a second.'],
          ['No squeaky voices', 'To play faster, it cuts sound into tiny slices and overlaps them. The voice keeps its normal height.'],
        ),
      code: '<code>src/engine/mix.ts</code> is the row of stations. <code>resample.ts</code> converts the measure, and <code>stretch.ts</code> changes the speed.',
    },

    captions: {
      title: 'Captions: how the computer writes down what is said',
      short: 'Automatic captions',
      lead: 'Offcut uses a <b>speech model</b>: a program that has heard many hours of talking and learned which sounds make which words. It runs on your computer, so nobody else hears you.',
      body: flow(1018, 384, 'From sound to captions on the timeline', [
        { id: 'go', kind: 'you', at: at(0, 8, 204, 64), title: 'You click Generate captions', icon: 'words' },
        { id: 'q', kind: 'ask', at: at(232, 2, 216, 76), title: 'Is the speech model here already?' },
        { id: 'get', kind: 'net', at: at(536, 8, 250, 64), title: 'Fetch it once', text: 'About 60 MB, then it is kept', icon: 'globe' },
        { id: 's1', kind: 'does', at: at(222, 156, 236, 78), title: '1. Collect the sound', text: 'Only from the parts of the video you use', icon: 'sound' },
        { id: 's2', kind: 'does', at: at(500, 156, 236, 78), title: '2. Find the talking', text: 'Skip long silences, because they confuse the model', icon: 'cut' },
        { id: 's3', kind: 'does', at: at(778, 156, 240, 78), title: '3. Listen and type', text: 'Every word gets a start and an end time', icon: 'brain' },
        { id: 's4', kind: 'does', at: at(778, 300, 240, 78), title: '4. Use what you taught it', text: 'Names you corrected before are put right', icon: 'check' },
        { id: 's5', kind: 'does', at: at(500, 300, 236, 78), title: '5. Make short lines', text: 'At most 38 letters or three and a half seconds', icon: 'cut' },
        { id: 's6', kind: 'keep', at: at(222, 300, 236, 78), title: '6. Put them on the timeline', text: 'As captions you can edit', icon: 'words' },
        { id: 'you', kind: 'you', at: at(0, 300, 180, 78), title: 'You check the words', icon: 'person' },
      ], [
        { from: 'go', to: 'q' }, { from: 'q', to: 'get', label: 'no' }, { from: 'q', to: 's1', label: 'yes' }, { from: 'get', to: 's1', sides: 'bt', bend: 138 },
        { from: 's1', to: 's2' }, { from: 's2', to: 's3' }, { from: 's3', to: 's4' }, { from: 's4', to: 's5' }, { from: 's5', to: 's6' }, { from: 's6', to: 'you' },
      ]) + points(412,
        ['Why you should check', 'The model is small, so it is quick but makes mistakes. In the sample speech it hears “in this decade” as “dislocate”.'],
        ['It learns your names', 'Correct the same word in two captions and Offcut remembers. You can also add words yourself under Captions, Words.'],
        ['How long it takes', 'On the laptop used for testing, 100 seconds of talking took 16 seconds. It understands English only.'],
      ),
      code: '<code>src/workers/caption.worker.ts</code> runs the model (Whisper tiny). <code>src/core/speech.ts</code> finds the talking, <code>captions.ts</code> makes the lines and <code>words.ts</code> applies corrections.',
    },

    glue: {
      title: 'Why captions stay with the voice when you move things',
      short: 'Captions that follow the voice',
      lead: 'Each caption is tied to a moment <b>in the original video</b>, not to a place on the timeline. It is like writing on the film itself instead of on the table under it.',
      body: `
        <svg class="abs" style="left:0;top:0" width="1018" height="380" viewBox="0 0 1018 380" role="img" aria-label="When two clips swap places, each caption moves together with its clip">
          ${film(0, 'You start with this', [['A', 0, 430, '#0b2d1b', '“Hello everyone”', 90, 200], ['B', 436, 300, '#4e7a4a', '“Look at this fish”', 60, 180]])}
          <text x="800" y="86" font-size="13" fill="#4b5c50">Clip A: talking on a beach.</text><text x="800" y="106" font-size="13" fill="#4b5c50">Clip B: under water.</text>
          ${film(132, 'You swap the two clips', [['B', 0, 300, '#4e7a4a', '“Look at this fish”', 60, 180], ['A', 306, 430, '#0b2d1b', '“Hello everyone”', 90, 200]])}
          <text x="800" y="218" font-size="13" fill="#4b5c50">The captions moved too.</text><text x="800" y="238" font-size="13" fill="#4b5c50">Nobody had to fix them.</text>
          ${film(264, 'You cut away the start of clip A', [['B', 0, 300, '#4e7a4a', '“Look at this fish”', 60, 180], ['A', 306, 370, '#0b2d1b', '“Hello everyone”', 30, 200]])}
          <text x="800" y="350" font-size="13" fill="#4b5c50">Still on the same words.</text><text x="800" y="370" font-size="13" fill="#4b5c50">Cut words disappear by themselves.</text>
        </svg>
        <div class="abs" style="left:0;top:408px">${flow(1018, 104, 'How Offcut finds where to show a caption', [
          { id: 'a', kind: 'keep', at: at(0, 10, 300, 78), title: 'The caption remembers', text: '“I belong to beach.mp4, from second 4 to second 6.”', icon: 'words' },
          { id: 'b', kind: 'does', at: at(360, 10, 300, 78), title: 'The rules look it up', text: 'Which clips show that part of beach.mp4, and where are they now?', icon: 'list' },
          { id: 'c', kind: 'plain', at: at(720, 10, 298, 78), title: 'It is shown there', text: 'If no clip shows that part, the caption stays hidden', icon: 'screen' },
        ], [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }])}</div>`,
      code: '<code>placeCues</code> in <code>src/core/captions.ts</code> does the looking up, every time the clips change.',
    },

    export: {
      title: 'Making the finished video: one picture at a time',
      short: 'Making the finished video',
      lead: 'Export works like a small factory line. It takes one picture, finishes it, packs it away, and then moves on to the next.',
      body: flow(1018, 400, 'The export loop', [
        { id: 'go', kind: 'you', at: at(0, 12, 200, 66), title: 'You click Export', text: '720p or 1080p', icon: 'save' },
        { id: 's1', kind: 'does', at: at(232, 12, 220, 66), title: 'Get the next picture', text: 'Open it from your video', icon: 'film' },
        { id: 's2', kind: 'does', at: at(508, 12, 220, 66), title: 'Mix its bit of sound', text: '1,600 steps for each picture', icon: 'sound' },
        { id: 's3', kind: 'does', at: at(784, 12, 234, 66), title: 'Paint the layers', text: 'Colour, captions, text', icon: 'brush' },
        { id: 's4', kind: 'does', at: at(784, 148, 234, 66), title: 'Squeeze it small', text: 'Mostly store what changed', icon: 'box' },
        { id: 's5', kind: 'keep', at: at(508, 148, 220, 66), title: 'Write it to your disk', text: 'In pieces of 4 MB', icon: 'disk' },
        { id: 'q', kind: 'ask', at: at(232, 142, 220, 78), title: 'Are there more pictures?' },
        { id: 'end', kind: 'does', at: at(232, 300, 220, 66), title: 'Close the file neatly', text: 'Add its list of contents', icon: 'check' },
        { id: 'mp4', kind: 'keep', at: at(508, 300, 220, 66), title: 'Your MP4 is ready', text: 'Offered as a download', icon: 'film' },
        { id: 'x', kind: 'stop', at: at(784, 300, 234, 66), title: 'You pressed Cancel?', text: 'Stop at once and delete the half-made file', icon: 'cross' },
      ], [
        { from: 'go', to: 's1' }, { from: 's1', to: 's2' }, { from: 's2', to: 's3' }, { from: 's3', to: 's4' }, { from: 's4', to: 's5' }, { from: 's5', to: 'q' },
        { from: 'q', to: 's1', sides: 'tb', label: 'yes, again' }, { from: 'q', to: 'end', label: 'no' }, { from: 'end', to: 'mp4' }, { from: 's4', to: 'x', dashed: true },
      ]) + points(402,
        ['Why squeeze?', 'One minute of raw Full HD pictures is over 5 GB. From one picture to the next little changes, so storing mostly the changes makes it about 65 MB.'],
        ['Why one at a time?', 'So the computer’s memory never fills up. A long video takes longer, but does not need more memory.'],
        ['How long does it take?', 'On the test laptop, a one-minute video in 1080p took 16.8 seconds. That was before effects and music were added.'],
      ),
      code: '<code>exportMp4</code> in <code>src/engine/exporter.ts</code> is the factory line. Your computer’s own video chip does the squeezing when the browser offers it.',
    },

    storage: {
      title: 'Where your things are kept',
      short: 'Where your things are kept',
      lead: 'Everything stays in the browser’s private storage on your own disk. No other website can look inside. There are five places, each for a different kind of thing.',
      body: `
        <table><thead><tr><th style="width:190px">Place</th><th style="width:370px">What is in it</th><th>Why it is kept there</th></tr></thead><tbody>
          <tr><td><b>The open project</b></td><td>The recipe you are working on now</td><td>Tiny and very quick to save, so even a sudden refresh loses nothing</td></tr>
          <tr><td><b>Your other projects</b></td><td>One small file for each project, with its cover picture</td><td>There can be many, and only their list is needed until you open one</td></tr>
          <tr><td><b>Your videos</b></td><td>A full copy of every video and song you added</td><td>Big files need real disk space. Two projects can share one video</td></tr>
          <tr><td><b>Memory</b></td><td>Last caption style, colours, export quality, corrected words</td><td>So a new project starts the way you like it</td></tr>
          <tr><td><b>The app itself</b></td><td>A copy of Offcut’s own files</td><td>So it opens without internet after the first visit</td></tr>
        </tbody></table>
        <h2 class="abs" style="left:0;top:246px">Tidying up without losing anything</h2>
        <div class="abs" style="left:0;top:280px">${flow(1018, 200, 'A video is deleted only when no project needs it', [
          { id: 'v', kind: 'keep', at: at(0, 4, 212, 74), title: 'A stored video', text: 'Checked when a project is opened or deleted', icon: 'film' },
          { id: 'q1', kind: 'ask', at: at(248, 2, 224, 78), title: 'Could every saved project be read?' },
          { id: 'q2', kind: 'ask', at: at(540, 2, 224, 78), title: 'Does any project, or an undo step, use it?' },
          { id: 'del', kind: 'stop', at: at(838, 8, 180, 66), title: 'Delete it', text: 'Nobody needs it', icon: 'bin' },
          { id: 'k', kind: 'keep', at: at(394, 128, 224, 62), title: 'Keep it', text: 'When in doubt, always keep', icon: 'shield' },
        ], [
          { from: 'v', to: 'q1' }, { from: 'q1', to: 'q2', label: 'yes' }, { from: 'q2', to: 'del', label: 'no' },
          { from: 'q1', to: 'k', sides: 'bl', label: 'no' }, { from: 'q2', to: 'k', sides: 'br', label: 'yes' },
        ])}</div>
        <p class="abs" style="left:0;top:494px;color:var(--soft)"><b>Please remember:</b> if you clear your browser’s data, all of this is deleted. Save important projects as files, as the next page shows.</p>`,
      code: '<code>src/state/storage.ts</code> reads and writes, <code>src/state/memory.ts</code> remembers. Technical names: localStorage (open project, memory), origin private file system (projects, videos) and service worker cache (the app).',
    },

    file: {
      title: 'Taking a project to another computer',
      short: 'Project files',
      lead: 'Your projects live in one browser. To move one, Offcut packs the recipe and all its videos into a single file that ends in <b>.offcut</b>, like packing a suitcase.',
      body: flow(1018, 420, 'Packing a project and opening it elsewhere', [
        { id: 'a', kind: 'you', at: at(20, 46, 176, 66), title: 'You choose Save as a file', icon: 'save' },
        { id: 'b', kind: 'does', at: at(250, 46, 224, 66), title: 'Pack the suitcase', text: 'The recipe and every video, up to 4 GB', icon: 'box' },
        { id: 'c', kind: 'keep', at: at(528, 46, 224, 66), title: 'Holiday.offcut', text: 'One file. Move it any way you like', icon: 'film' },
        { id: 'd', kind: 'you', at: at(822, 46, 176, 66), title: 'You open it over there', icon: 'person' },
        { id: 'q1', kind: 'ask', at: at(774, 192, 224, 80), title: 'Is it complete, and is there room?' },
        { id: 'chk', kind: 'does', at: at(506, 196, 220, 72), title: 'Check every line', text: 'Drop anything strange, fix numbers that are too big', icon: 'shield' },
        { id: 'meas', kind: 'does', at: at(256, 196, 204, 72), title: 'Give it fresh names', text: 'So it cannot replace anything you have', icon: 'list' },
        { id: 'ok', kind: 'keep', at: at(20, 196, 190, 72), title: 'Ready to edit', text: 'With all its cuts and captions', icon: 'check' },
        { id: 'no', kind: 'stop', at: at(506, 330, 492, 66), title: 'Say what is wrong, and open nothing', text: 'The project you had open stays exactly as it was', icon: 'cross' },
      ], [
        { from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'c', to: 'd', label: 'move' }, { from: 'd', to: 'q1', sides: 'bt' },
        { from: 'q1', to: 'chk', label: 'yes' }, { from: 'chk', to: 'meas' }, { from: 'meas', to: 'ok' }, { from: 'q1', to: 'no', sides: 'bt', label: 'no', bend: 302 },
      ], area(at(0, 0, 772, 132), 'Your computer') + area(at(0, 152, 1018, 264), 'The other computer')) + points(440,
        ['Why check so carefully?', 'A file from someone else could be broken or made to cause trouble. Nothing in it is believed until it has been checked.'],
        ['Not a secret format', 'It is an ordinary ZIP file. Any unzip program can get your videos out, even if Offcut no longer existed.'],
        ['Videos are measured again', 'Offcut opens each video itself to find its real length and size, instead of trusting what the file says.'],
      ),
      code: '<code>src/core/zip.ts</code> packs and unpacks, <code>src/core/projectFile.ts</code> checks every line, and <code>src/state/projectFiles.ts</code> puts the two together.',
    },

    privacy: {
      title: 'What goes over the internet, and what never does',
      short: 'Privacy: what uses the internet',
      lead: 'Offcut uses the internet to <b>fetch its own parts</b>. It has no way to send a video, and the browser itself is told to block it.',
      body: flow(1018, 330, 'Files come in from two places. Nothing you make goes out.', [
        { id: 'v', kind: 'keep', at: at(24, 56, 210, 58), title: 'Your videos', icon: 'film' },
        { id: 'c', kind: 'keep', at: at(24, 139, 210, 58), title: 'Your captions and words', icon: 'words' },
        { id: 'p', kind: 'keep', at: at(24, 222, 210, 58), title: 'Your projects', icon: 'list' },
        { id: 'app', kind: 'does', at: at(290, 129, 190, 78), title: 'Offcut', text: 'Runs here, in your browser', icon: 'cut' },
        { id: 'wall', kind: 'plain', at: at(548, 24, 60, 288), title: '' },
        { id: 's', kind: 'net', at: at(724, 50, 274, 86), title: 'Offcut’s website', text: 'Sends the app, the sample video and the part that runs the speech model', icon: 'globe' },
        { id: 'm', kind: 'net', at: at(724, 190, 274, 86), title: 'Hugging Face', text: 'Sends the speech model, the first time you ask for captions', icon: 'globe' },
      ], [
        { from: 'v', to: 'app', sides: 'rl' }, { from: 'c', to: 'app', sides: 'rl' }, { from: 'p', to: 'app', sides: 'rl' },
        { from: 's', to: 'wall', sides: 'lr', bend: 660 }, { from: 'm', to: 'wall', sides: 'lr', bend: 660 }, { from: 'wall', to: 'app', label: 'in' },
      ], area(at(0, 0, 520, 330), 'Your computer') + area(at(700, 0, 318, 330), 'The internet', 'outside')) +
        `<div class="abs" style="left:548px;top:24px;width:60px;height:288px;display:grid;place-items:center;border-radius:12px;background:var(--deep);color:var(--cream)"><b style="writing-mode:vertical-rl;color:inherit;font-size:14px;letter-spacing:.02em">The guard</b></div>` + points(362,
          ['A guest list', 'Offcut’s website gives the browser a short list: this page may only talk to Offcut and to Hugging Face. The browser refuses everything else.'],
          ['It is tested', 'An automatic test records every request while captions are made. It fails if anything other than a plain download appears.'],
          ['Try it yourself', 'Open Offcut once, turn off your internet and refresh. You can still edit and export. Captions need their one download first.'],
        ) + `<small class="abs" style="left:0;top:494px;width:960px">To be exact: like any website, those two can see that your browser asked them for a file. They do not see your videos, sound or captions. Offcut has no accounts, adverts or visitor tracking.</small>`,
      code: 'The guest list is the <code>Content-Security-Policy</code> line in <code>public/_headers</code>. The test is in <code>tests/e2e/app/captions.spec.ts</code>.',
    },

    publish: {
      title: 'How a new version gets from the code to you',
      short: 'How a new version reaches you',
      lead: 'The code is kept on <b>GitHub</b>, a website for storing code. When a change arrives there, two things start by themselves: the tests, and the building of the site.',
      body: flow(1018, 344, 'From a change in the code to the live site and your browser', [
        { id: 'dev', kind: 'you', at: at(0, 62, 170, 66), title: 'A change is sent', text: 'Called a “push”', icon: 'code' },
        { id: 'gh', kind: 'net', at: at(222, 62, 184, 66), title: 'GitHub', text: 'Keeps every version', icon: 'code' },
        { id: 'test', kind: 'does', at: at(478, 4, 238, 72), title: 'Tests run', text: 'A red cross appears if something broke', icon: 'check' },
        { id: 'cf', kind: 'net', at: at(478, 114, 238, 72), title: 'Cloudflare builds the site', text: 'Turns the code into website files', icon: 'box' },
        { id: 'live', kind: 'net', at: at(790, 114, 228, 72), title: 'The site is live', text: 'offcut-app.pages.dev', icon: 'globe' },
        { id: 'q', kind: 'ask', at: at(790, 254, 228, 84), title: 'Does each file’s fingerprint match?' },
        { id: 'yes', kind: 'keep', at: at(478, 260, 238, 72), title: 'Your browser keeps a copy', text: 'It works offline from now on', icon: 'disk' },
        { id: 'open', kind: 'does', at: at(222, 260, 184, 72), title: 'New version opens', text: 'After all Offcut tabs were closed' },
        { id: 'no', kind: 'stop', at: at(0, 260, 170, 72), title: 'If not, refuse it', text: 'Try again next visit' },
      ], [
        { from: 'dev', to: 'gh' }, { from: 'gh', to: 'test', sides: 'rl' }, { from: 'gh', to: 'cf', sides: 'rl' }, { from: 'cf', to: 'live' }, { from: 'live', to: 'q', label: 'you visit' },
        { from: 'q', to: 'yes', label: 'yes' }, { from: 'yes', to: 'open' }, { from: 'q', to: 'no', sides: 'bb', bend: 358, label: 'no' },
      ]) + points(392,
        ['What is a fingerprint?', 'A short code worked out from a file. Change one letter and the code changes. It catches files that are old, broken or mixed up.'],
        ['Never in the middle of your work', 'A new version waits until you have closed every Offcut tab. It will not reload the page while you are editing.'],
        ['Good to know', 'Tests and building run side by side. A failed test does not stop the site from updating, so tests are run before sending too.'],
      ),
      code: '<code>.github/workflows</code> runs the tests. <code>vite.config.ts</code> builds the site and adds the fingerprints. Hosting costs nothing, because the site is only files.',
    },

    tests: {
      title: 'How we know it works',
      short: 'How it is tested',
      lead: 'Robots use the app after changes. They click, export real videos and measure the result with a separate tool, so Offcut does not mark its own homework.',
      body: `
        <svg class="abs" style="left:0;top:0" width="450" height="256" viewBox="0 0 450 256" role="img" aria-label="29 tests of the whole app, 21 of the video engine and 78 of the rules">
          <path d="M150 0H300L329 76H121z" fill="#d9a652"/><path d="M118 84H332L364 166H86z" fill="#4e7a4a"/><path d="M83 174H367L399 256H51z" fill="#0b2d1b"/>
          <g text-anchor="middle"><text x="225" y="36" font-size="21" font-weight="700" fill="#241703">29</text><text x="225" y="57" font-size="12.500" fill="#241703">use the whole app</text>
          <text x="225" y="122" font-size="21" font-weight="700" fill="#fff">21</text><text x="225" y="144" font-size="12.500" fill="#fff">play and export real videos</text>
          <text x="225" y="212" font-size="21" font-weight="700" fill="#eef1d6">78</text><text x="225" y="234" font-size="12.500" fill="#eef1d6">check the rule book, in about two seconds</text></g>
        </svg>
        <h2 class="abs" style="left:490px;top:0">The flash and beep test</h2>
        <p class="abs" style="left:490px;top:26px;width:528px;font-size:13.500px;color:var(--soft)">Is the sound in time with the picture? The test makes a video that flashes white and beeps at the same moment, once a second. Offcut cuts and exports it. Another program then measures whether each beep still lands on its flash.</p>
        <svg class="abs" style="left:490px;top:128px" width="528" height="128" viewBox="0 0 528 128" role="img" aria-label="Every beep lines up with its flash">
          <text x="0" y="32" font-size="12.500" fill="#4b5c50">Picture</text><text x="0" y="86" font-size="12.500" fill="#4b5c50">Sound</text>
          <rect x="64" y="10" width="464" height="36" rx="7" fill="#0b2d1b"/><path d="M64 82H528" stroke="#a9bb8f" stroke-width="2"/>
          ${[0, 1, 2, 3, 4].map((i) => `<rect x="${92 + i * 96}" y="10" width="16" height="36" fill="#fff"/><path d="M${100 + i * 96} 46V112" stroke="#d9a652" stroke-width="1.500" stroke-dasharray="3 3"/><path d="M${93 + i * 96} 82l3-15 4 30 4-30 3 15" fill="none" stroke="#4e7a4a" stroke-width="2.500"/><text x="${100 + i * 96}" y="125" font-size="11.500" fill="#4b5c50" text-anchor="middle">${i + 1} s</text>`).join('')}
        </svg>
        <table class="abs" style="top:290px"><thead><tr><th style="width:430px">What was measured</th><th style="width:210px">Result</th><th>In other words</th></tr></thead><tbody>
          <tr><td>Biggest gap between beep and flash, four cuts from three files</td><td><b>0.5 thousandths of a second</b></td><td>Far too small for anyone to notice</td></tr>
          <tr><td>Making a one-minute 1080p video</td><td><b>16.8 seconds</b></td><td>3.6 times faster than watching it (before effects were added)</td></tr>
          <tr><td>Captions for 100 seconds of talking</td><td><b>16 seconds</b></td><td>Measured once, after the first download</td></tr>
          <tr><td>Opening the editor</td><td><b>0.4 seconds</b></td><td>Measured on the test laptop itself, without internet delay</td></tr>
        </tbody></table>
        <small class="abs" style="left:0;top:482px;width:980px">Measured on 28 December 2026 on one laptop (AMD Ryzen 7 6800H, 16 GB of memory, Windows 11, Chrome). Other computers will differ. Not tested: Firefox, Safari, phones, and how correct captions are on many different real voices.</small>`,
      code: 'Tests are in <code>tests/unit</code>, <code>tests/e2e/engine</code> and <code>tests/e2e/app</code>. The separate measuring tool is FFmpeg, used by <code>tests/e2e/measure.ts</code>.',
    },

    parts: {
      title: 'The ready-made parts it is built with',
      short: 'The ready-made parts',
      lead: 'Nobody builds a car by first inventing the wheel. Offcut uses free parts made by other people and adds its own code on top. Every part here costs $0 in this project.',
      body: `
        <table><thead><tr><th style="width:215px">Part</th><th style="width:420px">What it does here</th><th>Think of it as</th></tr></thead><tbody>
          <tr><td><b>React</b></td><td>Keeps the screen up to date when something changes</td><td>A shop window that rearranges itself</td></tr>
          <tr><td><b>TypeScript</b></td><td>The language the code is written in. It finds many mistakes early</td><td>Spell-check for code</td></tr>
          <tr><td><b>Zustand</b></td><td>Holds what the screen needs to know right now</td><td>A shared notice board</td></tr>
          <tr><td><b>WebCodecs</b> (in the browser)</td><td>Opens and squeezes video with your computer’s own video hardware</td><td>The engine under the bonnet</td></tr>
          <tr><td><b>Mediabunny</b></td><td>Reads and writes files such as MP4, MOV and WebM</td><td>Someone who can open any box</td></tr>
          <tr><td><b>Whisper tiny</b></td><td>The speech model that turns talking into words</td><td>A fast typist who sometimes mishears</td></tr>
          <tr><td><b>Transformers.js, ONNX Runtime</b></td><td>Run the speech model inside a web page</td><td>The typist’s desk and chair</td></tr>
          <tr><td><b>Vite</b></td><td>Packs all the code into small website files</td><td>The packing machine</td></tr>
          <tr><td><b>Workbox</b></td><td>Keeps a copy of the app, so it opens offline</td><td>A spare key</td></tr>
          <tr><td><b>Vitest, Playwright, FFmpeg</b></td><td>Test the rules, click through the app, measure the exports</td><td>Inspectors. They are not part of the app</td></tr>
          <tr><td><b>GitHub, Cloudflare Pages</b></td><td>Store the code and show the website, on free plans</td><td>The library and the shop</td></tr>
        </tbody></table>
        <p class="abs" style="left:0;top:462px;width:980px;color:var(--soft)"><b>What Offcut’s own code adds:</b> the whole screen, the editing rules, the painter, the sound mixer, playing in time, captions that follow the voice, saving, project files and the tests.</p>`,
      code: 'The full list with versions is in <code>package.json</code>. Licences and credits are at the end of <code>README.md</code>.',
    },

    code: {
      title: 'A map of the code',
      short: 'A map of the code',
      lead: 'The code is sorted into folders by job. Each floor mostly asks the ones below for help. The rule book at the bottom needs nobody, so it can be tested alone in seconds.',
      body: `
        <div class="abs" style="left:0;top:0">${flow(520, 470, 'Folders stacked like floors', [
          floor('ui', 0, 'src/ui', 'The screen', count('src/ui'), 'screen'),
          floor('state', 96, 'src/state', 'The office: actions, saving, memory', count('src/state'), 'disk'),
          floor('workers', 192, 'src/workers', 'The four helpers', count('src/workers'), 'person'),
          floor('engine', 288, 'src/engine', 'The workshop: video and sound', count('src/engine'), 'brush'),
          floor('core', 384, 'src/core', 'The rule book: plain sums and lists', count('src/core'), 'list'),
        ], [{ from: 'ui', to: 'state' }, { from: 'state', to: 'workers' }, { from: 'workers', to: 'engine' }, { from: 'engine', to: 'core' }])}</div>
        <small class="abs" style="left:0;top:476px;width:520px">Beside the building: <b>src/landing</b> is the welcome page, <b>tests</b> holds ${count('tests').lines.toLocaleString('en')} lines of tests, <b>tools</b> makes pictures and this guide, and <b>docs</b> holds the documents.</small>
        <h2 class="abs" style="left:566px;top:0">“I want to change…”</h2>
        <table class="abs" style="left:566px;width:452px;top:28px"><tbody>
          ${[
            ['a colour or a size on screen', 'src/ui/tokens.css'], ['the tools on the left', 'src/ui/panels.tsx'], ['what a button does', 'src/state/actions.ts'],
            ['keyboard shortcuts', 'src/ui/shortcuts.ts'], ['how cutting works', 'src/core/timeline.ts'], ['a colour filter', 'src/core/effects.ts'],
            ['how captions are split', 'src/core/captions.ts'], ['how captions look', 'src/engine/compositor.ts'], ['how music gets quieter', 'src/engine/mix.ts'],
            ['the quality of exports', 'src/engine/exporter.ts'], ['the limits for big files', 'src/core/limits.ts'], ['the welcome page', 'index.html'],
          ].map(([what, where]) => `<tr><td>${what}</td><td class="num"><code>${where}</code></td></tr>`).join('')}
        </tbody></table>`,
      code: 'To run it yourself, install Node, then type <code>npm install</code> and <code>npm run dev</code>, and open <code>localhost:3003</code>. No accounts or keys are needed.',
    },

    limits: {
      title: 'What it cannot do yet',
      short: 'What it cannot do yet',
      lead: 'Every tool has limits. Knowing them is part of understanding how it is built.',
      body: `
        <table><thead><tr><th style="width:290px">Limit</th><th style="width:330px">What it means for you</th><th>Why it is so</th></tr></thead><tbody>
          <tr><td><b>Made for short videos</b></td><td>Over 10 minutes, or in 4K, it gets slow. It warns you first</td><td>Your own computer does all the work</td></tr>
          <tr><td><b>Chrome or Edge on a computer</b></td><td>Firefox, Safari and phones may or may not work</td><td>Nobody has tested them yet</td></tr>
          <tr><td><b>Always 30 pictures a second</b></td><td>Very smooth 60-picture videos lose half their pictures</td><td>One fixed number keeps cuts and sound exact</td></tr>
          <tr><td><b>Captions in English only</b></td><td>Other languages will come out wrong</td><td>The small model only learned English</td></tr>
          <tr><td><b>Captions contain mistakes</b></td><td>Always read them before you publish</td><td>A bigger model would be a bigger download</td></tr>
          <tr><td><b>One row of video</b></td><td>No picture on top of another, no fancy change-overs</td><td>Kept simple on purpose</td></tr>
          <tr><td><b>Some iPhone videos</b></td><td>The HEVC type may not open. Convert it to H.264 first</td><td>It depends on what your browser can read</td></tr>
          <tr><td><b>Projects live in one browser</b></td><td>They do not appear on your other devices by themselves</td><td>There are no accounts. Use ${go('file', 'project files')} instead</td></tr>
        </tbody></table>
        <h2 class="abs" style="left:0;top:404px">What could come next</h2>
        <p class="abs" style="left:0;top:430px;width:980px;color:var(--soft)">These are ideas, not promises. Offcut could make small copies of big videos, so moving around in 4K feels quick. It could skip the squeezing for parts that were only cut. And it could read long sound in pieces, so that captions for long videos need less memory.</p>`,
      code: 'The same limits are listed in <code>README.md</code>. <code>INTERVIEW.md</code> explains the hardest problems and how they were solved.',
    },

    dictionary: {
      title: 'Small dictionary',
      short: 'Small dictionary',
      lead: 'Words you may hear when people talk about this project, in one or two sentences each.',
      body: `<div class="glossary">${[
        ['AAC', 'A common way to squeeze sound. The sound in your exported video uses it.'],
        ['Browser', 'The program you visit websites with, such as Chrome or Edge.'],
        ['Build', 'Turning the code people write into the files a website needs.'],
        ['Cache', 'A copy kept nearby, so it does not have to be fetched again.'],
        ['Clip', 'One piece of a video on the timeline.'],
        ['Codec', 'A method for squeezing video or sound, and opening it again.'],
        ['Decode, encode', 'To open squeezed video, and to squeeze it.'],
        ['Export', 'Making the finished video file.'],
        ['Frame', 'One still picture of a video.'],
        ['H.264', 'The most common way to squeeze video. Almost every device can play it.'],
        ['Hugging Face', 'A website that shares models like the one used for captions.'],
        ['MB, GB', 'Sizes of files. 1,000 MB is about 1 GB. A photo is a few MB.'],
        ['Model', 'A program that learned from examples instead of being told rules.'],
        ['MP4', 'A box that holds squeezed video and sound together.'],
        ['Open source', 'Code that anyone may read, use and change. Offcut is open source.'],
        ['Pitch', 'How high or low a sound is. Mice squeak at a high pitch.'],
        ['Playhead', 'The line that marks the moment you are looking at.'],
        ['Push', 'Sending changed code to GitHub.'],
        ['Repository', 'The folder with all the code and its whole history.'],
        ['Server', 'A computer that works for a website. Offcut’s only hands out files.'],
        ['Service worker', 'The part that keeps a copy of the app, so it opens offline.'],
        ['Timeline', 'The strip at the bottom where your clips lie in order.'],
        ['1080p, 720p', 'How many rows of dots a picture has. More rows look sharper.'],
        ['Web worker', 'A helper that works beside the page, so the page does not freeze.'],
      ].map(([word, text]) => `<div><b>${word}</b>${text}</div>`).join('')}</div>`,
      code: `Read the code at <a href="https://github.com/gursimran0880/offcut">github.com/gursimran0880/offcut</a>, or try the editor at <a href="https://offcut-app.pages.dev">offcut-app.pages.dev</a>.`,
    },
  };
}

type Bar = [kind: 'work' | 'click', left: number, width: number, text: string];
const lane = (top: number, bars: Bar[], name = 'The page') =>
  `<div class="abs" style="left:0;top:${top}px;width:1018px;height:34px"><span class="abs" style="left:0;top:7px;font-size:13px;color:var(--soft)">${name}</span><div class="abs" style="left:92px;right:0;top:0;height:34px;border-radius:8px;background:#e9edd6">${bars.map(([kind, left, width, text]) =>
    `<div class="abs" style="left:${left}px;top:0;width:${width}px;height:34px;border-radius:8px;font-size:12.5px;font-weight:600;line-height:34px;text-align:center;white-space:nowrap;${kind === 'work' ? 'background:var(--deep);color:var(--cream)' : 'background:var(--amber);color:#241703'}">${text}</div>`).join('')}</div></div>`;

type Strip = [name: string, x: number, width: number, colour: string, words: string, offset: number, length: number];
const film = (top: number, title: string, strips: Strip[]) => `
  <text x="0" y="${top + 14}" font-size="14" font-weight="650" fill="#0b2d1b">${title}</text>
  ${strips.map(([name, x, w, colour, words, offset, length]) => `<rect x="${x}" y="${top + 58}" width="${w}" height="46" rx="8" fill="${colour}"/><text x="${x + 14}" y="${top + 86}" font-size="13" font-weight="650" fill="#eef1d6">Clip ${name}</text>
    <rect x="${x + offset}" y="${top + 26}" width="${length}" height="26" rx="6" fill="#b2b773"/><text x="${x + offset + length / 2}" y="${top + 43}" font-size="12" font-weight="600" text-anchor="middle" fill="#1b1d0a">${words}</text>`).join('')}`;

const floor = (id: string, y: number, folder: string, job: string, { files, lines }: { files: number; lines: number }, name: Node['icon']): Node => ({
  id, kind: 'does', at: at(0, y, 520, 68), title: `${job}`, text: `<b style="display:inline;font-size:12px;color:var(--amber)">${folder}</b> &nbsp;${files} files, ${lines.toLocaleString('en')} lines`, icon: name,
});

export const keyRow = (kind: Node['kind'], title: string, text: string) => `<div class="node ${kind}">${kind === 'ask' ? '<svg class="shape" viewBox="0 0 172 40"><path d="M20 1H152L171 20L152 39H20L1 20z"/></svg>' : ''}<div><b>${title}</b></div></div><span>${text}</span>`;
