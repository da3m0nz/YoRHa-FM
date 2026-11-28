/**
 * Renders the two synthesized sounds shipped in public/sounds:
 *   - waves.wav  (ocean swell, 16 s loop)
 *   - chime.wav  (soft two-note chime for the focus timer)
 * Run: node --experimental-strip-types scripts/render-sounds.ts <out-dir>
 * then encode to MP3, e.g. ffmpeg -i waves.wav -b:a 112k public/sounds/waves.mp3
 */
import { writeFileSync } from "node:fs";

const SR = 44100;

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

function lowpass(d: Float32Array, cutoff: number) {
  const a = Math.exp((-2 * Math.PI * cutoff) / SR);
  let y = 0;
  for (let i = 0; i < d.length; i++) d[i] = y = (1 - a) * d[i] + a * y;
}

function normalize(d: Float32Array, peak: number) {
  let max = 0;
  for (const v of d) max = Math.max(max, Math.abs(v));
  if (max > 0) for (let i = 0; i < d.length; i++) d[i] *= peak / max;
}

function waves(): Float32Array {
  const len = Math.floor(16.5 * SR);
  const r = rng(3);
  const d = new Float32Array(len);
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (r() * 2 - 1)) / 1.02;
    d[i] = last;
  }
  const hiss = new Float32Array(len);
  const r2 = rng(4);
  for (let i = 0; i < len; i++) hiss[i] = r2() * 2 - 1;
  lowpass(hiss, 1200);
  normalize(d, 1);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const swell = Math.pow(0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 8), 1.6);
    d[i] = d[i] * (0.25 + 0.75 * swell) + hiss[i] * 0.5 * swell * swell;
  }
  // Cross-fade the last 0.5 s into the start: a seamless 16 s loop with two whole swells.
  const n = Math.floor(0.5 * SR);
  const out = d.slice(0, len - n);
  for (let i = 0; i < n; i++) out[i] = out[i] * (i / n) + d[len - n + i] * (1 - i / n);
  normalize(out, 0.75);
  return out;
}

function chime(): Float32Array {
  const out = new Float32Array(Math.floor(2.2 * SR));
  [880, 1318.5].forEach((f, k) => {
    const start = Math.floor(k * 0.18 * SR);
    for (let i = 0; start + i < out.length; i++) {
      const t = i / SR;
      const env = Math.min(1, t / 0.01) * Math.exp(-t / 0.45);
      out[start + i] += Math.sin(2 * Math.PI * f * t) * env * 0.35;
    }
  });
  return out;
}

function wav(d: Float32Array): Buffer {
  const buf = Buffer.alloc(44 + d.length * 2);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + d.length * 2, 4);
  buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(d.length * 2, 40);
  let o = 44;
  for (const v of d) {
    buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32767))), o);
    o += 2;
  }
  return buf;
}

const dir = process.argv[2] ?? ".";
writeFileSync(`${dir}/waves.wav`, wav(waves()));
writeFileSync(`${dir}/chime.wav`, wav(chime()));
