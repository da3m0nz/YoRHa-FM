import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Station } from "./stations";
import { ytEngine } from "./youtube";
import { tvEngine } from "./tv";
import { streamFor, type Quality } from "./quality";

export type PlayerStatus = "idle" | "loading" | "playing" | "paused" | "retrying" | "error";

const MAX_RETRIES = 6;
/** Buffering longer than this means the connection is stuck: reconnect. */
const STALL_MS = 15000;

/**
 * Wraps a single <audio> element for live streams.
 * Pausing tears the connection down so resuming always jumps back to "live".
 *
 * Reconnects on its own when the stream drops, when the network comes back,
 * and after the computer wakes from sleep.
 */
export function usePlayer(volume: number, muted: boolean, quality: Quality = "standard") {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stationRef = useRef<Station | null>(null);
  const retriesRef = useRef(0);
  const retryTimer = useRef<number | undefined>(undefined);
  const wantPlay = useRef(false);
  /** The user wants sound (stays set through retries and offline periods; cleared by stop). */
  const intended = useRef(false);
  /** Set after a failure at the chosen quality: use the station's standard stream. */
  const fallback = useRef(false);
  const qualityRef = useRef(quality);
  qualityRef.current = quality;
  const playToken = useRef(0);
  const [status, setStatus] = useState<PlayerStatus>("idle");

  if (!audioRef.current && typeof Audio !== "undefined") {
    const a = new Audio();
    a.preload = "none";
    audioRef.current = a;
  }

  const start = useCallback((station: Station) => {
    const a = audioRef.current;
    if (!a) return;
    window.clearTimeout(retryTimer.current);
    stationRef.current = station;
    wantPlay.current = true;
    intended.current = true;
    setStatus((s) => (s === "retrying" ? s : "loading"));
    if (station.tv) {
      // Live TV: silence the others, then hand over to the TV engine.
      a.pause();
      a.removeAttribute("src");
      a.load();
      ytEngine.stop();
      tvEngine.play(station.tv).catch(() => {
        wantPlay.current = false;
        setStatus("error");
      });
      return;
    }
    tvEngine.stop();
    if (station.youtube) {
      // Silence the audio element, then hand over to YouTube.
      a.pause();
      a.removeAttribute("src");
      a.load();
      ytEngine.play(station.youtube).catch(() => {
        wantPlay.current = false;
        setStatus("error");
      });
      return;
    }
    ytEngine.stop();
    const token = ++playToken.current;
    const q = fallback.current ? "standard" : qualityRef.current;
    streamFor(station, q).then((url) => {
      if (token !== playToken.current || !wantPlay.current) return;
      a.src = url;
      a.play().catch(() => {
        /* handled by the error event */
      });
    });
  }, []);

  const stop = useCallback(() => {
    const a = audioRef.current;
    if (!a) return;
    window.clearTimeout(retryTimer.current);
    wantPlay.current = false;
    intended.current = false;
    playToken.current++;
    if (stationRef.current?.youtube) ytEngine.pause();
    if (stationRef.current?.tv) tvEngine.pause();
    a.pause();
    a.removeAttribute("src");
    a.load();
    setStatus(stationRef.current ? "paused" : "idle");
  }, []);

  const play = useCallback(
    (station: Station) => {
      retriesRef.current = 0;
      if (stationRef.current?.id !== station.id) fallback.current = false;
      start(station);
    },
    [start],
  );

  const toggle = useCallback(
    (station: Station | null) => {
      if (!station) return;
      if (wantPlay.current && stationRef.current?.id === station.id) stop();
      else play(station);
    },
    [play, stop],
  );

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onPlaying = () => {
      retriesRef.current = 0;
      setStatus("playing");
    };
    const onWaiting = () => wantPlay.current && setStatus((s) => (s === "playing" ? "loading" : s));
    const onError = () => {
      if (!wantPlay.current || !stationRef.current || !a.getAttribute("src")) return;
      const station = stationRef.current;
      // The higher/lower quality mount may not exist for this station: drop back to the standard one.
      if (!fallback.current && qualityRef.current !== "standard" && retriesRef.current === 0) fallback.current = true;
      // Offline: wait for the "online" event instead of burning retries.
      if (!navigator.onLine) {
        setStatus("retrying");
        return;
      }
      if (retriesRef.current >= MAX_RETRIES) {
        wantPlay.current = false;
        setStatus("error");
        return;
      }
      retriesRef.current += 1;
      setStatus("retrying");
      retryTimer.current = window.setTimeout(() => start(station), Math.min(1500 * retriesRef.current, 8000));
    };
    a.addEventListener("playing", onPlaying);
    a.addEventListener("waiting", onWaiting);
    a.addEventListener("error", onError);
    a.addEventListener("ended", onError); // a live stream "ending" means the connection dropped
    return () => {
      a.removeEventListener("playing", onPlaying);
      a.removeEventListener("waiting", onWaiting);
      a.removeEventListener("error", onError);
      a.removeEventListener("ended", onError);
    };
  }, [start]);

  // Network back, or the computer woke up: the old connection is dead, so reconnect.
  useEffect(() => {
    const reconnect = () => {
      const st = stationRef.current;
      if (!intended.current || !st) return;
      retriesRef.current = 0;
      if (st.youtube) ytEngine.play(st.youtube).catch(() => {});
      else if (st.tv) tvEngine.play(st.tv).catch(() => {});
      else start(st);
    };
    window.addEventListener("online", reconnect);
    // Timers stop while asleep; a long gap between ticks means we just woke up.
    let last = Date.now();
    const tick = window.setInterval(() => {
      const now = Date.now();
      if (now - last > 30000) reconnect();
      last = now;
    }, 5000);
    return () => {
      window.removeEventListener("online", reconnect);
      window.clearInterval(tick);
    };
  }, [start]);

  // Stuck buffering (no error, no data): reconnect.
  useEffect(() => {
    if (status !== "loading") return;
    const st = stationRef.current;
    if (!st || st.youtube || st.tv) return;
    const id = window.setTimeout(() => {
      if (wantPlay.current && stationRef.current === st) start(st);
    }, STALL_MS);
    return () => window.clearTimeout(id);
  }, [status, start]);

  // A new quality takes effect right away on the playing stream.
  useEffect(() => {
    fallback.current = false;
    const st = stationRef.current;
    if (wantPlay.current && st && !st.youtube && !st.tv) start(st);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quality]);

  // YouTube reports its own state changes (including clicks on the video itself).
  useEffect(() => {
    ytEngine.onStatus((s) => {
      if (!stationRef.current?.youtube) return;
      if (s === "playing") {
        wantPlay.current = true;
        setStatus("playing");
      } else if (s === "buffering") {
        if (wantPlay.current) setStatus("loading");
      } else if (s === "paused") {
        wantPlay.current = false;
        setStatus("paused");
      } else {
        // "ended" on a live stream means it went offline.
        wantPlay.current = false;
        setStatus("error");
      }
    });
  }, []);

  // The TV engine reports its own state too.
  useEffect(() => {
    tvEngine.onStatus((s) => {
      if (!stationRef.current?.tv) return;
      if (s === "playing") {
        retriesRef.current = 0;
        setStatus("playing");
      } else if (s === "buffering") {
        if (wantPlay.current) setStatus("loading");
      } else if (s === "paused") {
        setStatus("paused");
      } else {
        wantPlay.current = false;
        setStatus("error");
      }
    });
  }, []);

  useEffect(() => {
    ytEngine.setVolume(volume, muted);
    tvEngine.setVolume(volume, muted);
  }, [volume, muted]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);
  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = muted;
  }, [muted]);

  const isActive = status === "playing" || status === "loading" || status === "retrying";
  return useMemo(() => ({ status, play, stop, toggle, isActive }), [status, play, stop, toggle, isActive]);
}
