import { useEffect, useRef } from "react";
import { soundEngine } from "../sound";
import { cn } from "../cn";

const BARS = 28;

/**
 * Bars that move with the music, over the bottom of the cover art. Reads the
 * processing graph's analyser, so it only shows for radio that goes through it.
 */
export function Visualizer({ active, className }: { active: boolean; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvas.current;
    const a = soundEngine.analyser;
    if (!c || !a || !active) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const data = new Uint8Array(a.frequencyBinCount);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = 0;
    const heights = new Float32Array(BARS);
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < (reduce ? 500 : 33)) return;
      last = now;
      const dpr = window.devicePixelRatio || 1;
      const w = c.clientWidth * dpr;
      const h = c.clientHeight * dpr;
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      a.getByteFrequencyData(data);
      ctx.clearRect(0, 0, w, h);
      const gap = w * 0.012;
      const bw = (w - gap * (BARS - 1)) / BARS;
      for (let i = 0; i < BARS; i++) {
        // Logarithmic spread: more bars for the lows and mids, where music lives.
        const from = Math.floor(Math.pow(i / BARS, 2) * data.length * 0.7);
        const to = Math.max(from + 1, Math.floor(Math.pow((i + 1) / BARS, 2) * data.length * 0.7));
        let peak = 0;
        for (let j = from; j < to; j++) peak = Math.max(peak, data[j]);
        const target = (peak / 255) ** 1.4;
        heights[i] += (target - heights[i]) * (target > heights[i] ? 0.6 : 0.18);
        const bh = Math.max(dpr * 2, heights[i] * h);
        ctx.fillStyle = `rgba(255,255,255,${0.55 + heights[i] * 0.4})`;
        ctx.beginPath();
        ctx.roundRect(i * (bw + gap), h - bh, bw, bh, Math.min(bw / 2, 3 * dpr));
        ctx.fill();
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [active]);

  if (!active) return null;
  return <canvas ref={canvas} aria-hidden className={cn("pointer-events-none absolute", className)} />;
}
