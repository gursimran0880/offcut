# Interview notes

Everything here describes code in this repository. File names are given so you can open them and check before you talk about them.

## The project in thirty seconds

Offcut is a video editor that runs entirely in a browser tab. You add a clip, cut it, generate captions with a speech model running on your own computer, and download an MP4. There is no server: the site is static files, and its security policy lets the page connect only to itself and to the host of the speech model.

## Main design choices

| Choice | Alternative | Why |
| --- | --- | --- |
| One renderer for preview and export (`src/engine/`) | A `<video>` element for preview and a separate export path | Two paths drift apart. With one, "what you see is what you export" comes from the structure, and a test checks it. |
| WebCodecs with Mediabunny | FFmpeg compiled to WebAssembly | WebCodecs uses the computer's own video hardware and needs no large download. The cost is depending on what each browser can decode. |
| Whole frame numbers for every edit (`src/core/types.ts`) | Seconds as decimals | Cuts add up exactly. At 30 fps and 48 kHz, one frame is exactly 1600 audio samples, so sound and picture share one ruler. |
| Captions timed against the source clip (`src/core/captions.ts`) | Captions timed against the timeline | Trimming, splitting or reordering moves captions with the speech, with no code to keep them aligned. |
| Editing logic as plain functions (`src/core/`) | Logic inside React components | It can be tested in milliseconds without a browser. Undo is a list of earlier project values. |
| The sound card's clock drives playback (`src/engine/player.ts`) | A timer, with sound following | People notice a click in sound far sooner than a skipped picture, so pictures follow sound. |
| Project text in `localStorage`, video in the origin private file system | Everything in IndexedDB | A synchronous write finishes before the page can close, so a refresh loses nothing. Large files stream to disk instead. |
| Speech model on the CPU | On the graphics card with WebGPU | The WebGPU runtime is 25.6 MiB and Cloudflare Pages allows 25 MiB per file. The CPU build is 13.6 MiB, works on more machines, and is fast enough for short clips. |

## The hardest problems

**Keeping sound in sync across mixed files.** Clips arrive at 44.1 or 48 kHz and at different frame rates. `src/engine/audio.ts` places every decoded block by its timestamp, forgives small rounding in the container, treats larger jumps as real gaps, and converts to 48 kHz. Resampling reads from an absolute source position for each block, so rounding error cannot build up. FFmpeg then measures the finished file: each beep must land on its flash.

**Asking for the right frame.** A file may store the time of a frame as 67 ms when the exact value is 66.67 ms. Asking for the picture at 66.67 ms would return the previous one. `sourceTime` in `src/engine/video.ts` asks for the middle of each frame instead, which leaves half a frame of tolerance either way.

**Not running out of memory.** One decoded 1080p frame is about 3 MB in its raw form, so a minute would be over 5 GB. The exporter handles one frame at a time and closes it straight away. The encoder slows the loop down when it falls behind, and the MP4 is written to disk in 4 MB pieces instead of being held in memory. Preview keeps at most eight decoded frames.

**A file the host would refuse.** The caption library refers to a runtime we never load, and the bundler copied it into the build. At 25.6 MiB it would have blocked the deployment. The build now removes it, and fails if any other file is over the limit (`vite.config.ts`).

**A blank page for over three seconds.** Two tests failed in Edge because the app appeared late. Timing each step showed that the first question about hardware video encoding takes a freshly started browser about three seconds to answer. The start-up check now asks about software encoding, which takes about a tenth of a second, and hardware is looked up when an export begins. Opening the app went from 3.7 to 0.4 seconds (`src/engine/support.ts`).

**Captions that vanished after a pause.** A one-minute test clip with pauses of about six seconds lost its last two sentences: 19 of 86 words were wrong or missing. The same speech with short pauses was perfect, so the silence was confusing the model. My first fix joined the speech together without the silences. Every word came back, but some last words were placed after the silence, about five seconds late. The final version finds each stretch of speech and transcribes it alone, so a word cannot cross a pause (`src/core/speech.ts`). All 86 words are now right.

**A test failure that was not a bug.** Longer exports appeared to have their downloads cancelled. The same export worked outside the test runner, which pointed to the runner: its download folder went past Windows' 260 character path limit. Moving the folder fixed it. The lesson was to isolate the failure before changing product code.

**Changing speed without changing pitch.** Playing sound faster normally makes voices squeak. `src/engine/stretch.ts` cuts the sound into 40 ms windows and lays them over each other at a new spacing (a method called WSOLA). It moves each window by up to 10 ms to where its wave best continues the one before. In the tests, a 440 Hz tone stays within 1 Hz at 0.5×, 1.5× and 3×.

**Fast clips that would not play.** At double speed the export worked, but the preview never started. Playback waited for eight decoded pictures, and the browser's video decoder stopped at seven, because it reuses a small set of picture buffers and we were still holding them. Each side was waiting for the other. Playback now starts with four pictures and never waits longer than a second after the first (`src/workers/preview.worker.ts`). A test that plays with every effect on found this.

**Keeping many projects without losing a video.** Videos are large, so ones that no project uses must be deleted. A mistake there would destroy someone's work. The clean-up in `src/state/actions.ts` keeps any video mentioned by the open project, by its undo steps, or by any saved project. If even one saved project cannot be read, it deletes nothing. Before another project opens, the current one is written to disk first, and if that fails the switch is cancelled.

**Opening a file from a stranger.** An `.offcut` file is an ordinary uncompressed ZIP, so any unzip program can get the videos out. Bad data inside one could be saved and then stop the app from opening every time. So `src/core/projectFile.ts` reads each field by name, checks its type and range, and drops what does not fit. Video lengths and sizes are measured again rather than believed, and everything gets a new id, so a file cannot overwrite a project that is already there.

## Ten likely questions

**1. Why do it in the browser at all?**
Privacy and cost. The video never leaves the computer, there is no upload to wait for, and with no server doing the work it costs nothing to host. The trade-off is that speed depends on the visitor's machine, and browser support matters.

**2. How do you know the sound is in sync?**
I generate clips with a white flash and a beep at the start of every second, using FFmpeg, so the test files are not made by my own code. I trim and export them in real Chrome, then decode the result with FFmpeg and compare the time of each beep with the frame of each flash. The test fails if any pair is more than one frame apart, or if a one-minute export drifts by more than 5 ms. The README has the measured figures.

**3. Walk me through an export.**
`exportJob.ts` starts a worker with the project and the files. Clips are flattened into continuous runs of source frames. For each timeline frame the worker decodes the picture, draws it with any caption, and passes it to the H.264 encoder. Sound is mixed in small blocks, kept level with the video. Both go to Mediabunny, which writes the MP4 to a private file on disk. The page then offers that file as a download.

**4. How do you make the preview match the export?**
They call the same `Compositor`, the same frame lookup and the same audio renderer. Captions are laid out on a virtual canvas with a 1080 pixel short side and then scaled, so lines break in the same places at any size. A test compares paused preview frames with frames of the exported file, and requires each to be closer to its own frame than to the ones beside it.

**5. How does undo work?**
Every edit is a function from one project value to the next, without changing the old one. History is a list of past values, the present and a list of future values. Unchanged parts are shared, so a step is cheap. Edits with the same tag in a row, such as one drag, merge into one step until the drag ends.

**6. What happens if decoding cannot keep up during playback?**
Sound keeps going. On each screen refresh the worker shows the newest picture that is due and closes any older ones. If it falls more than 15 frames behind, it stops decoding what is already late and restarts a little ahead of the clock.

**7. How do captions work, and how accurate are they?**
A worker loads Whisper tiny (English) through Transformers.js when someone first asks. It reads the used parts of each clip as 16 kHz mono sound, splits it at pauses longer than two seconds, and returns words with times. Those are grouped into short captions at sentence ends, pauses and commas. A model this small makes mistakes: in the sample speech it hears "in this decade" as "dislocate". That is why every caption can be edited, and why the app asks people to check the wording.

**8. How do you back up "nothing is uploaded"?**
The Content-Security-Policy in `public/_headers` allows connections only to the site itself and to Hugging Face, where the model comes from. A test records every request while captions are generated and fails on anything other than a plain download. Someone can also load the app once, go offline and keep editing, which is tested too.

**9. What would you do differently for long videos or slow machines?**
First, make small preview copies of large files, so scrubbing 4K stays quick. Next, skip re-encoding for parts that are only trimmed. I would also send speech to the model in overlapping pieces as it is read, instead of holding a whole clip's sound in memory. For now the app warns about large files before adding them.

**10. What are the weakest parts today?**
Output is fixed at 30 fps, so 60 fps footage loses half its frames. There is one video track and no transitions. Captions are English only. HEVC video, common on iPhones, works only where the browser can decode it. Firefox and Safari are untested. The README lists these limits as well.
