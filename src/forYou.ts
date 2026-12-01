import type { Mood, Station } from "./stations";
import { lastDays, type Stats } from "./useListeningStats";

/** 0 night (0–6), 1 morning (6–12), 2 afternoon (12–18), 3 evening (18–24): the parts the stats are kept in. */
export const partNow = (d = new Date()) => Math.floor(d.getHours() / 6);

/** What suits each part of the day when there's no history yet. */
const DEFAULT_MOODS: Record<number, Mood[]> = {
  0: ["ambient", "noise", "classical"],
  1: ["focus", "coding", "classical"],
  2: ["lofi", "coding", "jazz"],
  3: ["jazz", "synthwave", "ambient"],
};

export interface ForYou {
  part: number;
  /** What you usually play at this time of day. */
  usual: Station[];
  /** Something new in the same moods (or, without history, in moods that suit the hour). */
  discover: Station[];
}

/** Small stable shuffle (same picks all day, new ones tomorrow). */
function seeded<T>(list: T[], seed: number) {
  const out = [...list];
  let x = seed;
  for (let i = out.length - 1; i > 0; i--) {
    x = (x * 1103515245 + 12345) & 0x7fffffff;
    const j = x % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Picks for this time of day, from your own listening (last 30 days, kept on
 * this computer): your usual stations at this hour, and a few you haven't
 * played that share their moods.
 */
export function forYou(stats: Stats, stations: Station[], now = new Date()): ForYou {
  const part = partNow(now);
  const days = lastDays(stats, 30);
  const atThisHour = new Map<string, number>();
  const ever = new Set<string>();
  for (const { day } of days) {
    for (const name of Object.keys(day.s)) ever.add(name);
    for (const [name, parts] of Object.entries(day.sp ?? {})) atThisHour.set(name, (atThisHour.get(name) ?? 0) + parts[part]);
  }
  const byName = new Map(stations.map((s) => [s.name, s]));
  const usual = [...atThisHour]
    .filter(([, secs]) => secs >= 300)
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => byName.get(name))
    .filter((s): s is Station => !!s)
    .slice(0, 4);

  const moodWeight = new Map<Mood, number>();
  for (const s of usual) for (const m of s.moods) moodWeight.set(m, (moodWeight.get(m) ?? 0) + 1);
  if (moodWeight.size === 0) DEFAULT_MOODS[part].forEach((m, i) => moodWeight.set(m, 3 - i));
  const seed = Number(`${now.getFullYear()}${now.getMonth()}${now.getDate()}${part}`);
  const fresh = stations.filter((s) => !ever.has(s.name) && !s.tv && s.moods.some((m) => moodWeight.has(m)));
  const discover = seeded(fresh, seed)
    .sort((a, b) => b.moods.reduce((n, m) => n + (moodWeight.get(m) ?? 0), 0) - a.moods.reduce((n, m) => n + (moodWeight.get(m) ?? 0), 0))
    .slice(0, 6 - Math.min(usual.length, 2));
  return { part, usual, discover };
}
