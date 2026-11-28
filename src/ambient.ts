/**
 * Ambient sounds. Rain, fireplace and keyboard are real recordings
 * (public domain / Creative Commons, see public/sounds/CREDITS.md); ocean and
 * brown noise are synthesized. Each plays as a seamless loop through its own
 * gain node so the sounds can be mixed.
 */

export type AmbientId = "rain" | "waves" | "fire" | "keyboard" | "brown";
export const AMBIENT_IDS: AmbientId[] = ["rain", "waves", "fire", "keyboard", "brown"];

/** Sounds that come from recordings in public/sounds/<id>.mp3. */
const RECORDED: Partial<Record<AmbientId, string>> = {
  rain: "/sounds/rain.mp3",
  fire: "/sounds/fire.mp3",
  keyboard: "/sounds/keyboard.mp3",
};

const SR = 44100;

/** Deterministic noise so loops sound the same every launch. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One-pole low-pass, in place. */
function lowpass(data: Float32Array, cutoff: number) {
  const a = Math.exp((-2 * Math.PI * cutoff) / SR);
  let y = 0;
  for (let i = 0; i < data.length; i++) data[i] = y = (1 - a) * data[i] + a * y;
}

function highpass(data: Float32Array, cutoff: number) {
  const copy = Float32Array.from(data);
  lowpass(copy, cutoff);
  for (let i = 0; i < data.length; i++) data[i] -= copy[i];
}

function normalize(data: Float32Array, peak = 0.9) {
  let max = 0;
  for (const v of data) max = Math.max(max, Math.abs(v));
  if (max > 0) for (let i = 0; i < data.length; i++) data[i] *= peak / max;
}

/** Fade the end into the start so the loop point is seamless. */
function makeLoopable(data: Float32Array, fadeSec = 0.5) {
  const n = Math.floor(fadeSec * SR);
  const out = data.slice(0, data.length - n);
  for (let i = 0; i < n; i++) {
    const t = i / n;
    out[i] = out[i] * t + data[data.length - n + i] * (1 - t);
  }
  return out;
}

function white(len: number, r: () => number) {
  const d = new Float32Array(len);
  for (let i = 0; i < len; i++) d[i] = r() * 2 - 1;
  return d;
}

function brownNoise(sec: number, seed: number) {
  const r = rng(seed);
  const d = new Float32Array(Math.floor(sec * SR));
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    last = (last + 0.02 * (r() * 2 - 1)) / 1.02;
    d[i] = last;
  }
  highpass(d, 20);
  normalize(d, 0.8);
  return d;
}


const SYNTH: Partial<Record<AmbientId, () => Float32Array>> = {
  brown: () => makeLoopable(brownNoise(12, 1)),


  waves: () => {
    // Swell period divides the loop length, so the loop stays in phase.
    // 16.5 s rendered, 0.5 s cross-faded away: a 16 s loop holding two whole swells.
    const sec = 16.5;
    const d = brownNoise(sec, 3);
    const r = rng(4);
    const hiss = white(d.length, r);
    lowpass(hiss, 1200);
    for (let i = 0; i < d.length; i++) {
      const t = i / SR;
      const swell = Math.pow(0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 8), 1.6);
      d[i] = d[i] * (0.25 + 0.75 * swell) + hiss[i] * 0.5 * swell * swell;
    }
    normalize(d, 0.75);
    return makeLoopable(d);
  },


};

class AmbientEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private nodes = new Map<AmbientId, { gain: GainNode; source: AudioBufferSourceNode | null }>();
  private levels = new Map<AmbientId, number>();

  private context() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  /** Decode a recording and make its ends meet without a gap or click. */
  private async loadRecording(ctx: AudioContext, url: string): Promise<Float32Array> {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const decoded = await ctx.decodeAudioData(await res.arrayBuffer());
    // Mix to mono at the context's rate.
    const len = decoded.length;
    const mono = new Float32Array(len);
    for (let c = 0; c < decoded.numberOfChannels; c++) {
      const ch = decoded.getChannelData(c);
      for (let i = 0; i < len; i++) mono[i] += ch[i] / decoded.numberOfChannels;
    }
    // Trim encoder padding / silence at both ends.
    const threshold = 0.002;
    let a = 0;
    let b = len;
    while (a < len && Math.abs(mono[a]) < threshold) a++;
    while (b > a && Math.abs(mono[b - 1]) < threshold) b--;
    const trimmed = mono.subarray(a, b);
    const rate = decoded.sampleRate;
    const n = Math.min(Math.floor(1.5 * rate), Math.floor(trimmed.length / 4));
    const out = trimmed.slice(0, trimmed.length - n);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      // Equal-power cross-fade of the tail into the head.
      out[i] = out[i] * Math.sin((t * Math.PI) / 2) + trimmed[trimmed.length - n + i] * Math.cos((t * Math.PI) / 2);
    }
    this.rates.set(url, rate);
    return out;
  }

  private rates = new Map<string, number>();

  private async startSound(id: AmbientId, gain: GainNode) {
    const ctx = this.context();
    let data: Float32Array;
    let rate = SR;
    const url = RECORDED[id];
    try {
      if (!url) throw new Error("synthesized");
      data = await this.loadRecording(ctx, url);
      rate = this.rates.get(url) ?? ctx.sampleRate;
    } catch (err) {
      // No recording (or it failed to load): fall back to the synthesized version, if any.
      const synth = SYNTH[id];
      if (!synth) throw err;
      data = synth();
    }
    const buffer = ctx.createBuffer(1, data.length, rate);
    buffer.getChannelData(0).set(data);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain);
    // Start at a random point so the loop isn't obvious when toggled.
    source.start(0, Math.random() * buffer.duration);
    const node = this.nodes.get(id);
    if (node) node.source = source;
  }

  /** Set one sound's level (0–1). Loads it on first use, fades smoothly. */
  setLevel(id: AmbientId, level: number) {
    this.levels.set(id, level);
    if (level <= 0 && !this.nodes.has(id)) return;
    const ctx = this.context();
    let node = this.nodes.get(id);
    if (!node) {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(this.master!);
      node = { gain, source: null };
      this.nodes.set(id, node);
      this.startSound(id, gain).catch(() => this.nodes.delete(id));
    }
    // Perceptual curve: slider position squared.
    node.gain.gain.setTargetAtTime(level * level, ctx.currentTime, 0.15);
  }

  setMaster(volume: number) {
    if (!this.master || !this.ctx) return;
    this.master.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.1);
  }

  /** A soft two-note chime for timer transitions. */
  chime(volume = 0.4) {
    const ctx = this.context();
    const now = ctx.currentTime;
    [880, 1318.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = now + i * 0.18;
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(volume, start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 1.6);
      osc.connect(g).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1.7);
    });
  }
}

export const ambientEngine = new AmbientEngine();

/** Exposed for tests. */
export const __synth = SYNTH;
