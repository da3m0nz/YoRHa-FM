import { useEffect, useState } from "react";
import type { Track } from "./metadata";
import { fetchJson } from "./platform";

/** Lyrics from LRCLIB (lrclib.net), a free, open lyrics database. */
export interface Lyrics {
  /** Time-coded lines when available. */
  synced: { t: number; text: string }[] | null;
  plain: string | null;
  instrumental: boolean;
}

interface LrcRecord {
  trackName: string;
  artistName: string;
  duration: number;
  instrumental: boolean;
  plainLyrics: string | null;
  syncedLyrics: string | null;
}

const cache = new Map<string, Lyrics | null>();

function parseLrc(lrc: string) {
  const lines: { t: number; text: string }[] = [];
  for (const raw of lrc.split("\n")) {
    const m = raw.match(/^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/);
    if (m) lines.push({ t: Number(m[1]) * 60 + Number(m[2]), text: m[3].trim() });
  }
  return lines.length ? lines : null;
}

const norm = (s: string) => s.toLowerCase().replace(/\(.*?\)|\[.*?\]|feat\..*$/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

async function find(track: Track, duration?: number): Promise<Lyrics | null> {
  const q = `track_name=${encodeURIComponent(track.title)}&artist_name=${encodeURIComponent(track.artist)}`;
  const results = await fetchJson<LrcRecord[]>(`https://lrclib.net/api/search?${q}`);
  const artist = norm(track.artist);
  const candidates = results.filter((r) => norm(r.artistName).includes(artist) || artist.includes(norm(r.artistName)));
  if (!candidates.length) return null;
  // Prefer synced lyrics, then the closest length.
  const score = (r: LrcRecord) => (r.syncedLyrics ? 0 : 1000) + (duration ? Math.abs(r.duration - duration) : 0);
  const best = [...candidates].sort((a, b) => score(a) - score(b))[0];
  if (best.instrumental) return { synced: null, plain: null, instrumental: true };
  if (!best.plainLyrics && !best.syncedLyrics) return null;
  return { synced: best.syncedLyrics ? parseLrc(best.syncedLyrics) : null, plain: best.plainLyrics, instrumental: false };
}

/** Lyrics for the current track (null while none / not found). */
export function useLyrics(track: Track | null, duration?: number, enabled = true) {
  const key = track?.title && track.artist ? `${track.artist}\u0000${track.title}` : null;
  const [state, setState] = useState<{ key: string | null; status: "idle" | "loading" | "ready" | "error"; lyrics: Lyrics | null }>({
    key: null,
    status: "idle",
    lyrics: null,
  });

  useEffect(() => {
    if (!key || !track || !enabled) return;
    if (cache.has(key)) {
      setState({ key, status: "ready", lyrics: cache.get(key) ?? null });
      return;
    }
    let alive = true;
    setState({ key, status: "loading", lyrics: null });
    find(track, duration)
      .then((l) => {
        cache.set(key, l);
        if (alive) setState({ key, status: "ready", lyrics: l });
      })
      .catch(() => alive && setState({ key, status: "error", lyrics: null }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);

  if (!key) return { status: "idle" as const, lyrics: null };
  return state.key === key ? state : { status: "loading" as const, lyrics: null };
}
