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

const health: Health = (() => {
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
  health[url] = { ok, t: Date.now() };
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
  let done = 0;
  const record = (url: string, ok: boolean) => {
    health[url] = { ok, t: Date.now() };
    done++;
    onProgress(done, list.length);
    changed();
  };
  // In the app, the checks run in Rust (playlist.rs), a dozen at a time, off the page.
  if (isTauri) {
    const { invoke, Channel } = await import("@tauri-apps/api/core");
    const results = new Channel<{ url: string; ok: boolean }>();
    results.onmessage = (r) => !cancelled() && record(r.url, r.ok);
    const watch = window.setInterval(() => {
      if (!cancelled()) return;
      window.clearInterval(watch);
      void invoke("tv_check_cancel");
    }, 250);
    try {
      await invoke("tv_check", { channels: list.map(({ url, userAgent, referrer }) => ({ url, userAgent, referrer })), onResult: results });
    } finally {
      window.clearInterval(watch);
    }
    return;
  }
  let next = 0;
  const worker = async () => {
    while (next < list.length && !cancelled()) {
      const ch = list[next++];
      record(ch.url, await check(ch.url, ch.userAgent, ch.referrer));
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
