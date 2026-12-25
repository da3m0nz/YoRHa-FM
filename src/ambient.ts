/**
 * Ambient sounds, played through plain <audio> elements (the same playback
 * path as the radio). Every sound is a file in public/sounds; credits are in
 * public/sounds/CREDITS.md.
 *
 * A file can't loop without a tiny gap or click, so each sound uses two
 * elements and cross-fades from one to the other shortly before the end.
 */

export type AmbientId = "rain" | "waves" | "fire" | "keyboard" | "cafe" | "brown";
export const AMBIENT_IDS: AmbientId[] = ["rain", "waves", "fire", "keyboard", "cafe", "brown"];

const FILES: Record<AmbientId, string> = {
  rain: import.meta.env.BASE_URL + "sounds/rain.mp3",
  waves: import.meta.env.BASE_URL + "sounds/waves.mp3",
  fire: import.meta.env.BASE_URL + "sounds/fire.mp3",
  keyboard: import.meta.env.BASE_URL + "sounds/keyboard.mp3",
  cafe: import.meta.env.BASE_URL + "sounds/cafe.mp3",
  brown: import.meta.env.BASE_URL + "sounds/brown.mp3",
};

/** Seconds of overlap between the end of one pass and the start of the next. */
const CROSSFADE = 2;
/** Time to fade a sound in or out when its slider moves from or to zero. */
const FADE = 0.4;
const TICK_MS = 50;

class LoopTrack {
  private els: [HTMLAudioElement, HTMLAudioElement];
  private current = 0;
  private target = 0;
  private timer: number | undefined;
  private crossfadeStart: number | null = null;

  constructor(src: string) {
    const make = () => {
      const a = new Audio(src);
      a.preload = "auto";
      a.volume = 0;
      return a;
    };
    this.els = [make(), make()];
  }

  /** 0–1 slider level; uses a squared curve so the slider feels even. */
  setLevel(level: number) {
    this.target = Math.max(0, Math.min(1, level)) ** 2;
    if (this.target > 0) this.ensureRunning();
  }

  private ensureRunning() {
    if (this.timer !== undefined) return;
    const el = this.els[this.current];
    const begin = () => {
      // Start somewhere in the middle so the loop point isn't always heard first.
      if (Number.isFinite(el.duration) && el.duration > CROSSFADE * 3) {
        el.currentTime = Math.random() * (el.duration - CROSSFADE * 2);
      }
      el.play().catch(() => {});
    };
    if (el.readyState >= 1) begin();
    else el.addEventListener("loadedmetadata", begin, { once: true });
    this.timer = window.setInterval(() => this.tick(), TICK_MS);
  }

  private tick() {
    const cur = this.els[this.current];
    const next = this.els[1 - this.current];
    const step = (TICK_MS / 1000 / FADE) * Math.max(this.target, this.els[this.current].volume, 0.05);

    // Start the cross-fade shortly before the current pass ends.
    if (this.crossfadeStart === null && Number.isFinite(cur.duration) && cur.duration - cur.currentTime <= CROSSFADE && !cur.paused) {
      this.crossfadeStart = performance.now();
      next.currentTime = 0;
      next.volume = 0;
      next.play().catch(() => {});
    }

    if (this.crossfadeStart !== null) {
      const p = Math.min(1, (performance.now() - this.crossfadeStart) / (CROSSFADE * 1000));
      // Equal-power curves keep the loudness steady through the overlap.
      cur.volume = this.target * Math.cos((p * Math.PI) / 2);
      next.volume = this.target * Math.sin((p * Math.PI) / 2);
      if (p >= 1) {
        cur.pause();
        this.current = 1 - this.current;
        this.crossfadeStart = null;
      }
      return;
    }

    // Glide toward the slider's level.
    const v = cur.volume;
    if (Math.abs(v - this.target) <= step) cur.volume = this.target;
    else cur.volume = v + Math.sign(this.target - v) * step;

    if (this.target === 0 && cur.volume === 0) {
      cur.pause();
      next.pause();
      window.clearInterval(this.timer);
      this.timer = undefined;
    }
  }
}

class AmbientEngine {
  private tracks = new Map<AmbientId, LoopTrack>();

  setLevel(id: AmbientId, level: number) {
    let track = this.tracks.get(id);
    if (!track) {
      if (level <= 0) return;
      track = new LoopTrack(FILES[id]);
      this.tracks.set(id, track);
    }
    track.setLevel(level);
  }

  /** A soft two-note chime for focus-timer transitions. */
  chime(volume = 0.6) {
    const a = new Audio(import.meta.env.BASE_URL + "sounds/chime.mp3");
    a.volume = volume;
    a.play().catch(() => {});
  }
}

export const ambientEngine = new AmbientEngine();
