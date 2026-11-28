import { useEffect, useState } from "react";
import { dominantColor, type RGB } from "./color";
import { isTauri } from "./platform";

interface Artwork {
  src: string;
  color: RGB | null;
}

const cache = new Map<string, Promise<Artwork>>();
const MAX_CACHE = 40;

async function load(url: string): Promise<Artwork> {
  // In the app, download through Rust so the image is same-origin and its colors can be read.
  let src = url;
  if (isTauri) {
    const { fetch } = await import("@tauri-apps/plugin-http");
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    src = URL.createObjectURL(await res.blob());
  }
  const img = new Image();
  img.src = src;
  await img.decode();
  return { src, color: isTauri ? dominantColor(img) : null };
}

function getArtwork(url: string): Promise<Artwork> {
  let p = cache.get(url);
  if (!p) {
    p = load(url);
    p.catch(() => cache.delete(url));
    cache.set(url, p);
    if (cache.size > MAX_CACHE) {
      const [oldest, old] = cache.entries().next().value!;
      cache.delete(oldest);
      old.then((a) => a.src.startsWith("blob:") && URL.revokeObjectURL(a.src)).catch(() => {});
    }
  }
  return p;
}

/** Loads cover art and its dominant color. Returns null while loading or on failure. */
export function useArtwork(url: string | undefined): Artwork | null {
  const [art, setArt] = useState<{ url: string; art: Artwork } | null>(null);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    getArtwork(url)
      .then((a) => alive && setArt({ url, art: a }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [url]);
  return url && art?.url === url ? art.art : null;
}
