import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Station } from "./stations";
import { ytEngine } from "./youtube";
import { tvEngine } from "./tv";
import { streamFor, type Quality } from "./quality";
import { episodeProgress, markEpisodeDone, setEpisodeProgress } from "./podcasts";
import { episodeSrc } from "./downloads";
import { DEFAULT_SOUND, needsProcessing, proxied, soundEngine, streamProxy, type SoundSettings } from "./sound";

export type PlayerStatus = "idle" | "loading" | "playing" | "paused" | "retrying" | "error";

const MAX_RETRIES = 6;
/** Buffering longer than this with no data coming in means the connection is stuck: reconnect. */
const STALL_MS = 12000;
/** Through the local proxy, a stream that hasn't started by now plays straight from the station instead. */
const PROXY_START_MS = 5000;

/** Fade an element's volume (0–1 multiplier on the user's volume) over `ms`. */
function fade(el: HTMLMediaElement, from: number, to: number, ms: number, base: () => number, done?: () => void) {
  const t0 = performance.now();
  const step = () => {
    const k = Math.min(1, (performance.now() - t0) / ms);
    const level = from + (to - from) * k * k * (3 - 2 * k);
    (el as HTMLMediaElement & { _fade?: number })._fade = level;
    el.volume = Math.max(0, Math.min(1, base() * level));
    // Timers, not animation frames: those stop while the window is hidden or minimized,
    // which would leave the sound silent.
    if (k < 1) window.setTimeout(step, 30);
    else done?.();
  };
  step();
}

/**
 * Wraps the <audio> elements for live streams: a plain one, and one whose
 * sound goes through the processing graph (equalizer, even volume, visualizer)
 * by way of the local stream proxy.
 * Pausing tears the connection down so resuming always jumps back to "live".
 *
 * Reconnects on its own when the stream drops, when the network comes back,
 * and after the computer wakes from sleep.
 */
export function usePlayer(volume: number, muted: boolean, quality: Quality = "standard", sound: SoundSettings = DEFAULT_SOUND) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rawRef = useRef<HTMLAudioElement | null>(null);
  const fxRef = useRef<HTMLAudioElement | null>(null);
  const soundRef = useRef(sound);
  soundRef.current = sound;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  /** Stations whose stream failed through the proxy: play them directly from then on. */
  const proxyFailed = useRef(new Set<string>());
  /** After the proxy fails for a few stations, play everything directly for the rest of the session. */
  const proxyOff = useRef(false);
  /** When the element in use last received data (for the stall check). */
  const lastData = useRef(0);
  const stationRef = useRef<Station | null>(null);
  const retriesRef = useRef(0);
  const retryTimer = useRef<number | undefined>(undefined);
  /** A retry is already scheduled (the stall check leaves it alone). */
  const retryPending = useRef(false);
  const wantPlay = useRef(false);
  /** The user wants sound (stays set through retries and offline periods; cleared by stop). */
  const intended = useRef(false);
  /** Set after a failure at the chosen quality: use the station's standard stream. */
  const fallback = useRef(false);
  const qualityRef = useRef(quality);
  qualityRef.current = quality;
  const playToken = useRef(0);
  const [status, setStatus] = useState<PlayerStatus>("idle");
  /** Bumped on every connection attempt to a radio stream (re-arms the stall check). */
  const [attempt, setAttempt] = useState(0);

  if (!rawRef.current && typeof Audio !== "undefined") {
    const a = new Audio();
    a.preload = "none";
    rawRef.current = a;
    const fx = new Audio();
    fx.preload = "none";
    // AirPlay (macOS) can pick up either element.
    a.setAttribute("x-webkit-airplay", "allow");
    fx.setAttribute("x-webkit-airplay", "allow");
    fx.crossOrigin = "anonymous";
    fxRef.current = fx;
    audioRef.current = a;
  }
  const silence = (el: HTMLAudioElement | null) => {
    if (!el) return;
    el.pause();
    el.removeAttribute("src");
    el.load();
  };

  const start = useCallback((station: Station) => {
    const a = audioRef.current;
    if (!a) return;
    const wasPlaying = !a.paused && !!a.getAttribute("src");
    window.clearTimeout(retryTimer.current);
    retryPending.current = false;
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
    if (station.podcast) {
      // A podcast episode: the plain element, picked up where you left off (or resumed in place).
      ytEngine.stop();
      const raw = rawRef.current!;
      if (a !== raw) silence(a);
      audioRef.current = raw;
      (raw as HTMLAudioElement & { _fade?: number })._fade = 1;
      raw.volume = volumeRef.current;
      // A downloaded episode plays from the file.
      const src = episodeSrc(station.podcast.guid, station.stream);
      if (raw.getAttribute("src") === src) {
        void raw.play().catch(() => {});
        return;
      }
      const saved = episodeProgress(station.podcast.guid);
      raw.src = src;
      raw.preload = "auto";
      if (saved?.pos && !saved.done) raw.addEventListener("loadedmetadata", () => (raw.currentTime = saved.pos), { once: true });
      void raw.play().catch(() => {});
      return;
    }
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
    setAttempt((n) => n + 1);
    const token = ++playToken.current;
    const q = fallback.current ? "standard" : qualityRef.current;
    const s = soundRef.current;
    void (async () => {
      const url = await streamFor(station, q);
      // Processed sound goes through the local proxy (and the fx element); otherwise straight from the station.
      const port = needsProcessing(s) && !proxyOff.current && !proxyFailed.current.has(station.id) ? await streamProxy() : null;
      if (token !== playToken.current || !wantPlay.current) return;
      const next = port ? fxRef.current! : rawRef.current!;
      const go = () => {
        if (token !== playToken.current || !wantPlay.current) return;
        if (next !== a) silence(a);
        audioRef.current = next;
        if (port) {
          soundEngine.attach(next);
          soundEngine.resetLevel();
        }
        // Smooth fades: start silent and come up once it plays (see "playing").
        (next as HTMLAudioElement & { _fade?: number })._fade = s.crossfade ? 0 : 1;
        next.volume = s.crossfade ? 0 : volumeRef.current;
        lastData.current = Date.now();
        next.src = port ? proxied(port, url) : url;
        next.play().catch(() => {
          /* handled by the error event */
        });
      };
      // Fade the station that's playing out first.
      if (s.crossfade && wasPlaying) fade(a, (a as HTMLAudioElement & { _fade?: number })._fade ?? 1, 0, 450, () => volumeRef.current, go);
      else go();
    })();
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
    if (stationRef.current?.podcast && rawRef.current) {
      // Podcasts pause in place (and remember where).
      const raw = rawRef.current;
      raw.pause();
      if (raw.currentTime > 0) setEpisodeProgress(stationRef.current.podcast.guid, raw.currentTime, raw.duration || undefined);
      silence(fxRef.current);
      setStatus("paused");
      return;
    }
    silence(rawRef.current);
    silence(fxRef.current);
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
    const els = [rawRef.current, fxRef.current].filter(Boolean) as HTMLAudioElement[];
    if (!els.length) return;
    // Both elements report here; only the one in use counts.
    const mine = (e: Event) => e.currentTarget === audioRef.current;
    const onPlaying = (e: Event) => {
      if (!mine(e)) return;
      retriesRef.current = 0;
      setStatus("playing");
      const a = e.currentTarget as HTMLAudioElement & { _fade?: number };
      if ((a._fade ?? 1) < 1) fade(a, a._fade ?? 0, 1, 1400, () => volumeRef.current);
    };
    const onData = (e: Event) => {
      if (mine(e)) lastData.current = Date.now();
    };
    const onWaiting = (e: Event) => mine(e) && wantPlay.current && setStatus((s) => (s === "playing" ? "loading" : s));
    const onError = (e: Event) => {
      const a = e.currentTarget as HTMLAudioElement;
      if (!mine(e) || !wantPlay.current || !stationRef.current || !a.getAttribute("src")) return;
      const station = stationRef.current;
      // A podcast episode that reached its end is finished, not dropped.
      if (station.podcast && e.type === "ended") {
        markEpisodeDone(station.podcast.guid, true);
        wantPlay.current = false;
        intended.current = false;
        setStatus("paused");
        return;
      }
      if (station.podcast && a.currentTime > 0) setEpisodeProgress(station.podcast.guid, a.currentTime, a.duration || undefined);
      // The proxy couldn't play this one: go straight to the station from now on (without processing).
      if (a === fxRef.current) proxyFailed.current.add(station.id);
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
      retryPending.current = true;
      retryTimer.current = window.setTimeout(() => start(station), Math.min(1500 * retriesRef.current, 8000));
    };
    for (const a of els) {
      a.addEventListener("playing", onPlaying);
      a.addEventListener("waiting", onWaiting);
      a.addEventListener("progress", onData);
      a.addEventListener("error", onError);
      a.addEventListener("ended", onError); // a live stream "ending" means the connection dropped
    }
    return () => {
      for (const a of els) {
        a.removeEventListener("playing", onPlaying);
        a.removeEventListener("waiting", onWaiting);
        a.removeEventListener("progress", onData);
        a.removeEventListener("error", onError);
        a.removeEventListener("ended", onError);
      }
    };
  }, [start]);

  // Sound settings: the graph follows them, and turning processing on or off reconnects the stream.
  useEffect(() => {
    soundEngine.set(sound);
  }, [sound]);
  const processing = needsProcessing(sound);
  useEffect(() => {
    const st = stationRef.current;
    if (wantPlay.current && st && !st.youtube && !st.tv) start(st);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [processing]);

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

  // Stuck (no error, no sound): through the proxy, give it a few seconds and then play the station
  // directly; otherwise reconnect once no data has come in for a while. Each counts as a retry.
  useEffect(() => {
    if (status !== "loading" && status !== "retrying") return;
    const st = stationRef.current;
    if (!st || st.youtube || st.tv || st.podcast) return;
    const t0 = Date.now();
    const id = window.setInterval(() => {
      if (!wantPlay.current || stationRef.current !== st || retryPending.current) return;
      const viaProxy = audioRef.current === fxRef.current;
      const now = Date.now();
      const stuck = viaProxy ? now - t0 >= PROXY_START_MS : now - Math.max(t0, lastData.current) >= STALL_MS;
      if (!stuck) return;
      window.clearInterval(id);
      if (viaProxy) {
        proxyFailed.current.add(st.id);
        if (proxyFailed.current.size >= 2) proxyOff.current = true;
      }
      if (retriesRef.current >= MAX_RETRIES) {
        wantPlay.current = false;
        silence(audioRef.current);
        setStatus("error");
        return;
      }
      retriesRef.current += 1;
      start(st);
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, attempt, start]);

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
    for (const a of [rawRef.current, fxRef.current] as (HTMLAudioElement & { _fade?: number })[]) if (a) a.volume = Math.max(0, Math.min(1, volume * (a._fade ?? 1)));
  }, [volume]);
  useEffect(() => {
    for (const a of [rawRef.current, fxRef.current]) if (a) a.muted = muted;
  }, [muted]);

  // Podcasts: remember the position every few seconds while playing.
  useEffect(() => {
    if (status !== "playing") return;
    const id = window.setInterval(() => {
      const st = stationRef.current;
      const a = audioRef.current;
      if (st?.podcast && a && !a.paused && a.currentTime > 0) setEpisodeProgress(st.podcast.guid, a.currentTime, a.duration || undefined);
    }, 5000);
    return () => window.clearInterval(id);
  }, [status]);

  /** The element playing now (podcasts seek and change speed through it). */
  const media = useCallback(() => audioRef.current, []);
  const isActive = status === "playing" || status === "loading" || status === "retrying";
  return useMemo(() => ({ status, play, stop, toggle, isActive, media }), [status, play, stop, toggle, isActive, media]);
}
