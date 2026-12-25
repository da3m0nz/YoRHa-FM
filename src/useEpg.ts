import { useEffect, useState } from "react";
import type { Station } from "./stations";
import { httpFetch, isTauri } from "./platform";

export interface Programme {
  /** Unix seconds. */
  start: number;
  stop: number;
  title: string;
  desc: string;
}

const normalize = (id: string) => id.split("@")[0].replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
/** XMLTV time "20261201063000 +0100" → Unix seconds. */
function xmltvTime(s: string) {
  const m = s.trim().match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})\s*([+-]\d{4})?/);
  if (!m) return NaN;
  const utc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) / 1000;
  const tz = m[7] ? (m[7][0] === "-" ? -1 : 1) * (+m[7].slice(1, 3) * 3600 + +m[7].slice(3) * 60) : 0;
  return utc - tz;
}

/** Outside the app (web build): read a small guide in the page itself. */
async function guideInBrowser(urls: string[], channel: string): Promise<Programme[]> {
  const want = normalize(channel);
  const now = Date.now() / 1000;
  for (const url of urls.slice(0, 2)) {
    try {
      const res = await httpFetch(url);
      if (!res.ok || !res.body) continue;
      const stream = /\.gz(\?|$)/i.test(url) ? res.body.pipeThrough(new DecompressionStream("gzip")) : res.body;
      const text = await new Response(stream).text();
      const doc = new DOMParser().parseFromString(text, "text/xml");
      const out: Programme[] = [];
      for (const el of doc.querySelectorAll("programme")) {
        if (normalize(el.getAttribute("channel") ?? "") !== want) continue;
        const start = xmltvTime(el.getAttribute("start") ?? "");
        const stop = xmltvTime(el.getAttribute("stop") ?? "");
        if (!(stop > now)) continue;
        out.push({ start, stop, title: el.querySelector("title")?.textContent?.trim() ?? "", desc: el.querySelector("desc")?.textContent?.trim() ?? "" });
      }
      if (out.length) return out.sort((a, b) => a.start - b.start).slice(0, 24);
    } catch {
      /* try the next guide */
    }
  }
  return [];
}

/**
 * The program guide for the TV channel that's on: what's on now and later,
 * from its playlist's guides (read in Rust, see epg.rs). Refreshed every few minutes.
 */
export function useEpg(station: Station | null) {
  const [list, setList] = useState<Programme[]>([]);
  const [now, setNow] = useState(() => Date.now() / 1000);
  const tv = station?.tv;
  const key = tv?.tvgId && tv.epg?.length ? `${tv.tvgId}|${tv.epg.join(",")}` : "";

  useEffect(() => {
    setList([]);
    if (!key || !tv) return;
    let alive = true;
    const load = () =>
      (isTauri
        ? import("@tauri-apps/api/core").then(({ invoke }) => invoke<Programme[]>("epg_programmes", { urls: tv.epg, channel: tv.tvgId, country: tv.country ?? null }))
        : guideInBrowser(tv.epg!, tv.tvgId!)
      )
        .then((p) => alive && setList(p))
        .catch(() => {});
    void load();
    const id = window.setInterval(load, 10 * 60 * 1000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // The clock for "now" and the progress bar.
  useEffect(() => {
    if (!list.length) return;
    const id = window.setInterval(() => setNow(Date.now() / 1000), 30_000);
    return () => window.clearInterval(id);
  }, [list.length]);

  const upcoming = list.filter((p) => p.stop > now);
  const current = upcoming.find((p) => p.start <= now) ?? null;
  return { now, current, next: upcoming.find((p) => p !== current && p.start >= (current?.stop ?? now) - 60) ?? null, upcoming };
}
