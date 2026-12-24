/**
 * Thin wrapper around YouTube's official IFrame Player API.
 * One player instance lives for the whole app; YouTubeHost places it on screen.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export type YTStatus = "playing" | "buffering" | "paused" | "ended" | "error";

let apiPromise: Promise<any> | null = null;

function loadApi(): Promise<any> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!apiPromise) {
    apiPromise = new Promise((resolve, reject) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        resolve(window.YT);
      };
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.async = true;
      s.onerror = () => {
        apiPromise = null;
        s.remove();
        reject(new Error("Could not load the YouTube player"));
      };
      document.head.appendChild(s);
    });
  }
  return apiPromise;
}

/** Human-readable YouTube player error codes. */
const YT_ERRORS: Record<number, string> = {
  2: "invalid video id",
  5: "player error",
  100: "video not found or private",
  101: "embedding disabled by the owner",
  150: "embedding disabled by the owner",
  153: "player blocked (missing referrer)",
};

class YouTubeEngine {
  private host: HTMLElement | null = null;
  private iframe: HTMLIFrameElement | null = null;
  private player: any = null;
  private ready: Promise<void> | null = null;
  private listener: (s: YTStatus) => void = () => {};
  private volume = 80;
  private muted = false;
  private videoId: string | null = null;
  private retries = 0;
  /** Last error, shown to the user. */
  lastError: string | null = null;

  onStatus(fn: (s: YTStatus) => void) {
    this.listener = fn;
  }

  /** Remember where the player lives (called once by YouTubeHost). */
  attach(host: HTMLElement) {
    this.host = host;
  }

  /** Throw away the current player (it can get stuck after errors) and build a fresh one. */
  private create(): Promise<void> {
    const host = this.host;
    if (!host) return Promise.reject(new Error("YouTube player is not attached"));
    try {
      this.player?.destroy?.();
    } catch {
      /* already gone */
    }
    this.iframe?.remove();
    this.player = null;

    // The page itself sends no referrer (see index.html), but YouTube's embed
    // needs one, so this iframe gets its own policy.
    const params = new URLSearchParams({
      enablejsapi: "1",
      autoplay: "1",
      controls: "0",
      disablekb: "1",
      fs: "0",
      iv_load_policy: "3",
      playsinline: "1",
      rel: "0",
      origin: window.location.origin,
    });
    const iframe = document.createElement("iframe");
    iframe.src = `https://www.youtube.com/embed/?${params}`;
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    iframe.allow = "autoplay; encrypted-media; picture-in-picture";
    iframe.title = "YouTube player";
    iframe.style.border = "0";
    host.appendChild(iframe);
    this.iframe = iframe;

    this.ready = loadApi().then(
      (YT) =>
        new Promise<void>((resolve) => {
          this.player = new YT.Player(iframe, {
            events: {
              onReady: () => {
                this.applyVolume();
                resolve();
              },
              onStateChange: (e: any) => {
                const S = YT.PlayerState;
                if (e.data === S.PLAYING) {
                  this.retries = 0;
                  this.lastError = null;
                  this.listener("playing");
                } else if (e.data === S.BUFFERING) this.listener("buffering");
                else if (e.data === S.PAUSED) this.listener("paused");
                else if (e.data === S.ENDED) {
                  // A long video (an ambience, a mix) starts over like a station; a live stream that ends went offline.
                  const live = this.player?.getVideoData?.()?.isLive;
                  if (live === false) {
                    this.player.seekTo(0, true);
                    this.player.playVideo();
                  } else this.listener("ended");
                }
              },
              onError: (e: any) => this.handleError(Number(e?.data)),
            },
          });
        }),
    );
    // A failed load must not poison every later attempt.
    this.ready.catch(() => {
      this.ready = null;
    });
    return this.ready;
  }

  private handleError(code: number) {
    this.lastError = `${YT_ERRORS[code] ?? "error"} (${code})`;
    // Owner-blocked or missing videos won't recover; anything else gets a fresh player once or twice.
    const permanent = code === 2 || code === 100 || code === 101 || code === 150;
    if (!permanent && this.videoId && this.retries < 2) {
      this.retries += 1;
      const id = this.videoId;
      window.setTimeout(() => {
        this.create()
          .then(() => this.player?.loadVideoById(id))
          .catch(() => this.listener("error"));
      }, 800 * this.retries);
      this.listener("buffering");
      return;
    }
    this.listener("error");
  }

  private applyVolume() {
    if (!this.player?.setVolume) return;
    this.player.setVolume(this.volume);
    if (this.muted) this.player.mute();
    else this.player.unMute();
  }

  async play(videoId: string) {
    this.videoId = videoId;
    this.retries = 0;
    this.lastError = null;
    await (this.ready ?? this.create());
    if (!this.player?.loadVideoById) await this.create();
    // Loading again (rather than resuming) jumps a live stream back to "live".
    this.player.loadVideoById(videoId);
    this.applyVolume();
  }

  pause() {
    this.player?.pauseVideo?.();
  }

  stop() {
    this.videoId = null;
    this.player?.stopVideo?.();
  }

  setVolume(volume: number, muted: boolean) {
    this.volume = Math.round(volume * 100);
    this.muted = muted;
    this.applyVolume();
  }
}

export const ytEngine = new YouTubeEngine();
