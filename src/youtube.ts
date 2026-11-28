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
        reject(new Error("Could not load the YouTube player"));
      };
      document.head.appendChild(s);
    });
  }
  return apiPromise;
}

class YouTubeEngine {
  private player: any = null;
  private ready: Promise<void> | null = null;
  private listener: (s: YTStatus) => void = () => {};
  private volume = 80;
  private muted = false;

  onStatus(fn: (s: YTStatus) => void) {
    this.listener = fn;
  }

  /** Create the player inside `host` (called once by YouTubeHost). */
  attach(host: HTMLElement) {
    if (this.ready) return;
    const target = document.createElement("div");
    host.appendChild(target);
    this.ready = loadApi().then(
      (YT) =>
        new Promise<void>((resolve) => {
          this.player = new YT.Player(target, {
            width: "100%",
            height: "100%",
            playerVars: {
              autoplay: 1,
              controls: 0,
              disablekb: 1,
              fs: 0,
              iv_load_policy: 3,
              playsinline: 1,
              rel: 0,
              origin: window.location.origin,
            },
            events: {
              onReady: () => {
                this.applyVolume();
                resolve();
              },
              onStateChange: (e: any) => {
                const S = YT.PlayerState;
                if (e.data === S.PLAYING) this.listener("playing");
                else if (e.data === S.BUFFERING) this.listener("buffering");
                else if (e.data === S.PAUSED) this.listener("paused");
                else if (e.data === S.ENDED) this.listener("ended");
              },
              onError: () => this.listener("error"),
            },
          });
        }),
    );
    this.ready.catch(() => this.listener("error"));
  }

  private applyVolume() {
    if (!this.player?.setVolume) return;
    this.player.setVolume(this.volume);
    if (this.muted) this.player.mute();
    else this.player.unMute();
  }

  async play(videoId: string) {
    if (!this.ready) throw new Error("YouTube player is not attached");
    await this.ready;
    // Loading again (rather than resuming) jumps a live stream back to "live".
    this.player.loadVideoById(videoId);
    this.applyVolume();
  }

  pause() {
    this.player?.pauseVideo?.();
  }

  stop() {
    this.player?.stopVideo?.();
  }

  setVolume(volume: number, muted: boolean) {
    this.volume = Math.round(volume * 100);
    this.muted = muted;
    this.applyVolume();
  }
}

export const ytEngine = new YouTubeEngine();
