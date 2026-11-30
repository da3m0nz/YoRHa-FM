import { useEffect, useRef } from "react";
import { useLocalState } from "./useLocalState";

/** Seconds listened per day, with the stations and artists heard that day. */
export interface DayStats {
  /** Total seconds. */
  t: number;
  /** Seconds per station name. */
  s: Record<string, number>;
  /** Seconds per artist. */
  a: Record<string, number>;
}
export type Stats = Record<string, DayStats>;

const TICK_S = 10;
const KEEP_DAYS = 120;

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * Counts listening time while something is actually playing, per day,
 * station and artist. Everything stays on this computer.
 */
export function useListeningStats(playing: boolean, station: string | null, artist: string | null) {
  const [stats, setStats] = useLocalState<Stats>("yorha.stats", {});
  const now = useRef({ station, artist });
  now.current = { station, artist };

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      const { station: st, artist: ar } = now.current;
      const key = dayKey();
      setStats((prev) => {
        const day: DayStats = prev[key] ? { t: prev[key].t, s: { ...prev[key].s }, a: { ...prev[key].a } } : { t: 0, s: {}, a: {} };
        day.t += TICK_S;
        if (st) day.s[st] = (day.s[st] ?? 0) + TICK_S;
        if (ar) day.a[ar] = (day.a[ar] ?? 0) + TICK_S;
        const next: Stats = { ...prev, [key]: day };
        // Keep the file small: drop days older than a few months.
        const cutoff = dayKey(new Date(Date.now() - KEEP_DAYS * 86400000));
        for (const k of Object.keys(next)) if (k < cutoff) delete next[k];
        return next;
      });
    }, TICK_S * 1000);
    return () => window.clearInterval(id);
  }, [playing, setStats]);

  return { stats, reset: () => setStats({}) };
}

/** The last `n` days (oldest first), with zeros for days without listening. */
export function lastDays(stats: Stats, n: number) {
  const out: { key: string; date: Date; day: DayStats }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const date = new Date(Date.now() - i * 86400000);
    const key = dayKey(date);
    out.push({ key, date, day: stats[key] ?? { t: 0, s: {}, a: {} } });
  }
  return out;
}

/** Top entries across days by listening time. */
export function topOf(days: DayStats[], field: "s" | "a", n = 5) {
  const sum = new Map<string, number>();
  for (const d of days) for (const [k, v] of Object.entries(d[field])) sum.set(k, (sum.get(k) ?? 0) + v);
  return [...sum].sort((a, b) => b[1] - a[1]).slice(0, n);
}
