import { lastDays, streaks, topOf, type Stats } from "./useListeningStats";

export interface Recap {
  period: "week" | "year";
  /** Seconds listened in the period. */
  total: number;
  days: number;
  topStations: [string, number][];
  topArtists: [string, number][];
  longestStreak: number;
  /** 0 Sunday … 6 Saturday: the weekday with the most listening. */
  busiestDay: number | null;
}

/** A summary of the last 7 days, or of this calendar year so far. */
export function makeRecap(stats: Stats, period: "week" | "year", now = new Date()): Recap {
  const span = period === "week" ? 7 : Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 1).getTime()) / 86400000) + 1;
  const days = lastDays(stats, span);
  const list = days.map((d) => d.day);
  const byWeekday = [0, 0, 0, 0, 0, 0, 0];
  for (const d of days) byWeekday[d.date.getDay()] += d.day.t;
  const max = Math.max(...byWeekday);
  return {
    period,
    total: list.reduce((a, d) => a + d.t, 0),
    days: list.filter((d) => d.t > 0).length,
    topStations: topOf(list, "s", 3),
    topArtists: topOf(list, "a", 3),
    longestStreak: streaks(stats).longest,
    busiestDay: max > 0 ? byWeekday.indexOf(max) : null,
  };
}
