import { timelineLength } from '../core/timeline.ts';
import { FPS, SAMPLE_RATE, SAMPLES_PER_FRAME, type Project } from '../core/types.ts';
import type { PreviewReply, PreviewRequest } from '../workers/preview.worker.ts';

export interface PlayerEvents {
  /** The playhead, in whole frames. Runs up to and including the timeline's length. */
  onFrame(frame: number): void;
  onPlaying(playing: boolean): void;
  onDrawn?(frame: number): void;
  onError(message: string): void;
}

/**
 * Plays the timeline. The worker decodes and draws; this side plays the sound and
 * reports the sound card's clock back, so pictures follow what is actually heard.
 */
export class Player {
  private worker = new Worker(new URL('../workers/preview.worker.ts', import.meta.url), { type: 'module' });
  private audio: AudioContext | null = null;
  private sources = new Set<AudioBufferSourceNode>();
  private waiting: Extract<PreviewReply, { type: 'audio' }>[] = [];
  private events: PlayerEvents;
  private run = 0;
  private runs = 0;
  private from = 0;
  /** Sound card time at which frame `from` is heard; null until playback is primed. */
  private zero: number | null = null;
  private length = 0;
  private raf = 0;

  constructor(canvas: HTMLCanvasElement, events: PlayerEvents) {
    this.events = events;
    this.worker.onmessage = ({ data }: MessageEvent<PreviewReply>) => this.receive(data);
    this.worker.onerror = (event) => events.onError(event.message || 'The preview stopped unexpectedly.');
    const offscreen = canvas.transferControlToOffscreen();
    this.send({ type: 'init', canvas: offscreen }, [offscreen]);
  }

  get playing() {
    return this.run !== 0;
  }

  addFile(id: string, file: Blob) {
    this.send({ type: 'file', id, file });
  }

  setProject(project: Project) {
    this.length = timelineLength(project.clips);
    this.send({ type: 'project', project });
  }

  resize(width: number, height: number) {
    this.send({ type: 'size', width, height });
  }

  seek(frame: number) {
    this.stop();
    this.send({ type: 'seek', frame: Math.max(0, Math.min(frame, this.length)) });
  }

  async play(frame: number) {
    if (this.length === 0) return;
    this.stop();
    this.run = ++this.runs;
    this.from = frame >= this.length ? 0 : Math.max(0, Math.floor(frame));
    this.zero = null;
    this.events.onPlaying(true);
    this.audio ??= new AudioContext({ sampleRate: SAMPLE_RATE, latencyHint: 'interactive' });
    this.send({ type: 'play', frame: this.from, run: this.run });
    await this.audio.resume();
  }

  /** Stops and settles on the exact frame that was showing. */
  pause() {
    if (!this.playing) return;
    this.seek(Math.min(this.position(), this.length));
  }

  dispose() {
    this.stop();
    this.worker.terminate();
    void this.audio?.close();
  }

  private send(message: PreviewRequest, transfer: Transferable[] = []) {
    this.worker.postMessage(message, transfer);
  }

  private stop() {
    if (!this.run) return;
    this.run = 0;
    cancelAnimationFrame(this.raf);
    for (const source of this.sources) source.stop();
    this.sources.clear();
    this.waiting = [];
    this.send({ type: 'pause' });
    this.events.onPlaying(false);
  }

  private position() {
    if (this.zero === null || !this.audio) return this.from;
    const heard = this.audio.currentTime - (this.audio.outputLatency || 0) - this.zero;
    return this.from + Math.max(0, Math.floor(heard * FPS));
  }

  private receive(message: PreviewReply) {
    if (message.type === 'drawn') this.events.onDrawn?.(message.frame);
    else if (message.type === 'error') {
      this.stop();
      this.events.onError(message.message);
    } else if (message.run !== this.run) return;
    else if (message.type === 'audio') {
      if (this.zero === null) this.waiting.push(message);
      else this.schedule(message);
    } else {
      this.zero = this.audio!.currentTime + 0.06;
      for (const block of this.waiting) this.schedule(block);
      this.waiting = [];
      this.raf = requestAnimationFrame(this.tick);
    }
  }

  private schedule({ start, channels }: Extract<PreviewReply, { type: 'audio' }>) {
    const audio = this.audio!;
    const buffer = audio.createBuffer(channels.length, channels[0]!.length, SAMPLE_RATE);
    channels.forEach((samples, i) => buffer.copyToChannel(samples, i));
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(audio.destination);
    const at = this.zero! + (start - this.from * SAMPLES_PER_FRAME) / SAMPLE_RATE;
    const late = audio.currentTime - at;
    if (late >= buffer.duration) return;
    source.start(Math.max(at, audio.currentTime), Math.max(0, late));
    this.sources.add(source);
    source.onended = () => this.sources.delete(source);
  }

  private tick = () => {
    const frame = this.position();
    if (frame >= this.length) {
      this.stop();
      this.send({ type: 'seek', frame: this.length });
      this.events.onFrame(this.length);
      return;
    }
    this.send({ type: 'clock', frame, run: this.run });
    this.events.onFrame(frame);
    this.raf = requestAnimationFrame(this.tick);
  };
}
