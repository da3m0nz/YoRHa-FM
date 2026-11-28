import { useEffect, useRef } from "react";

interface Props {
  active: boolean;
  colors: [string, string];
  bars?: number;
}

/**
 * A decorative, audio-reactive-looking visualizer. Most radio servers don't send
 * CORS headers, so the real audio samples can't be read from the webview; this
 * animates smoothed noise instead and settles flat when paused.
 */
export function Visualizer({ active, colors, bars = 48 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const levels = new Float32Array(bars);
    const targets = new Float32Array(bars);
    let frame = 0;
    let raf = 0;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const draw = () => {
      frame++;
      const { width: w, height: h } = canvas;
      ctx.clearRect(0, 0, w, h);
      const on = activeRef.current && !reduceMotion;
      const t = frame / 60;
      const beat = 0.55 + 0.45 * Math.max(0, Math.sin(t * Math.PI * 2 * 1.6)) ** 4;
      for (let i = 0; i < bars; i++) {
        if (frame % 4 === 0) {
          const x = i / bars;
          const envelope = 0.35 + 0.65 * Math.sin(Math.PI * x) ** 0.7;
          targets[i] = on ? envelope * (0.25 + 0.75 * Math.random()) * beat : 0.04;
        }
        levels[i] += (targets[i] - levels[i]) * (on ? 0.22 : 0.08);
      }
      const gap = w / bars;
      const bw = Math.max(2, gap * 0.48);
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, colors[0]);
      grad.addColorStop(1, colors[1]);
      ctx.fillStyle = grad;
      ctx.shadowColor = colors[0];
      ctx.shadowBlur = 12 * (window.devicePixelRatio || 1);
      for (let i = 0; i < bars; i++) {
        const bh = Math.max(bw, levels[i] * h * 0.9);
        const x = i * gap + (gap - bw) / 2;
        const y = (h - bh) / 2;
        ctx.beginPath();
        ctx.roundRect(x, y, bw, bh, bw / 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [bars, colors]);

  return <canvas ref={canvasRef} className="visualizer" aria-hidden />;
}
