import { isTauri } from "./platform";

/**
 * Live TV (IPTV): channels from public M3U playlists.
 *
 * A playlist line looks like
 *   #EXTINF:-1 tvg-id="BBCNews.uk@SD" tvg-logo="…" group-title="News;General",BBC News (720p) [Geo-blocked]
 *   #EXTVLCOPT:http-user-agent=…        (optional)
 *   https://…/index.m3u8
 * Each playlist keeps its own categories (group-title); the country comes from
 * tvg-country or the tvg-id ("….uk@SD").
 */

export interface Channel {
  /** Stable id from the stream URL. */
  id: string;
  name: string;
  logo?: string;
  url: string;
  /** The playlist's own categories for this channel. */
  groups: string[];
  /** ISO 3166 code, upper case. */
  country?: string;
  /** "720p", "1080p", or "SD" for channels marked as not HD. */
  quality?: string;
  geoBlocked?: boolean;
  notAlwaysOn?: boolean;
  /** Extra request headers some streams need. */
  userAgent?: string;
  referrer?: string;
  /** Playlist id. */
  source: string;
  /** The channel's id in program guides. */
  tvgId?: string;
  /** The playlist's program guides (XMLTV links; shared by its channels). */
  epg?: string[];
}

export interface Playlist {
  id: string;
  name: string;
  url: string;
  /** Shipped with the app (can be turned off, not removed). */
  builtIn?: boolean;
  enabled: boolean;
}

export const BUILT_IN_PLAYLISTS: Playlist[] = [
  { id: "free-tv", name: "Free-TV", url: "https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8", builtIn: true, enabled: true },
  { id: "iptv-org", name: "iptv-org", url: "https://iptv-org.github.io/iptv/index.m3u", builtIn: true, enabled: true },
];

/** Short, stable hash (FNV-1a) for channel ids. */
function hash(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

const ATTR = /([\w-]+)="([^"]*)"/y;
/** Free-TV marks: Ⓢ not HD, Ⓖ geo-blocked, Ⓨ YouTube (and other circled letters). */
const CIRCLED = /[Ⓐ-ⓩ]/g;

function parseExtinf(line: string) {
  // "#EXTINF:-1 key="value" key="value",Name": attributes may hold commas, so read them one by one.
  let i = line.indexOf(":") + 1;
  while (i < line.length && line[i] !== " " && line[i] !== ",") i++;
  const attrs: Record<string, string> = {};
  for (;;) {
    while (line[i] === " ") i++;
    ATTR.lastIndex = i;
    const m = ATTR.exec(line);
    if (!m) break;
    attrs[m[1].toLowerCase()] = m[2];
    i = ATTR.lastIndex;
  }
  const comma = line.indexOf(",", i);
  const title = comma >= 0 ? line.slice(comma + 1).trim() : "";
  return { attrs, title };
}

/** Parse an M3U playlist into channels. */
export function parseM3U(text: string, source: string): Channel[] {
  const out: Channel[] = [];
  const seen = new Set<string>();
  let info: ReturnType<typeof parseExtinf> | null = null;
  let ua: string | undefined;
  let ref: string | undefined;
  let group: string | undefined;
  let epg: string[] | undefined;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#EXTM3U")) {
      // Program guides: x-tvg-url="a.xml.gz, b.xml.gz" (or url-tvg).
      const m = line.match(/(?:x-tvg-url|url-tvg)="([^"]*)"/i);
      const urls = m?.[1].split(/[,\s]+/).filter((u) => /^https?:\/\//i.test(u));
      if (urls?.length) epg = urls;
    } else if (line.startsWith("#EXTINF")) {
      info = parseExtinf(line);
      ua = ref = group = undefined;
    } else if (line.startsWith("#EXTVLCOPT:")) {
      const [k, ...v] = line.slice(11).split("=");
      if (k === "http-user-agent") ua = v.join("=");
      if (k === "http-referrer" || k === "http-referer") ref = v.join("=");
    } else if (line.startsWith("#EXTGRP:")) {
      group = line.slice(8).trim();
    } else if (!line.startsWith("#") && info) {
      const url = line;
      // Only streams a video element can play: HLS and plain files. YouTube channel pages have no video id.
      if (!/^https?:\/\//i.test(url) || /youtube\.com|youtu\.be/i.test(url) || /\.mpd(\?|$)/i.test(url) || seen.has(url)) {
        info = null;
        continue;
      }
      seen.add(url);
      const a = info.attrs;
      let name = info.title || a["tvg-name"] || "";
      const marks = name.match(CIRCLED)?.join("") ?? "";
      const quality = name.match(/\((\d{3,4}[pi])\)/i)?.[1] ?? (marks.includes("Ⓢ") ? "SD" : undefined);
      const geoBlocked = marks.includes("Ⓖ") || /\[geo-blocked\]/i.test(name);
      const notAlwaysOn = /\[not 24\/7\]/i.test(name);
      name = name
        .replace(CIRCLED, "")
        .replace(/\[[^\]]*\]/g, "")
        .replace(/\(\d{3,4}[pi]\)/gi, "")
        .replace(/\s{2,}/g, " ")
        .trim();
      const country = (a["tvg-country"]?.split(/[;,]/)[0] || a["tvg-id"]?.match(/\.([a-z]{2})(?:@|$)/i)?.[1] || "").toUpperCase() || undefined;
      const groups = (a["group-title"] ?? group ?? "")
        .split(";")
        .map((g) => g.trim())
        .filter((g) => g && g.toLowerCase() !== "undefined");
      out.push({
        id: `tv-${hash(url)}`,
        name: name || url,
        logo: a["tvg-logo"]?.startsWith("http") ? a["tvg-logo"] : undefined,
        url,
        groups,
        country: country && /^[A-Z]{2}$/.test(country) ? country : undefined,
        quality,
        geoBlocked: geoBlocked || undefined,
        notAlwaysOn: notAlwaysOn || undefined,
        userAgent: ua,
        referrer: ref,
        source,
        tvgId: a["tvg-id"] || undefined,
        epg,
      });
      info = null;
    }
  }
  return out;
}

const CACHE = "yorha-tv-v1";
const MAX_AGE_MS = 12 * 3600 * 1000;

async function download(url: string): Promise<string> {
  const doFetch = isTauri ? (await import("@tauri-apps/plugin-http")).fetch : window.fetch.bind(window);
  const res = await doFetch(url, { method: "GET" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  if (!text.includes("#EXTINF")) throw new Error("not a playlist");
  return text;
}

/** In the app, playlists are downloaded, kept and read in Rust (playlist.rs), off the page. */
async function parseInApp(cmd: "tv_playlist" | "tv_parse", args: Record<string, unknown>, source: string): Promise<Channel[]> {
  const { invoke } = await import("@tauri-apps/api/core");
  const { channels, epg } = await invoke<{ channels: Omit<Channel, "source" | "epg">[]; epg: string[] }>(cmd, args);
  const shared = epg.length ? epg : undefined;
  return channels.map((c) => ({ ...c, source, epg: shared }));
}

/**
 * A playlist's channels. Kept for 12 hours (playlists are several MB), and the
 * last good copy is used when the network is down.
 */
export async function loadPlaylist(p: Playlist, force = false): Promise<Channel[]> {
  const cache = typeof caches !== "undefined" ? await caches.open(CACHE).catch(() => null) : null;
  const key = `https://yorha.local/tv/${encodeURIComponent(p.url)}`;
  const cached = await cache?.match(key);
  // Files the user opened live only in the cache.
  if (p.url.startsWith("local:")) {
    if (!cached) throw new Error("playlist file is missing");
    const text = await cached.text();
    return isTauri ? parseInApp("tv_parse", { text }, p.id) : parseM3U(text, p.id);
  }
  if (isTauri) {
    try {
      const list = await parseInApp("tv_playlist", { url: p.url, force }, p.id);
      // Rust keeps its own copy now; the page's copy from earlier versions isn't needed.
      if (cached) void cache?.delete(key);
      return list;
    } catch (e) {
      // A copy saved by an earlier version, if there is one.
      if (cached) return parseInApp("tv_parse", { text: await cached.text() }, p.id);
      throw e;
    }
  }
  const age = cached ? Date.now() - Number(cached.headers.get("x-saved") ?? 0) : Infinity;
  if (cached && !force && age < MAX_AGE_MS) return parseM3U(await cached.text(), p.id);
  try {
    const text = await download(p.url);
    await cache?.put(key, new Response(text, { headers: { "x-saved": String(Date.now()) } })).catch(() => {});
    return parseM3U(text, p.id);
  } catch (e) {
    if (cached) return parseM3U(await cached.text(), p.id);
    throw e;
  }
}

/** Read a playlist file the user picked. */
export function parseFile(text: string, source: string) {
  return parseM3U(text, source);
}

/** Save a playlist file the user opened, so it loads like the others. */
export async function savePlaylistFile(id: string, text: string) {
  const cache = await caches.open(CACHE);
  await cache.put(`https://yorha.local/tv/${encodeURIComponent(`local:${id}`)}`, new Response(text, { headers: { "x-saved": String(Date.now()) } }));
}

export async function forgetPlaylist(p: Playlist) {
  if (isTauri && !p.url.startsWith("local:")) void import("@tauri-apps/api/core").then(({ invoke }) => invoke("tv_forget", { url: p.url })).catch(() => {});
  const cache = typeof caches !== "undefined" ? await caches.open(CACHE).catch(() => null) : null;
  await cache?.delete(`https://yorha.local/tv/${encodeURIComponent(p.url)}`);
}

const TV_COLORS = ["#3f74c9", "#7b5cc4", "#c4623f", "#2f8f7a", "#b8456a", "#4f8a5b", "#886000", "#3b4fd2"];

/** A channel as a station, so the player, mini player and history handle it like any other. */
export function channelStation(ch: Channel, playlistName: string): import("./stations").Station {
  const words = ch.name.replace(/[^\p{L}\p{N} ]/gu, "").split(/\s+/).filter(Boolean);
  const lettered = words.filter((w) => /^\p{L}/u.test(w));
  const glyph = (lettered.length ? lettered.slice(0, 2).map((w) => w[0]).join("") : (words[0] ?? "TV").slice(0, 3)).toUpperCase();
  return {
    id: ch.id,
    name: ch.name,
    network: playlistName,
    tagline: ch.groups.join(" · "),
    moods: [],
    stream: "",
    tv: {
      url: ch.url,
      userAgent: ch.userAgent,
      referrer: ch.referrer,
      logo: ch.logo,
      country: ch.country,
      groups: ch.groups,
      geoBlocked: ch.geoBlocked,
      quality: ch.quality,
      tvgId: ch.tvgId,
      epg: ch.epg,
    },
    meta: { type: "tv" },
    homepage: ch.url,
    color: TV_COLORS[parseInt(ch.id.slice(3), 36) % TV_COLORS.length],
    glyph,
  };
}
