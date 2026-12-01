import { useEffect, useRef } from "react";
import { ytEngine } from "../youtube";
import { tvEngine } from "../tv";

/** YouTube's player shouldn't be smaller than this; smaller slots get a scaled-down player. */
const MIN_SIZE = 200;

/**
 * Holds the single YouTube iframe and keeps it over whichever element on screen
 * has `data-yt-slot` (the cover art spot). Moving an iframe in the DOM would
 * reload it, so it stays put in a fixed layer and follows the slot instead.
 */
export function YouTubeHost({ active, opacity = 1, tv = false }: { active: boolean; opacity?: number; tv?: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (hostRef.current) {
      ytEngine.attach(hostRef.current);
      tvEngine.attach(hostRef.current);
    }
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    if (!active) {
      host.style.visibility = "hidden";
      return;
    }
    let raf = 0;
    let last = "";
    const follow = () => {
      raf = requestAnimationFrame(follow);
      // Theater mode's stage wins over the cover spot underneath it.
      const stage = document.querySelector<HTMLElement>('[data-yt-slot="stage"]');
      const slot = stage ?? document.querySelector<HTMLElement>("[data-yt-slot]");
      if (!slot) {
        if (last !== "hidden") host.style.visibility = "hidden";
        last = "hidden";
        return;
      }
      const r = slot.getBoundingClientRect();
      const radius = getComputedStyle(slot).borderRadius;
      const size = Math.max(r.width, MIN_SIZE);
      const scale = r.width / size;
      const key = `${r.left},${r.top},${r.width},${r.height},${radius},${!!stage}`;
      if (key === last) return;
      last = key;
      Object.assign(host.style, {
        visibility: "visible",
        zIndex: stage ? "40" : "",
        left: `${r.left}px`,
        top: `${r.top}px`,
        width: `${size}px`,
        height: `${(r.height / r.width) * size}px`,
        transform: `scale(${scale})`,
        borderRadius: `calc(${radius} / ${scale})`,
      });
    };
    follow();
    return () => cancelAnimationFrame(raf);
  }, [active]);

  return (
    <div
      ref={hostRef}
      aria-hidden
      className={`pointer-events-none fixed z-10 origin-top-left overflow-hidden bg-black shadow-2xl transition-opacity duration-500 [&_iframe]:size-full ${tv ? "[&_iframe]:invisible" : "[&_video]:hidden"}`}
      style={{ visibility: "hidden", left: 0, top: 0, width: MIN_SIZE, height: MIN_SIZE, opacity }}
    />
  );
}
