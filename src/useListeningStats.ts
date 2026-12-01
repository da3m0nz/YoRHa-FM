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
  /** Seconds by part of day: night (0–6), morning (6–12), afternoon (12–18), evening (18–24). */
  p?: [number, number, number, number];
  /** Seconds per station by part of day (for "For You"). */
  sp?: Record<string, [number, number, number, number]>;
}
export type Stats = Record<string, DayStats>;

const TICK_S = 10;
/** A year and a bit, for the yearly recap. */
const KEEP_DAYS = 400;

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
        const old = prev[key];
        const day: DayStats = old
          ? { t: old.t, s: { ...old.s }, a: { ...old.a }, p: [...(old.p ?? [0, 0, 0, 0])] as DayStats["p"], sp: { ...old.sp } }
          : { t: 0, s: {}, a: {}, p: [0, 0, 0, 0], sp: {} };
        day.t += TICK_S;
        const part = Math.floor(new Date().getHours() / 6);
        day.p![part] += TICK_S;
        if (st) {
          day.s[st] = (day.s[st] ?? 0) + TICK_S;
          const sp = [...(day.sp![st] ?? [0, 0, 0, 0])] as [number, number, number, number];
          sp[part] += TICK_S;
          day.sp![st] = sp;
        }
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

/** Days in a row with some listening, ending today (or yesterday), and the longest run. */
export function streaks(stats: Stats) {
  const has = (n: number) => (stats[dayKey(new Date(Date.now() - n * 86400000))]?.t ?? 0) > 0;
  let current = 0;
  for (let n = has(0) ? 0 : 1; has(n); n++) current++;
  const keys = Object.keys(stats).filter((k) => stats[k].t > 0).sort();
  let longest = 0;
  let run = 0;
  let prev: number | null = null;
  for (const k of keys) {
    const d = new Date(`${k}T12:00:00`).getTime();
    run = prev !== null && Math.round((d - prev) / 86400000) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }
  return { current, longest };
}
