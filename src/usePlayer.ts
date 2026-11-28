import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Station } from "./stations";
import { ytEngine } from "./youtube";

export type PlayerStatus = "idle" | "loading" | "playing" | "paused" | "retrying" | "error";

const MAX_RETRIES = 4;

/**
 * Wraps a single <audio> element for live streams.
 * Pausing tears the connection down so resuming always jumps back to "live".
 */
export function usePlayer(volume: number, muted: boolean) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stationRef = useRef<Station | null>(null);
  const retriesRef = useRef(0);
  const retryTimer = useRef<number | undefined>(undefined);
  const wantPlay = useRef(false);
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
    setStatus((s) => (s === "retrying" ? s : "loading"));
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
    a.src = station.stream;
    a.play().catch(() => {
      /* handled by the error event */
    });
  }, []);

  const stop = useCallback(() => {
    const a = audioRef.current;
    if (!a) return;
    window.clearTimeout(retryTimer.current);
    wantPlay.current = false;
    if (stationRef.current?.youtube) ytEngine.pause();
    a.pause();
    a.removeAttribute("src");
    a.load();
    setStatus(stationRef.current ? "paused" : "idle");
  }, []);

  const play = useCallback(
    (station: Station) => {
      retriesRef.current = 0;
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
      if (retriesRef.current >= MAX_RETRIES) {
        wantPlay.current = false;
        setStatus("error");
        return;
      }
      retriesRef.current += 1;
      setStatus("retrying");
      const station = stationRef.current;
      retryTimer.current = window.setTimeout(() => start(station), 1500 * retriesRef.current);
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

  useEffect(() => {
    ytEngine.setVolume(volume, muted);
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
