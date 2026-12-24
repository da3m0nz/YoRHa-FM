import { useSyncExternalStore } from "react";
import { isTauri } from "./platform";
import { proxyPortNow, streamProxy } from "./sound";
import type { Episode, Podcast } from "./podcasts";

/** A downloaded episode, by guid. */
export interface Download {
  path: string;
  title: string;
  show: string;
  /** Kept so the episode can be listed and played without its feed (1.6.1 and later). */
  podcast?: Podcast;
  episode?: Episode;
}
export interface Progress {
  received: number;
  total?: number;
}

const KEY = "yorha.podDownloads";
let saved: Record<string, Download> = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, Download>;
  } catch {
    return {};
  }
})();
const active = new Map<string, Progress>();
const failed = new Set<string>();
let version = 0;
const listeners = new Set<() => void>();

const changed = () => {
  version++;
  listeners.forEach((l) => l());
};
const persist = () => {
  localStorage.setItem(KEY, JSON.stringify(saved));
  changed();
};

if (isTauri) {
  // Know the local file server's port before anything plays, and forget files deleted outside the app.
  void streamProxy();
  void (async () => {
    const guids = Object.keys(saved);
    if (!guids.length) return;
    const { invoke } = await import("@tauri-apps/api/core");
    const there = await invoke<boolean[]>("media_exists", { paths: guids.map((g) => saved[g].path) }).catch(() => null);
    if (!there || there.every(Boolean)) return;
    saved = Object.fromEntries(guids.filter((_, i) => there[i]).map((g) => [g, saved[g]]));
    persist();
  })();
}

export type DownloadState = { kind: "none" } | { kind: "failed" } | { kind: "active"; progress: Progress } | { kind: "done"; download: Download };

export function downloadState(guid: string): DownloadState {
  const d = saved[guid];
  if (d) return { kind: "done", download: d };
  const p = active.get(guid);
  if (p) return { kind: "active", progress: p };
  return failed.has(guid) ? { kind: "failed" } : { kind: "none" };
}

/** Re-render when any download changes. */
export function useDownloads() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
  );
}

/** Where to play an episode from: the downloaded file when there is one. */
export function episodeSrc(guid: string, stream: string): string {
  const d = saved[guid];
  const port = proxyPortNow();
  return d && port ? `http://127.0.0.1:${port}/f?p=${encodeURIComponent(d.path)}` : stream;
}

/** Downloaded episodes that can be played from the list, newest download first. */
export const downloadedEpisodes = () =>
  Object.values(saved)
    .filter((d): d is Download & { podcast: Podcast; episode: Episode } => !!d.podcast && !!d.episode)
    .reverse();

export async function download(pod: Podcast, e: Episode) {
  if (!isTauri || active.has(e.guid) || saved[e.guid]) return;
  const { Channel, invoke } = await import("@tauri-apps/api/core");
  failed.delete(e.guid);
  active.set(e.guid, { received: 0 });
  changed();
  const onProgress = new Channel<Progress>();
  onProgress.onmessage = (p) => {
    if (!active.has(e.guid)) return;
    active.set(e.guid, { received: p.received, total: p.total ?? undefined });
    changed();
  };
  try {
    const path = await invoke<string>("podcast_download", { id: e.guid, url: e.url, show: pod.title, title: e.title, onProgress });
    active.delete(e.guid);
    saved = { ...saved, [e.guid]: { path, title: e.title, show: pod.title, podcast: pod, episode: e } };
    persist();
  } catch (err) {
    active.delete(e.guid);
    if (String(err) !== "cancelled") failed.add(e.guid);
    changed();
  }
}

export async function cancelDownload(guid: string) {
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("podcast_download_cancel", { id: guid }).catch(() => {});
}

export async function removeDownload(guid: string) {
  const d = saved[guid];
  if (!d) return;
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("media_delete", { path: d.path }).catch(() => {});
  const { [guid]: _, ...rest } = saved;
  saved = rest;
  persist();
}

/** Downloads from 1.6.0 didn't keep the episode: add it once its show is open. */
export function rememberEpisode(pod: Podcast, e: Episode) {
  const d = saved[e.guid];
  if (!d || d.episode) return;
  saved = { ...saved, [e.guid]: { ...d, podcast: pod, episode: e } };
  persist();
}
