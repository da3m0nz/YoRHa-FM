import { useEffect, useState } from "react";
import { isTauri } from "./platform";

/**
 * Which TV channels are working: checked on request (a quick look at the
 * stream's playlist), and from playback itself. Results are kept for 12 hours.
 */

type Health = Record<string, { ok: boolean; t: number }>;
const KEY = "yorha.tvHealth";
const TTL = 12 * 3600 * 1000;
const TIMEOUT = 8000;
const CONCURRENCY = 6;

let health: Health = (() => {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Health;
    const now = Date.now();
    return Object.fromEntries(Object.entries(all).filter(([, v]) => now - v.t < TTL));
  } catch {
    return {};
  }
})();
const listeners = new Set<() => void>();
let saveTimer: number | undefined;
const changed = () => {
  listeners.forEach((f) => f());
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(health));
    } catch {
      /* storage full */
    }
  }, 500);
};

/** True / false once known (keyed by stream URL), undefined if not checked. */
export const channelOk = (url: string): boolean | undefined => health[url]?.ok;

/** Playback tells us too: a channel that plays works; one that fails doesn't. */
export function markChannel(url: string, ok: boolean) {
  if (health[url]?.ok === ok) return;
  health = { ...health, [url]: { ok, t: Date.now() } };
  changed();
}

/** Check one stream: the server answers and (for HLS) sends a playlist. */
async function check(url: string, userAgent?: string, referrer?: string): Promise<boolean> {
  const doFetch = isTauri ? ((await import("@tauri-apps/plugin-http")).fetch as unknown as typeof fetch) : window.fetch.bind(window);
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), TIMEOUT);
  try {
    const headers: Record<string, string> = {};
    if (isTauri && userAgent) headers["User-Agent"] = userAgent;
    if (isTauri && referrer) headers["Referer"] = referrer;
    const res = await doFetch(url, { method: "GET", headers, signal: ctrl.signal });
    if (!res.ok) return false;
    const type = res.headers.get("content-type") ?? "";
    if (/\.m3u8?(\?|$)/i.test(url) || /mpegurl/i.test(type)) {
      const text = await res.text();
      return text.includes("#EXT");
    }
    void res.body?.cancel();
    return true;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

/** Check a list of channels, a few at a time; `onProgress(done, total)`. Returns when finished or cancelled. */
export async function checkChannels(
  list: { url: string; userAgent?: string; referrer?: string }[],
  onProgress: (done: number, total: number) => void,
  cancelled: () => boolean,
) {
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < list.length && !cancelled()) {
      const ch = list[next++];
      const ok = await check(ch.url, ch.userAgent, ch.referrer);
      health = { ...health, [ch.url]: { ok, t: Date.now() } };
      done++;
      onProgress(done, list.length);
      changed();
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
}

/** Re-render when results come in. */
export function useChannelHealth() {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    listeners.add(f);
    return () => void listeners.delete(f);
  }, []);
  return channelOk;
}
