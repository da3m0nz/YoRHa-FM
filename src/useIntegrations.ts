import { useEffect, useRef } from "react";
import type { NowPlaying } from "./metadata";
import type { Station } from "./stations";
import type { PlayerStatus } from "./usePlayer";
import { isTauri } from "./platform";

async function invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T | undefined> {
  if (!isTauri) return undefined;
  const core = await import("@tauri-apps/api/core");
  return core.invoke<T>(cmd, args);
}

interface Options {
  station: Station | null;
  np: NowPlaying | null;
  status: PlayerStatus;
  discord: boolean;
  lastfm: boolean;
  /** Cover art, already resolved to an https URL when possible. */
  art?: string;
}

/** Last.fm rule: scrobble after half the track or 4 minutes; unknown lengths need 90 s. */
function enoughHeard(heardSec: number, duration?: number) {
  if (duration && duration > 30) return heardSec >= Math.min(duration / 2, 240);
  return heardSec >= 90;
}

/**
 * Discord Rich Presence and Last.fm scrobbling, driven by what's playing.
 * Both live in the Rust side; this hook only decides what to send and when.
 */
export function useIntegrations({ station, np, status, discord, lastfm, art }: Options) {
  const playing = status === "playing";
  const track = np?.track ?? null;

  // ---- Discord ----
  const startedAt = useRef<number | null>(null);
  const stationId = station?.id;
  if (!playing) startedAt.current = null;
  else if (startedAt.current === null) startedAt.current = Date.now();

  const presence =
    discord && playing && station
      ? {
          details: track?.title || station.name,
          state: track?.artist ? `${track.artist} · ${station.name}` : `${station.name} · ${station.network}`,
          image: art?.startsWith("https://") ? art : undefined,
          imageText: track?.album || station.name,
          startedAt: startedAt.current,
          buttonLabel: station.youtube ? "Watch on YouTube" : "Visit station",
          buttonUrl: station.homepage,
        }
      : null;
  const presenceKey = JSON.stringify(presence);
  useEffect(() => {
    invoke("discord_update", { presence: JSON.parse(presenceKey) }).catch(() => {});
  }, [presenceKey, stationId]);

  // ---- Last.fm ----
  const current = useRef<{ key: string; artist: string; track: string; album?: string; duration?: number; startedAt: number; heard: number } | null>(null);
  const scrobblable = !!station && !station.youtube && !station.tv && !station.podcast && !!track?.artist && !!track.title;
  const key = scrobblable ? `${station!.id}::${track!.artist}::${track!.title}` : "";

  // Count only time actually spent playing.
  useEffect(() => {
    if (!lastfm || !playing) return;
    const id = window.setInterval(() => {
      if (current.current) current.current.heard += 1;
    }, 1000);
    return () => window.clearInterval(id);
  }, [lastfm, playing]);

  useEffect(() => {
    if (!lastfm) {
      current.current = null;
      return;
    }
    const prev = current.current;
    if (prev && prev.key !== key && enoughHeard(prev.heard, prev.duration)) {
      invoke("lastfm_scrobble", {
        track: { artist: prev.artist, track: prev.track, album: prev.album, duration: prev.duration },
        timestamp: Math.floor(prev.startedAt / 1000),
      }).catch(() => {});
    }
    if (prev?.key === key) return;
    if (!key) {
      current.current = null;
      return;
    }
    const duration = np?.duration ? Math.round(np.duration) : undefined;
    current.current = {
      key,
      artist: track!.artist,
      track: track!.title,
      album: track!.album?.split(" · ")[0],
      duration,
      startedAt: Date.now(),
      heard: 0,
    };
    if (playing) {
      invoke("lastfm_now_playing", { track: { artist: track!.artist, track: track!.title, album: current.current.album, duration } }).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, lastfm]);
}

export interface LastfmInfo {
  available: boolean;
  user: string | null;
}

export const lastfmApi = {
  love: (artist: string, track: string, love: boolean) => invoke<void>("lastfm_love", { artist, track, love }),
  info: () => invoke<LastfmInfo>("lastfm_info"),
  beginAuth: () => invoke<string>("lastfm_begin_auth"),
  completeAuth: () => invoke<string>("lastfm_complete_auth"),
  logout: () => invoke<void>("lastfm_logout"),
};
