import { useEffect } from "react";

const SELECTOR = ".glass, .sheen";

/**
 * Writes the pointer position (--mx / --my, in px) onto every glass or sheen
 * surface under the cursor, so their CSS light can follow the mouse.
 * One document-level listener, throttled to one update per frame.
 */
export function useSpotlight(enabled = true) {
  useEffect(() => {
    if (!enabled || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let last: PointerEvent | null = null;

    const update = () => {
      frame = 0;
      const e = last;
      if (!e) return;
      let el = (e.target as Element | null)?.closest<HTMLElement>(SELECTOR) ?? null;
      while (el) {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", `${e.clientX - r.left}px`);
        el.style.setProperty("--my", `${e.clientY - r.top}px`);
        el = el.parentElement?.closest<HTMLElement>(SELECTOR) ?? null;
      }
    };

    const onMove = (e: PointerEvent) => {
      last = e;
      if (!frame) frame = requestAnimationFrame(update);
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      document.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, [enabled]);
}
