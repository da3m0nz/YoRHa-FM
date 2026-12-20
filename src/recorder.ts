import { useCallback, useEffect, useState } from "react";
import { isTauri } from "./platform";
import type { Station } from "./stations";

/** A recording in progress or just saved (from the app's Rust side). */
export interface RecordInfo {
  path: string;
  station: string;
  bytes: number;
  seconds: number;
}

export interface Recording {
  station: string;
  stationId: string;
  path: string;
  /** Date.now() when it started. */
  started: number;
}

/** Can this station be recorded? Radio streams only (not video, podcasts or HLS). */
export const canRecord = (s: Station | null) =>
  isTauri && !!s && !s.youtube && !s.tv && !s.podcast && !/\.m3u8?(\?|$)/i.test(s.stream);

const pad = (n: number) => String(n).padStart(2, "0");
/** Local date and time for the file name: "2026-12-20 21-05". */
const stamp = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}-${pad(d.getMinutes())}`;

/** "1:05" or "1:02:03". */
export const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  return h ? `${h}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}` : `${Math.floor(s / 60)}:${pad(s % 60)}`;
};

export const fileName = (path: string) => path.split(/[\\/]/).pop() ?? path;

/** Show a saved file in the system's file manager (or open the YoRHa FM folder). */
export async function reveal(path?: string) {
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("media_reveal", { path: path ?? null }).catch(() => {});
}

/**
 * Radio recording: saves the station's own stream, from the moment you press
 * record until you stop, to Music/YoRHa FM.
 */
export function useRecorder(onError: (message: string) => void) {
  const [rec, setRec] = useState<Recording | null>(null);
  const [saved, setSaved] = useState<RecordInfo | null>(null);

  useEffect(() => {
    if (!isTauri) return;
    let off: (() => void) | undefined;
    let gone = false;
    void (async () => {
      const { invoke } = await import("@tauri-apps/api/core");
      const { listen } = await import("@tauri-apps/api/event");
      // Still recording after a reload of the window.
      const now = await invoke<RecordInfo | null>("record_status").catch(() => null);
      if (now && !gone) setRec((r) => r ?? { station: now.station, stationId: "", path: now.path, started: Date.now() - now.seconds * 1000 });
      // The station stopped on its own: what was recorded is kept.
      const un = await listen<RecordInfo>("recording-ended", (e) => {
        setRec(null);
        setSaved(e.payload);
      });
      if (gone) un();
      else off = un;
    })();
    return () => {
      gone = true;
      off?.();
    };
  }, []);

  const start = useCallback(
    async (station: Station, url: string) => {
      const { invoke } = await import("@tauri-apps/api/core");
      try {
        const path = await invoke<string>("record_start", { url, station: station.name, stamp: stamp() });
        setSaved(null);
        setRec({ station: station.name, stationId: station.id, path, started: Date.now() });
      } catch (e) {
        onError(String(e));
      }
    },
    [onError],
  );

  const stop = useCallback(async () => {
    const { invoke } = await import("@tauri-apps/api/core");
    const info = await invoke<RecordInfo | null>("record_stop").catch(() => null);
    setRec(null);
    if (info) setSaved(info);
  }, []);

  return { rec, saved, start, stop, dismiss: () => setSaved(null) };
}
