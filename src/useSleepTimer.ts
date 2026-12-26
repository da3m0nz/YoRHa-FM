import { useEffect, useRef, useState } from "react";

/** How long the music fades out before the timer stops it. */
const FADE_MS = 12000;

/**
 * Stops playback after a set time, fading the volume out over the last few seconds.
 * Returns the remaining seconds (null when off) and a volume multiplier for the fade.
 */
export function useSleepTimer(onExpire: () => void) {
  const [until, setUntil] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const expire = useRef(onExpire);
  expire.current = onExpire;

  useEffect(() => {
    if (until === null) return;
    let shown = -1;
    const id = window.setInterval(() => {
      const t = Date.now();
      if (t >= until) {
        setUntil(null);
        expire.current();
        return;
      }
      // Re-render only when the shown second changes, or smoothly during the final fade-out:
      // the whole app sits under this hook.
      const left = until - t;
      const sec = Math.ceil(left / 1000);
      if (sec !== shown || left <= FADE_MS) {
        shown = sec;
        setNow(t);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [until]);

  const left = until === null ? null : Math.max(0, until - now);
  const fade = left === null || left > FADE_MS ? 1 : left / FADE_MS;
  return {
    /** Seconds left, or null when the timer is off. */
    left: left === null ? null : Math.ceil(left / 1000),
    fade,
    start: (minutes: number) => {
      setNow(Date.now());
      setUntil(Date.now() + minutes * 60000);
    },
    cancel: () => setUntil(null),
  };
}
