import type Hls from "hls.js";
import type { LoaderCallbacks, LoaderConfiguration, LoaderContext, LoaderStats } from "hls.js";
import { isTauri } from "./platform";

/**
 * Live TV playback: one <video> element, placed on screen by the video host
 * (like the YouTube player). HLS streams play through hls.js, or natively where
 * the system supports it (macOS).
 *
 * Many TV servers don't allow web pages to read their streams (CORS), and some
 * need a particular User-Agent or Referer. Inside the app those requests go
 * through Rust instead, which has neither limit.
 */

export type TVStatus = "playing" | "buffering" | "paused" | "error";

export interface TVSource {
  url: string;
  userAgent?: string;
  referrer?: string;
}

type Fetch = typeof window.fetch;
let tauriFetch: Fetch | null = null;
async function getTauriFetch(): Promise<Fetch> {
  if (!tauriFetch) tauriFetch = (await import("@tauri-apps/plugin-http")).fetch as unknown as Fetch;
  return tauriFetch;
}

const newStats = (): LoaderStats =>
  ({
    aborted: false,
    loaded: 0,
    retry: 0,
    total: 0,
    chunkCount: 0,
    bwEstimate: 0,
    loading: { start: 0, first: 0, end: 0 },
    parsing: { start: 0, end: 0 },
    buffering: { start: 0, first: 0, end: 0 },
  }) as LoaderStats;

/** An hls.js loader that fetches through Rust (no CORS, custom headers allowed). */
function makeRustLoader(source: TVSource) {
  return class RustLoader {
    context: LoaderContext | null = null;
    stats = newStats();
    private ctrl = new AbortController();
    constructor(_config: unknown) {}
    destroy() {
      this.abort();
    }
    abort() {
      this.stats.aborted = true;
      this.ctrl.abort();
    }
    async load(context: LoaderContext, _config: LoaderConfiguration, callbacks: LoaderCallbacks<LoaderContext>) {
      this.context = context;
      const s = this.stats;
      s.loading.start = performance.now();
      const headers: Record<string, string> = {};
      if (source.userAgent) headers["User-Agent"] = source.userAgent;
      if (source.referrer) headers["Referer"] = source.referrer;
      if (context.rangeEnd) headers["Range"] = `bytes=${context.rangeStart ?? 0}-${context.rangeEnd - 1}`;
      try {
        const doFetch = await getTauriFetch();
        const res = await doFetch(context.url, { method: "GET", headers, signal: this.ctrl.signal });
        if (!res.ok) {
          callbacks.onError({ code: res.status, text: res.statusText }, context, null, s);
          return;
        }
        const data = context.responseType === "arraybuffer" ? await res.arrayBuffer() : await res.text();
        const size = typeof data === "string" ? data.length : data.byteLength;
        s.loading.first = s.loading.end = performance.now();
        s.loaded = s.total = size;
        callbacks.onSuccess({ url: res.url || context.url, data, code: res.status }, s, context, null);
      } catch (e) {
        if (!s.aborted) callbacks.onError({ code: 0, text: String(e) }, context, null, s);
      }
    }
  };
}

const isHls = (url: string) => /\.m3u8?(\?|$)/i.test(url) || !/\.(mp4|webm|mkv|mov|mp3|aac)(\?|$)/i.test(url);

class TVEngine {
  private host: HTMLElement | null = null;
  private video: HTMLVideoElement | null = null;
  private hls: Hls | null = null;
  private source: TVSource | null = null;
  private listener: (s: TVStatus) => void = () => {};
  private volume = 0.8;
  private muted = false;
  /** Set once the plain request failed: load through Rust from then on. */
  private viaRust = false;
  private attempt = 0;
  /** Only a pause the user asked for counts (switching streams pauses too). */
  private userPaused = false;
  lastError: string | null = null;

  onStatus(fn: (s: TVStatus) => void) {
    this.listener = fn;
  }

  /** The element the video lives in (shared with the YouTube player). */
  attach(host: HTMLElement) {
    this.host = host;
  }

  get active() {
    return !!this.source;
  }

  private element() {
    if (this.video) return this.video;
    const v = document.createElement("video");
    v.playsInline = true;
    v.autoplay = true;
    v.controls = false;
    v.className = "absolute inset-0 size-full bg-black object-contain";
    v.addEventListener("playing", () => {
      this.lastError = null;
      this.listener("playing");
    });
    v.addEventListener("waiting", () => this.source && this.listener("buffering"));
    v.addEventListener("pause", () => this.source && this.userPaused && this.listener("paused"));
    v.addEventListener("error", () => {
      // hls.js reports its own errors; an emptied element (between streams) isn't one.
      if (this.hls || !v.getAttribute("src")) return;
      this.fail("The stream could not be played");
    });
    this.host?.appendChild(v);
    this.video = v;
    return v;
  }

  private teardown() {
    this.hls?.destroy();
    this.hls = null;
    if (this.video) {
      this.video.pause();
      this.video.removeAttribute("src");
      this.video.load();
    }
  }

  private fail(message: string) {
    if (!this.source) return;
    // A plain request that failed (often CORS or a missing header): try once more through Rust.
    if (isTauri && !this.viaRust) {
      this.viaRust = true;
      void this.start();
      return;
    }
    this.lastError = message;
    this.listener("error");
  }

  private async start() {
    const src = this.source;
    if (!src) return;
    const token = ++this.attempt;
    const v = this.element();
    this.teardown();
    v.volume = this.volume;
    v.muted = this.muted;
    this.listener("buffering");
    const needsRust = isTauri && (this.viaRust || !!src.userAgent || !!src.referrer);
    const nativeHls = v.canPlayType("application/vnd.apple.mpegurl") !== "";

    if (!isHls(src.url) || (nativeHls && !needsRust)) {
      // Plain files, or HLS the system plays itself (no CORS needed for a media element).
      v.src = src.url;
      v.play().catch(() => {});
      return;
    }
    const { default: HlsClass } = await import("hls.js");
    if (token !== this.attempt) return;
    if (!HlsClass.isSupported()) {
      this.fail("This system can't play live TV");
      return;
    }
    const hls = new HlsClass({
      lowLatencyMode: false,
      backBufferLength: 30,
      maxBufferLength: 20,
      // Through Rust for every request once needed (playlists, keys and segments).
      ...(needsRust ? { loader: makeRustLoader(src) as never } : {}),
    });
    this.hls = hls;
    hls.on(HlsClass.Events.ERROR, (_e, data) => {
      if (token !== this.attempt || !data.fatal) return;
      if (data.type === HlsClass.ErrorTypes.MEDIA_ERROR) {
        hls.recoverMediaError();
        return;
      }
      this.fail(data.details || "network error");
    });
    hls.loadSource(src.url);
    hls.attachMedia(v);
    v.play().catch(() => {});
  }

  async play(source: TVSource) {
    this.userPaused = false;
    const same = this.source?.url === source.url;
    this.source = source;
    if (!same) this.viaRust = false;
    this.lastError = null;
    await this.start();
  }

  pause() {
    this.userPaused = true;
    this.video?.pause();
  }

  stop() {
    this.source = null;
    this.attempt++;
    this.teardown();
  }

  setVolume(volume: number, muted: boolean) {
    this.volume = volume;
    this.muted = muted;
    if (this.video) {
      this.video.volume = volume;
      this.video.muted = muted;
    }
  }
}

export const tvEngine = new TVEngine();
