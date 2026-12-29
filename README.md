# Offcut

A video editor with automatic captions that runs entirely in your browser. Add a clip, cut it, generate captions, add text, music and filters, and download an MP4. Nothing is uploaded, because your own computer does the work.

**Try it:** https://offcut-app.pages.dev (Chrome or Edge on a computer)

![The Offcut editor with its sample project open](docs/editor.png)

## The problem

Captioning a short clip usually means uploading it to someone else's server, waiting, and often paying or accepting a watermark. Browsers can now decode and encode video using the computer's own hardware, and small speech models run on an ordinary laptop. Offcut puts those together, so the whole job happens on your machine and the site costs nothing to host.

## What it does

- **Edit:** several clips on one timeline, with split, drag to trim, reorder, duplicate, delete, undo and redo. Edges snap to the playhead.
- **Clip controls:** speed from 0.25× to 4× without changing the pitch, volume, mute, fades, zoom, position, turn and flip.
- **Colour:** six filters, plus brightness, contrast, colour and warmth.
- **Text:** titles in four styles on their own track, dragged into place on the picture.
- **Music:** one track that can repeat, fade, and get quieter when the clips have sound.
- **Preview:** frame-accurate, and drawn by the same code as the export.
- **Captions:** recognised on your device, editable, and burned into the video in one of three styles. They can also be saved as SRT or VTT subtitles.
- **Export:** MP4 (H.264 and AAC) in landscape, square or vertical, at 720p or 1080p, with progress and cancel. Bars can be filled with a blurred copy of the picture.
- **Projects:** every project and its videos stay in your browser, so a refresh loses nothing. A project can be copied, or saved as one `.offcut` file and opened on another computer.
- **Memory:** new projects start with your last caption style, text colours and export quality. A name or word you correct twice is right the next time captions are generated.
- **Offline:** installable, and works without a connection after the first visit. Captions need one download first.

## How it works

New to all this? **[How Offcut works (PDF)](docs/how-offcut-works.pdf)** explains the whole project in 26 illustrated pages, with no technical knowledge needed.

```mermaid
flowchart LR
  file[Your video] --> disk[(Private browser storage)]
  subgraph page [Page]
    ui[React interface] --> core[Editing logic<br/>plain functions, undo history]
    clock[Sound card clock]
  end
  subgraph workers [Web workers]
    preview[Preview]
    export[Export]
    captions[Captions<br/>Whisper tiny]
  end
  subgraph engine [Shared engine]
    decode[Decode<br/>Mediabunny + WebCodecs] --> draw[Draw picture, colour,<br/>captions and titles]
    decode --> mix[Resample, change speed<br/>and mix sound]
  end
  disk --> decode
  core --> preview & export & captions
  clock --> preview
  preview --> engine
  export --> engine
  captions --> mix
  export --> mp4[MP4 download]
  hub[(Hugging Face)] -. model, on request .-> captions
```

| Folder | Contents |
| --- | --- |
| `src/core` | Editing rules, captions, layout and history. No browser code, fully unit tested. |
| `src/engine` | Decoding, sound, drawing, export and playback. |
| `src/workers` | The background jobs: preview, export, captions, and timeline pictures. |
| `src/state` | The open project, every action on it, the saved projects, and what is remembered between them. |
| `src/ui` | The React interface. |

[INTERVIEW.md](INTERVIEW.md) explains the design choices and the hardest problems.

## Run it

You need Node 22.12 or newer, and Chrome or Edge.

```sh
npm install
npm run dev
```

Then open http://localhost:3003, or http://localhost:3003/edit for the editor itself. There are no keys or accounts to set up.

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests |
| `npm run test:engine` | Exports real files in Chrome and measures them with FFmpeg |
| `npm run test:app` | Builds the site, then tests it with the headers the real host sends |
| `node tools/guide.ts` | Remakes the PDF guide, and stops if anything in it does not fit |
| `node tools/bench.ts` | Measures export speed, while `npm run dev` is running |

The landing page is `index.html` with `src/landing/`. The editor is `edit.html`, served at `/edit`.

The browser tests also use port 3003, so stop the dev server first.

### Publish it

It is a static site. On Cloudflare Pages, use the build command `npm run build` and the output folder `dist`. The free plan allows 500 builds a month, and requests for static files are free and unlimited ([limits](https://developers.cloudflare.com/pages/platform/limits/), [pricing](https://developers.cloudflare.com/pages/functions/pricing/), checked 28 December 2026).

## Measured results

Measured on 28 December 2026 on a laptop with an AMD Ryzen 7 6800H, 16 GB of memory, Windows 11 and Chrome 160. The export times are from before speed, colour, text and music were added, and have not been measured again since.

**Export time against clip length.** Source: 1080p H.264 at about 12 Mbps with added noise. Each figure is the median of three runs.

| Clip length | Output | Time to export | Speed | File size |
| --- | --- | --- | --- | --- |
| 15 s | 1080p | 6.3 s | 2.4× real time | 17 MB |
| 60 s | 1080p | 16.8 s | 3.6× real time | 65 MB |
| 60 s | 720p | 13.5 s | 4.4× real time | 29 MB |

Short clips look slower because every export spends a moment starting up.

**Sound against picture.** Clips with a flash and a beep every second are trimmed, exported, then decoded with FFmpeg.

| Export | Largest gap between beep and flash |
| --- | --- |
| One trimmed clip, 44.1 kHz sound | 0.0 ms |
| Four cuts from three files (30 fps, 29.97 fps, WebM) | 0.5 ms |
| One minute, first beep and last beep | 0.0 ms and 0.0 ms |
| Using the bundled AAC encoder | 0.0 ms |

Flash times are only known to the nearest frame, so these figures show agreement on the 30 fps grid.

**Opening the app.** Ready to edit in 0.4 seconds in a freshly started Chrome or Edge, from a local server. One run in each.

**Captions.** 100 seconds of speech took 16 seconds to transcribe, after a first download of about 60 MB (a 44 MB model, plus the code that runs it). One run, on the same laptop. Accuracy on real recordings was not measured. In a one-minute test script read by Windows' built-in voices, all 86 words were right, with pauses of 0.7, 3 and about 6 seconds between sentences. On the sample speech the model gets most words right, but hears "in this decade" as "dislocate".

## Known limits

- Built for short clips in Chrome and Edge on a computer. Firefox, Safari and phones are untested.
- Exports are always 30 fps, so 60 fps footage loses half its frames.
- Captions are English only, and the small model makes mistakes. Check the wording.
- Some formats depend on the browser. HEVC video from iPhones may not open everywhere.
- One video track and one music track. No transitions between clips.
- A project lives in one browser on one device. Clearing the browser's data deletes it.
- 4K and very long files work slowly, and the app warns before adding them.

## Credits

- [Mediabunny](https://mediabunny.dev) (MPL-2.0) reads and writes media files.
- [Transformers.js](https://github.com/huggingface/transformers.js) (Apache-2.0) and [ONNX Runtime](https://onnxruntime.ai) (MIT) run the speech model.
- [Whisper tiny.en](https://huggingface.co/openai/whisper-tiny.en) by OpenAI (Apache-2.0), [converted by the ONNX community](https://huggingface.co/onnx-community/whisper-tiny.en_timestamped).
- [Archivo](https://github.com/Omnibus-Type/Archivo) typeface in videos and [Google Sans Flex](https://fonts.google.com/specimen/Google+Sans+Flex) in the interface (both SIL Open Font License).
- Sample footage courtesy of NASA: [Artemis I launch](https://images.nasa.gov/details/KSC-20221116-MH-NAS01-0001-Artemis_I_Launch_Engineering_Views_Tracking_LC_39B-3319023), [4K Earth Views](https://images.nasa.gov/details/jsc2021m000138_4K_Earth_Views_Extended_Cut_for_Earth_Day_%202021_210422-4KMP4) and [Apollo 11 moonwalk](https://images.nasa.gov/details/Apollo_11_moonwalk_montage_720p). The clips were cropped and given new sound. NASA does not endorse Offcut. The sample sound is from President John F. Kennedy's address at Rice University, 12 September 1962, [marked public domain](https://commons.wikimedia.org/wiki/File:Jfk_rice_university_we_choose_to_go_to_the_moon.ogg), from the John F. Kennedy Presidential Library and Museum.
- FFmpeg checks the exports during testing. It is not part of the app.

Offcut's own code is under the [MIT License](LICENSE).
