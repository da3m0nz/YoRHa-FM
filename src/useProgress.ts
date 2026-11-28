import { useEffect, useState } from "react";
import type { NowPlaying } from "./metadata";

export const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Live progress through the current track, when the station reports its length. */
export function useProgress(np: NowPlaying | null) {
  const [now, setNow] = useState(Date.now());
  const has = np?.elapsed !== undefined && !!np?.duration;
  useEffect(() => {
    if (!has) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [has]);
  if (!np || !has) return null;
  const elapsed = Math.min(np.duration!, np.elapsed! + (now - np.fetchedAt) / 1000);
  return { elapsed, duration: np.duration!, pct: (elapsed / np.duration!) * 100 };
}

