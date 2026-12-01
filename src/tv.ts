import type Hls from "hls.js";
import type { LoaderCallbacks, LoaderConfiguration, LoaderContext, LoaderStats } from "hls.js";
import { isTauri } from "./platform";
import { markChannel } from "./channelHealth";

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

/** A subtitle or caption track the stream offers. */
export interface TextTrackInfo {
  id: string;
  label: string;
  language?: string;
}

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
  private trackListeners = new Set<() => void>();
  /** The subtitle track the user picked (by language/label, so it carries over between channels), or null for off. */
  private wantedTrack: { language?: string; label: string } | null = null;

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

  /** The video element (the ambient glow draws its frames). */
  get videoElement() {
    return this.video;
  }

  /**
   * Subtitle and caption tracks of the current stream: the stream's own
   * subtitle list ("s:N", loaded by hls.js once picked) and captions carried in
   * the video or listed by the system player ("t:N", the element's text tracks).
   */
  textTracks(): TextTrackInfo[] {
    const v = this.video;
    if (!v || !this.source) return [];
    const out: TextTrackInfo[] = [];
    const hlsTracks = this.hls?.subtitleTracks ?? [];
    hlsTracks.forEach((tr, i) => out.push({ id: `s:${i}`, label: tr.name || tr.lang || `Subtitles ${i + 1}`, language: tr.lang || undefined }));
    const names = new Set(hlsTracks.map((tr) => tr.name));
    for (let i = 0; i < v.textTracks.length; i++) {
      const tr = v.textTracks[i];
      if ((tr.kind !== "subtitles" && tr.kind !== "captions") || (this.hls && names.has(tr.label))) continue;
      out.push({ id: `t:${i}`, label: tr.label || tr.language || `Captions ${out.length + 1}`, language: tr.language || undefined });
    }
    return out;
  }

  /** The track that's showing, or null. */
  activeTextTrack(): string | null {
    const v = this.video;
    if (!v || !this.source) return null;
    if (this.hls && this.hls.subtitleDisplay && this.hls.subtitleTrack >= 0) return `s:${this.hls.subtitleTrack}`;
    const names = new Set((this.hls?.subtitleTracks ?? []).map((tr) => tr.name));
    for (let i = 0; i < v.textTracks.length; i++) if (v.textTracks[i].mode === "showing" && !names.has(v.textTracks[i].label)) return `t:${i}`;
    return null;
  }

  /** Show one track (or none). */
  setTextTrack(id: string | null, remember = true) {
    const v = this.video;
    if (!v) return;
    const info = id ? this.textTracks().find((x) => x.id === id) : undefined;
    if (remember) this.wantedTrack = info ? { language: info.language, label: info.label } : null;
    const [kind, n] = id ? [id[0], Number(id.slice(2))] : ["", -1];
    if (this.hls) {
      this.hls.subtitleDisplay = kind === "s";
      this.hls.subtitleTrack = kind === "s" ? n : -1;
    }
    const names = new Set((this.hls?.subtitleTracks ?? []).map((tr) => tr.name));
    for (let i = 0; i < v.textTracks.length; i++) {
      const tr = v.textTracks[i];
      if (this.hls && names.has(tr.label)) continue; // hls.js shows its own subtitle track
      tr.mode = kind === "t" && i === n ? "showing" : "disabled";
    }
    this.emitTracks();
  }

  onTracks(fn: () => void) {
    this.trackListeners.add(fn);
    return () => void this.trackListeners.delete(fn);
  }

  private emitTracks() {
    this.trackListeners.forEach((f) => f());
  }

  /** Tracks changed: keep the user's choice (same language) across channels, otherwise leave subtitles off. */
  private applyWanted() {
    const want = this.wantedTrack;
    const current = this.activeTextTrack();
    if (want && !current) {
      const match = this.textTracks().find((x) => (want.language && x.language === want.language) || x.label === want.label);
      if (match) {
        this.setTextTrack(match.id, false);
        return;
      }
    }
    this.emitTracks();
  }

  private element() {
    if (this.video) return this.video;
    const v = document.createElement("video");
    v.playsInline = true;
    v.autoplay = true;
    v.controls = false;
    v.className = "absolute inset-0 size-full bg-black object-contain";
    v.setAttribute("x-webkit-airplay", "allow");
    v.addEventListener("playing", () => {
      this.lastError = null;
      if (this.source) markChannel(this.source.url, true);
      this.listener("playing");
    });
    v.addEventListener("waiting", () => this.source && this.listener("buffering"));
    v.addEventListener("pause", () => this.source && this.userPaused && this.listener("paused"));
    v.addEventListener("error", () => {
      // hls.js reports its own errors; an emptied element (between streams) isn't one.
      if (this.hls || !v.getAttribute("src")) return;
      this.fail("The stream could not be played");
    });
    v.textTracks.addEventListener("addtrack", () => window.setTimeout(() => this.applyWanted(), 0));
    v.textTracks.addEventListener("removetrack", () => this.emitTracks());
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
    markChannel(this.source.url, false);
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
    if (!isHls(src.url)) {
      // Plain video files: the element plays them itself (no CORS needed for a media element).
      v.src = src.url;
      v.play().catch(() => {});
      return;
    }
    // HLS through hls.js wherever it runs (it reads subtitle lists and can load through Rust);
    // the system's own HLS player only where hls.js can't run.
    const { default: HlsClass } = await import("hls.js");
    if (token !== this.attempt) return;
    if (!HlsClass.isSupported()) {
      if (v.canPlayType("application/vnd.apple.mpegurl")) {
        v.src = src.url;
        v.play().catch(() => {});
      } else this.fail("This system can't play live TV");
      return;
    }
    const hls = new HlsClass({
      // Subtitles (WebVTT) and closed captions (CEA-608/708) show through the video element's text tracks.
      renderTextTracksNatively: true,
      enableWebVTT: true,
      enableCEA708Captions: true,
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
    hls.on(HlsClass.Events.SUBTITLE_TRACKS_UPDATED, () => this.applyWanted());
    hls.on(HlsClass.Events.SUBTITLE_TRACK_SWITCH, () => this.emitTracks());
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
    window.setTimeout(() => this.emitTracks(), 0);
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
