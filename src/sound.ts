import { isTauri } from "./platform";

/**
 * Sound processing for radio: an equalizer, even volume between stations
 * ("normalize"), and the analyser the visualizer reads.
 *
 * The browser only lets a page process audio that the station allows (CORS),
 * so processed streams play through the app's local proxy (stream_proxy.rs),
 * which adds that permission. YouTube and TV play in their own players and
 * are not processed.
 */

export type EqPreset = "flat" | "bass" | "vocal" | "treble" | "night" | "custom";
export const EQ_PRESETS: EqPreset[] = ["flat", "bass", "vocal", "treble", "night", "custom"];
/** Band centres in Hz (low shelf, three peaks, high shelf). */
export const EQ_BANDS = [60, 250, 1000, 4000, 12000];
const PRESET_GAINS: Record<Exclude<EqPreset, "custom">, number[]> = {
  flat: [0, 0, 0, 0, 0],
  bass: [6, 3.5, 0, 0, 0.5],
  vocal: [-2, -1, 3, 3.5, 1],
  treble: [0, 0, 0.5, 3, 5],
  // Quiet listening: softer lows and highs, and a compressor that evens out loud and soft parts.
  night: [-3, 0, 1.5, 1, -2],
};

export interface SoundSettings {
  eq: EqPreset;
  /** Custom gains in dB (−12…12), one per band. */
  bands: number[];
  normalize: boolean;
  crossfade: boolean;
  visualizer: boolean;
}
export const DEFAULT_SOUND: SoundSettings = { eq: "flat", bands: [0, 0, 0, 0, 0], normalize: false, crossfade: true, visualizer: false };

export const gainsFor = (s: SoundSettings) => (s.eq === "custom" ? s.bands : PRESET_GAINS[s.eq]);
/** Does anything need the audio to go through the processing graph? */
export const needsProcessing = (s: SoundSettings) => s.eq !== "flat" || s.normalize || s.visualizer;

let proxyPort: number | null | undefined;
/** The local proxy's port (app only). */
export async function streamProxy(): Promise<number | null> {
  if (proxyPort !== undefined) return proxyPort;
  if (!isTauri) return (proxyPort = null);
  const { invoke } = await import("@tauri-apps/api/core");
  // The proxy starts with the app; give it a moment on the very first call.
  for (let i = 0; i < 10; i++) {
    const p = await invoke<number | null>("stream_proxy_port").catch(() => null);
    if (p) return (proxyPort = p);
    await new Promise((r) => setTimeout(r, 100));
  }
  return (proxyPort = null);
}
export const proxied = (port: number, url: string) => `http://127.0.0.1:${port}/s?u=${encodeURIComponent(url)}`;

const TARGET_RMS = 0.1; // about −20 dBFS: a comfortable, even level
const MAX_BOOST = 2.5;
const MIN_GAIN = 0.4;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private level: GainNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private compressor: DynamicsCompressorNode | null = null;
  analyser: AnalyserNode | null = null;
  private attached = new WeakSet<HTMLMediaElement>();
  private settings: SoundSettings = DEFAULT_SOUND;
  private levelTimer: number | undefined;
  private buf: Float32Array<ArrayBuffer> | null = null;
  /** The element whose sound goes through the graph right now. */
  active: HTMLMediaElement | null = null;

  private build() {
    if (this.ctx) return this.ctx;
    const ctx = new AudioContext({ latencyHint: "playback" });
    this.level = ctx.createGain();
    this.filters = EQ_BANDS.map((f, i) => {
      const b = ctx.createBiquadFilter();
      b.type = i === 0 ? "lowshelf" : i === EQ_BANDS.length - 1 ? "highshelf" : "peaking";
      b.frequency.value = f;
      b.Q.value = 1;
      return b;
    });
    this.compressor = ctx.createDynamicsCompressor();
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.8;
    let node: AudioNode = this.level;
    for (const f of this.filters) {
      node.connect(f);
      node = f;
    }
    node.connect(this.compressor);
    this.compressor.connect(this.analyser);
    this.analyser.connect(ctx.destination);
    this.ctx = ctx;
    this.apply();
    return ctx;
  }

  /** Route an element's sound through the graph (once per element, for good). */
  attach(el: HTMLMediaElement) {
    const ctx = this.build();
    if (!this.attached.has(el)) {
      ctx.createMediaElementSource(el).connect(this.level!);
      this.attached.add(el);
    }
    this.active = el;
    if (ctx.state === "suspended") void ctx.resume();
  }

  isAttached(el: HTMLMediaElement) {
    return this.attached.has(el);
  }

  set(s: SoundSettings) {
    this.settings = s;
    this.apply();
  }

  private apply() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    gainsFor(this.settings).forEach((g, i) => this.filters[i]?.gain.setTargetAtTime(g, t, 0.05));
    const c = this.compressor!;
    const night = this.settings.eq === "night";
    // Night: a firm compressor. Otherwise only a gentle limiter, so boosts can't clip.
    c.threshold.setTargetAtTime(night ? -30 : -3, t, 0.05);
    c.ratio.setTargetAtTime(night ? 6 : 20, t, 0.05);
    c.knee.setTargetAtTime(night ? 20 : 0, t, 0.05);
    c.attack.setTargetAtTime(0.005, t, 0.05);
    c.release.setTargetAtTime(0.25, t, 0.05);
    window.clearInterval(this.levelTimer);
    if (this.settings.normalize) this.levelTimer = window.setInterval(() => this.measure(), 250);
    else this.level!.gain.setTargetAtTime(1, t, 0.3);
  }

  /** Even volume: nudge the gain toward a target loudness, slowly, so music keeps its dynamics. */
  private measure() {
    const a = this.analyser;
    if (!a || !this.ctx || !this.active || this.active.paused) return;
    if (!this.buf || this.buf.length !== a.fftSize) this.buf = new Float32Array(a.fftSize);
    a.getFloatTimeDomainData(this.buf);
    let sum = 0;
    for (const v of this.buf) sum += v * v;
    const rms = Math.sqrt(sum / this.buf.length) / Math.max(this.level!.gain.value, 0.01);
    if (rms < 0.005) return; // silence between tracks: leave the gain alone
    const want = Math.min(MAX_BOOST, Math.max(MIN_GAIN, TARGET_RMS / rms));
    const now = this.level!.gain.value;
    this.level!.gain.setTargetAtTime(now + (want - now) * 0.15, this.ctx.currentTime, 0.4);
  }

  /** A new station: start the even-volume level from neutral. */
  resetLevel() {
    if (this.ctx && this.level) this.level.gain.setTargetAtTime(1, this.ctx.currentTime, 0.05);
  }
}

export const soundEngine = new SoundEngine();

/** The proxy's port if it's already known (for code that can't wait). */
export const proxyPortNow = () => proxyPort ?? null;
