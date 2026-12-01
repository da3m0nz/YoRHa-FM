import { useEffect, useRef } from "react";
import { cn } from "../cn";

/**
 * Ambient light around a video, like YouTube's ambient mode: the picture
 * itself, drawn small a few times a second and blurred far past its edges,
 * so the room takes on the colors on screen. Without a video element (YouTube
 * plays in its own frame) the thumbnail stands in.
 */
export function AmbientGlow({ video, art, className }: { video: HTMLVideoElement | null; art?: string; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !video) return;
    const ctx = c.getContext("2d", { alpha: false });
    if (!ctx) return;
    // Drawing a frame is allowed even from another site (the canvas is never read back).
    const draw = () => {
      if (video.readyState >= 2 && video.videoWidth) {
        ctx.globalAlpha = 0.35; // blend with the last frame: colors drift instead of jumping
        ctx.drawImage(video, 0, 0, c.width, c.height);
      }
    };
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, c.width, c.height);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = window.setInterval(draw, reduce ? 2000 : 120);
    draw();
    return () => window.clearInterval(id);
  }, [video]);

  if (video)
    return <canvas ref={canvas} width={32} height={18} aria-hidden className={cn("pointer-events-none absolute", className)} />;
  if (art) return <img src={art} alt="" aria-hidden draggable={false} className={cn("pointer-events-none absolute object-cover", className)} />;
  return null;
}
