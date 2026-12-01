import type { Station } from "./stations";
import { fetchJson, icyTitle } from "./platform";

export interface Track {
  title: string;
  artist: string;
  album?: string;
  art?: string;
  /** Unix ms when the track started, if known. */
  playedAt?: number;
}

export interface NowPlaying {
  track: Track | null;
  /** Seconds into the current track when fetched. */
  elapsed?: number;
  duration?: number;
  fetchedAt: number;
  listeners?: number;
  history: Track[];
  next?: Track | null;
}

// The APIs below are public but undocumented in places; parse defensively.
type Json = any;

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
const num = (v: unknown): number | undefined => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : undefined;
};
const art = (v: unknown): string | undefined => {
  const s = str(v);
  return s.startsWith("http") ? s : undefined;
};

export function splitTitle(raw: string): Track {
  const parts = raw.split(" - ");
  if (parts.length >= 2) {
    return { artist: parts[0].trim(), title: parts.slice(1).join(" - ").trim() };
  }
  return { artist: "", title: raw.trim() };
}

function azuraSong(s: Json, playedAt?: unknown): Track | null {
  if (!s) return null;
  const title = str(s.title);
  const artist = str(s.artist);
  if (!title && !artist) {
    return s.text ? splitTitle(str(s.text)) : null;
  }
  const at = num(playedAt);
  return { title, artist, album: str(s.album) || undefined, art: art(s.art), playedAt: at ? at * 1000 : undefined };
}

async function azuracast(url: string): Promise<NowPlaying> {
  const d: Json = await fetchJson(url);
  const np = d?.now_playing ?? {};
  return {
    track: azuraSong(np.song, np.played_at),
    elapsed: num(np.elapsed),
    duration: num(np.duration),
    listeners: num(d?.listeners?.current ?? d?.listeners?.total),
    history: (Array.isArray(d?.song_history) ? d.song_history : [])
      .map((h: Json) => azuraSong(h?.song, h?.played_at))
      .filter(Boolean) as Track[],
    next: azuraSong(d?.playing_next?.song),
    fetchedAt: Date.now(),
  };
}

async function somafm(channel: string): Promise<NowPlaying> {
  const d: Json = await fetchJson(`https://somafm.com/songs/${channel}.json`);
  const songs: Track[] = (Array.isArray(d?.songs) ? d.songs : []).map((s: Json) => ({
    title: str(s.title),
    artist: str(s.artist),
    album: str(s.album) || undefined,
    art: art(s.albumart),
    playedAt: num(s.date) ? num(s.date)! * 1000 : undefined,
  }));
  return { track: songs[0] ?? null, history: songs.slice(1), fetchedAt: Date.now() };
}

async function radioParadise(chan: number): Promise<NowPlaying> {
  const d: Json = await fetchJson(`https://api.radioparadise.com/api/now_playing?chan=${chan}`);
  const track: Track = {
    title: str(d?.title),
    artist: str(d?.artist),
    album: [str(d?.album), str(d?.year)].filter(Boolean).join(" · ") || undefined,
    art: art(d?.cover),
  };
  return { track: track.title ? track : null, duration: num(d?.time), history: [], fetchedAt: Date.now() };
}

async function plaza(): Promise<NowPlaying> {
  const d: Json = await fetchJson("https://api.plaza.one/status");
  const s = d?.song ?? {};
  const track: Track = {
    title: str(s.title),
    artist: str(s.artist),
    album: str(s.album) || undefined,
    art: art(s.artwork_src) ?? art(s.artwork_sm_src),
  };
  return {
    track: track.title ? track : null,
    elapsed: num(s.position),
    duration: num(s.length),
    listeners: num(d?.listeners),
    history: [],
    fetchedAt: Date.now(),
  };
}

async function youtubeMeta(videoId: string): Promise<NowPlaying> {
  const watch = `https://www.youtube.com/watch?v=${videoId}`;
  const d: Json = await fetchJson(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(watch)}`);
  return {
    track: {
      title: str(d?.title) || "YouTube",
      artist: str(d?.author_name),
      art: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    },
    history: [],
    fetchedAt: Date.now(),
  };
}

/** Ad breaks, station IDs and other non-songs some stations put in the title. */
const NOT_A_SONG = /^(spot block( end)?|advert(isement)?s?|commercial( break)?|station id|unknown|untitled|n\/a|-+)$/i;

/** Text that's code, not a song: key="value" leftovers, links, long encoded tokens. */
function looksLikeJunk(s: string) {
  if (!s || !/\p{L}/u.test(s)) return true;
  if (/\w+=["']|https?:\/\/|www\./i.test(s)) return true;
  // A long run of letters and digits with no spaces (base64, hex, ids).
  if (/[A-Za-z0-9+/=_-]{28,}/.test(s)) return true;
  return NOT_A_SONG.test(s.trim());
}

/**
 * Turn a stream's ICY title into a track, or null when it isn't one.
 * Most stations send "Artist - Title". Some (iHeart and others) send
 * `Artist - text="Title" song_spot="M" ... adContext="…"`: take the title
 * from its fields, and drop anything that is still code or an ad.
 */
export function parseIcyTitle(raw: string): Track | null {
  let text = raw.replace(/\s+/g, " ").trim();
  if (!text) return null;
  const firstKey = text.search(/\b[a-zA-Z_]\w*="/);
  if (firstKey >= 0) {
    const field = (k: string) => text.match(new RegExp(`\\b${k}="([^"]*)"`, "i"))?.[1]?.trim() ?? "";
    const title = field("text") || field("title") || field("song");
    let artist = field("artist");
    if (!artist) artist = text.slice(0, firstKey).replace(/\s*[-–—:|]\s*$/, "").trim();
    // song_spot="M" is music; other values are ads, traffic or station IDs.
    const spot = field("song_spot");
    if (!title || (spot && spot.toUpperCase() !== "M")) return null;
    text = artist ? `${artist} - ${title}` : title;
  }
  const track = splitTitle(text);
  if (looksLikeJunk(track.title)) return null;
  if (looksLikeJunk(track.artist)) track.artist = "";
  return track;
}

async function icy(stream: string): Promise<NowPlaying> {
  const raw = await icyTitle(stream);
  return { track: raw ? parseIcyTitle(raw) : null, history: [], fetchedAt: Date.now() };
}

export async function fetchNowPlaying(station: Station): Promise<NowPlaying> {
  const m = station.meta;
  switch (m.type) {
    case "azuracast":
      return azuracast(m.url);
    case "somafm":
      return somafm(m.channel);
    case "radioparadise":
      return radioParadise(m.chan);
    case "plaza":
      return plaza();
    case "youtube":
      return youtubeMeta(station.youtube!);
    case "icy":
      return icy(station.stream);
    case "podcast":
      return { track: { title: station.podcast?.episode ?? station.name, artist: station.name, art: station.podcast?.art }, history: [], fetchedAt: Date.now() };
    case "tv":
      // TV has no track info: show the channel and its categories.
      return { track: { title: station.name, artist: station.tv?.groups?.join(" · ") ?? "", art: station.tv?.logo }, history: [], fetchedAt: Date.now() };
  }
}

/** Try the station's API first, then fall back to the stream's own ICY title. */
export async function fetchNowPlayingWithFallback(station: Station): Promise<NowPlaying> {
  try {
    const np = await fetchNowPlaying(station);
    if (np.track || station.meta.type === "icy" || station.youtube || station.tv || station.podcast) return np;
  } catch (err) {
    if (station.meta.type === "icy" || station.youtube || station.tv || station.podcast) throw err;
  }
  return icy(station.stream);
}

export const trackKey = (t: Track | null | undefined) => (t ? `${t.artist}::${t.title}`.toLowerCase() : "");
