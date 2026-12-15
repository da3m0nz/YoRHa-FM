import { isTauri } from "./platform";
import type { Station } from "./stations";

/**
 * Podcasts: search (Apple's public podcast directory, no account needed),
 * the show's RSS feed for episodes, and where you left off in each episode
 * (kept on this computer).
 */

export interface Podcast {
  feedUrl: string;
  title: string;
  author: string;
  art?: string;
  genre?: string;
}

export interface Episode {
  guid: string;
  title: string;
  url: string;
  /** Unix ms. */
  date?: number;
  /** Seconds. */
  duration?: number;
  art?: string;
  description?: string;
}

async function get(url: string) {
  const doFetch = isTauri ? ((await import("@tauri-apps/plugin-http")).fetch as unknown as typeof fetch) : window.fetch.bind(window);
  const res = await doFetch(url, { method: "GET" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res;
}

/** Search podcasts by name or topic. */
export async function searchPodcasts(term: string): Promise<Podcast[]> {
  const q = new URLSearchParams({ media: "podcast", entity: "podcast", term, limit: "30" });
  const res = await get(`https://itunes.apple.com/search?${q}`);
  const data = (await res.json()) as { results?: Record<string, string>[] };
  return (data.results ?? [])
    .filter((r) => r.feedUrl)
    .map((r) => ({ feedUrl: r.feedUrl, title: r.collectionName ?? r.trackName ?? "", author: r.artistName ?? "", art: r.artworkUrl600 ?? r.artworkUrl100, genre: r.primaryGenreName }));
}

/** "1:02:03", "62:03" or "3723" → seconds. */
function duration(s: string | null | undefined) {
  if (!s) return undefined;
  const parts = s.trim().split(":").map(Number);
  if (parts.some((n) => !Number.isFinite(n))) return undefined;
  return parts.reduce((a, n) => a * 60 + n, 0) || undefined;
}

const text = (el: Element | null | undefined) => el?.textContent?.trim() ?? "";
/** Feed description HTML → plain text. */
const plain = (html: string) => new DOMParser().parseFromString(html, "text/html").body.textContent?.replace(/\s+/g, " ").trim() ?? "";

/** A show's details and episodes, newest first, from its RSS feed. */
export async function loadFeed(feedUrl: string): Promise<{ podcast: Podcast; episodes: Episode[] }> {
  // In the app, the feed is downloaded and read in Rust (podcast.rs): long-running shows have feeds of many MB.
  if (isTauri) {
    const { invoke } = await import("@tauri-apps/api/core");
    return invoke<{ podcast: Podcast; episodes: Episode[] }>("podcast_feed", { url: feedUrl });
  }
  const res = await get(feedUrl);
  const doc = new DOMParser().parseFromString(await res.text(), "text/xml");
  const channel = doc.querySelector("channel");
  if (!channel) throw new Error("not a podcast feed");
  const itunes = (el: Element, name: string) => [...el.children].find((c) => c.localName === name && c.prefix === "itunes") ?? null;
  const showArt = itunes(channel, "image")?.getAttribute("href") ?? text(channel.querySelector(":scope > image > url")) ?? undefined;
  const podcast: Podcast = {
    feedUrl,
    title: text(channel.querySelector(":scope > title")),
    author: text(itunes(channel, "author")) || text(channel.querySelector(":scope > managingEditor")),
    art: showArt || undefined,
  };
  const episodes: Episode[] = [];
  for (const item of [...channel.querySelectorAll(":scope > item")].slice(0, 300)) {
    const enc = item.querySelector("enclosure");
    const url = enc?.getAttribute("url");
    if (!url) continue;
    const date = Date.parse(text(item.querySelector("pubDate")));
    episodes.push({
      guid: text(item.querySelector("guid")) || url,
      title: text(item.querySelector("title")),
      url,
      date: Number.isFinite(date) ? date : undefined,
      duration: duration(text(itunes(item, "duration"))),
      art: itunes(item, "image")?.getAttribute("href") ?? undefined,
      description: plain(text(item.querySelector("description")) || text(itunes(item, "summary"))).slice(0, 400),
    });
  }
  episodes.sort((a, b) => (b.date ?? 0) - (a.date ?? 0));
  return { podcast, episodes };
}

// Where you are in each episode.
type Progress = Record<string, { pos: number; dur?: number; done?: boolean; t: number }>;
const KEY = "yorha.podProgress";
let progress: Progress = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Progress;
  } catch {
    return {};
  }
})();
const save = () => {
  // Keep the 500 most recent.
  const entries = Object.entries(progress).sort((a, b) => b[1].t - a[1].t).slice(0, 500);
  progress = Object.fromEntries(entries);
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    /* storage full */
  }
};
export const episodeProgress = (guid: string) => progress[guid];
export function setEpisodeProgress(guid: string, pos: number, dur?: number) {
  const done = !!dur && pos >= dur - 30;
  progress = { ...progress, [guid]: { pos: done ? 0 : pos, dur, done: done || progress[guid]?.done, t: Date.now() } };
  save();
}
export function markEpisodeDone(guid: string, done: boolean) {
  progress = { ...progress, [guid]: { ...(progress[guid] ?? { pos: 0 }), pos: 0, done, t: Date.now() } };
  save();
}

const COLORS = ["#7b5cc4", "#c4623f", "#2f8f7a", "#3f74c9", "#b8456a", "#886000"];
/** An episode as a station, so the player, mini player and history handle it like any other. */
export function episodeStation(p: Podcast, e: Episode): Station {
  const words = p.title.split(/\s+/).filter((w) => /^\p{L}/u.test(w));
  return {
    id: `pod-${e.guid}`,
    name: p.title,
    network: p.author,
    tagline: e.title,
    moods: [],
    stream: e.url,
    meta: { type: "podcast" },
    homepage: p.feedUrl,
    color: COLORS[p.title.length % COLORS.length],
    glyph: (words.slice(0, 2).map((w) => w[0]).join("") || "P").toUpperCase(),
    podcast: { guid: e.guid, episode: e.title, art: e.art ?? p.art, duration: e.duration, feedUrl: p.feedUrl },
  };
}

// Suggestions for an empty start: popular shows in English and Persian, by
// their Apple Podcasts ids. Looked up together and kept for a week.
export const SUGGESTED = {
  en: [1200361736, 1545953110, 1434243584, 1253186678, 1296350485, 1028908750, 160904630, 278981407],
  fa: [1070642732, 1496988806, 1378125252, 1412116121, 1522543116, 1459918086, 1553666191, 1617116249],
};
const SUGGEST_KEY = "yorha.podSuggested";
const WEEK = 7 * 24 * 3600 * 1000;

export async function suggestedPodcasts(): Promise<{ en: Podcast[]; fa: Podcast[] }> {
  try {
    const c = JSON.parse(localStorage.getItem(SUGGEST_KEY) ?? "null") as { t: number; en: Podcast[]; fa: Podcast[] } | null;
    if (c && Date.now() - c.t < WEEK && c.en.length && c.fa.length) return c;
  } catch {
    /* look them up again */
  }
  const ids = [...SUGGESTED.en, ...SUGGESTED.fa];
  const res = await get(`https://itunes.apple.com/lookup?id=${ids.join(",")}&entity=podcast`);
  const data = (await res.json()) as { results?: Record<string, string | number>[] };
  const byId = new Map<number, Podcast>();
  for (const r of data.results ?? []) {
    if (!r.feedUrl) continue;
    byId.set(Number(r.collectionId), {
      feedUrl: String(r.feedUrl),
      title: String(r.collectionName ?? ""),
      author: String(r.artistName ?? ""),
      art: String(r.artworkUrl600 ?? r.artworkUrl100 ?? "") || undefined,
      genre: r.primaryGenreName ? String(r.primaryGenreName) : undefined,
    });
  }
  const pick = (list: number[]) => list.map((id) => byId.get(id)).filter((p): p is Podcast => !!p);
  const out = { en: pick(SUGGESTED.en), fa: pick(SUGGESTED.fa) };
  try {
    localStorage.setItem(SUGGEST_KEY, JSON.stringify({ t: Date.now(), ...out }));
  } catch {
    /* storage full */
  }
  return out;
}

// Episodes you've started, newest first, for "Continue Listening".
export interface RecentEpisode {
  podcast: Podcast;
  episode: Episode;
}
const RECENT_KEY = "yorha.podRecent";
export function recentEpisodes(): RecentEpisode[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as RecentEpisode[];
  } catch {
    return [];
  }
}
export function rememberEpisode(podcast: Podcast, episode: Episode) {
  const { description: _d, ...ep } = episode;
  const list = [{ podcast, episode: ep }, ...recentEpisodes().filter((r) => r.episode.guid !== episode.guid)].slice(0, 20);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    /* storage full */
  }
}
