import type { Station } from "./stations";
import { fetchJson } from "./platform";

/** Stream quality the user prefers. Stations with a single stream ignore it. */
export type Quality = "high" | "standard" | "saver";
export const QUALITIES: Quality[] = ["high", "standard", "saver"];

/** SomaFM's best mount per channel (256/320 kbps MP3 on some, 128 kbps AAC on the rest). */
let somaBest: Promise<Map<string, string>> | null = null;
function somaBestMounts() {
  somaBest ??= fetchJson<{ channels: { id: string; playlists: { url: string; quality: string }[] }[] }>("https://somafm.com/channels.json")
    .then((d) => {
      const m = new Map<string, string>();
      for (const c of d.channels) {
        const top = c.playlists.find((p) => p.quality === "highest")?.url ?? "";
        const kbps = top.match(/(\d{3})\.pls$/)?.[1];
        m.set(c.id, kbps === "256" || kbps === "320" ? `${kbps}-mp3` : "128-aac");
      }
      return m;
    })
    .catch(() => {
      somaBest = null;
      return new Map<string, string>();
    });
  return somaBest;
}

/** Warm the lookup so the first play doesn't wait for it. */
export function prefetchQuality(q: Quality) {
  if (q === "high") void somaBestMounts();
}

/** The stream URL to play for a station at the chosen quality. */
export async function streamFor(station: Station, q: Quality): Promise<string> {
  if (q === "standard" || station.youtube) return station.stream;
  if (station.meta.type === "somafm") {
    const ch = station.meta.channel;
    const host = new URL(station.stream).origin;
    if (q === "saver") return `${host}/${ch}-64-aac`;
    const best = (await somaBestMounts()).get(ch) ?? "128-aac";
    return `${host}/${ch}-${best}`;
  }
  if (station.id === "coderadio" && q === "saver") return station.stream.replace(/radio\.mp3$/, "low.mp3");
  return station.stream;
}
