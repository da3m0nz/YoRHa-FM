import { useCallback, useEffect, useRef, useState } from "react";
import { fetchNowPlayingWithFallback, type NowPlaying } from "./metadata";
import type { Station } from "./stations";

const POLL_MS = 15_000;

/**
 * Track info for a station. While `live` is false (paused) the last info stays
 * on screen but nothing is polled, so tracks don't keep changing behind a
 * stopped player.
 */
export function useNowPlaying(station: Station | null, live = true) {
  const [np, setNp] = useState<NowPlaying | null>(null);
  const reqId = useRef(0);

  const refresh = useCallback(async () => {
    if (!station) return;
    const id = ++reqId.current;
    try {
      const data = await fetchNowPlayingWithFallback(station);
      if (id === reqId.current) setNp(data);
    } catch {
      // Keep the last known info; the next poll will try again.
    }
  }, [station]);

  useEffect(() => {
    setNp(null);
    reqId.current++;
  }, [station]);

  useEffect(() => {
    if (!station || !live) return;
    refresh();
    // A YouTube stream's title rarely changes; poll it far less often.
    const timer = window.setInterval(refresh, station.youtube || station.tv || station.podcast ? POLL_MS * 20 : POLL_MS);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [station, live, refresh]);

  return np;
}
