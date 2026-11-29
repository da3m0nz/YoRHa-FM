import { useEffect, useRef } from "react";
import { Slider } from "@base-ui/react/slider";
import { Ltr } from "./Ltr";
import { useI18n } from "../i18n";
import type { PlayerStatus } from "../usePlayer";
import { cn } from "../cn";
import { NextIcon, PauseIcon, PlayIcon, PrevIcon, VolumeIcon } from "./Icons";

export const iconButton =
  "inline-flex size-9 items-center justify-center rounded-full text-stone-600 transition-transform duration-150 ease-out hover:scale-110 data-popup-open:scale-110 hover:bg-stone-900/5 hover:text-stone-900 active:scale-95 focus-visible:outline-2 focus-visible:outline-accent dark:text-stone-300 dark:hover:bg-white/10 dark:hover:text-white";

interface TransportProps {
  status: PlayerStatus;
  active: boolean;
  compact?: boolean;
  onToggle: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export function Transport(p: TransportProps) {
  const { t } = useI18n();
  const loading = p.status === "loading" || p.status === "retrying";
  const label = p.active ? t("pause") : t("play");
  const iconSize = p.compact ? 18 : 22;
  return (
    <div className="flex items-center gap-2" dir="ltr">
      <button className={iconButton} onClick={p.onPrev} aria-label={t("prevStation")} title={t("prevStation")}>
        <PrevIcon />
      </button>
      <button
        className={cn(
          "relative inline-flex items-center justify-center rounded-full bg-ink text-paper shadow-lg shadow-stone-900/20 transition-transform duration-150 ease-out hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          p.compact ? "size-10" : "size-12",
        )}
        onClick={p.onToggle}
        aria-label={label}
        title={label}
        aria-busy={loading}
      >
        {p.active ? <PauseIcon width={iconSize} height={iconSize} /> : <PlayIcon width={iconSize} height={iconSize} />}
        {loading && (
          <span className="absolute -inset-1 animate-spin rounded-full border-2 border-transparent border-t-accent" aria-hidden />
        )}
      </button>
      <button className={iconButton} onClick={p.onNext} aria-label={t("nextStation")} title={t("nextStation")}>
        <NextIcon />
      </button>
    </div>
  );
}

interface VolumeProps {
  volume: number;
  muted: boolean;
  onVolume: (v: number) => void;
  onMute: () => void;
  /** Smaller button and slider (mini player). */
  compact?: boolean;
}

/** Scrolling over the volume control turns the volume up or down. */
export function useWheelVolume(volume: number, muted: boolean, onVolume: (v: number) => void) {
  const ref = useRef<HTMLDivElement>(null);
  const state = useRef({ volume, muted, onVolume, acc: 0 });
  state.current = { ...state.current, volume, muted, onVolume };
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const st = state.current;
      // Trackpads send many small deltas; step 5% per notch-sized amount.
      st.acc += Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? -e.deltaY : e.deltaX;
      const steps = Math.trunc(st.acc / 40);
      if (!steps) return;
      st.acc -= steps * 40;
      const base = st.muted ? 0 : st.volume;
      st.onVolume(Math.min(1, Math.max(0, Math.round((base + steps * 0.05) * 100) / 100)));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);
  return ref;
}

export function Volume({ volume, muted, onVolume, onMute, compact }: VolumeProps) {
  const { t } = useI18n();
  const level = muted ? 0 : volume;
  const wheelRef = useWheelVolume(volume, muted, onVolume);
  return (
    <div ref={wheelRef} className={cn("flex items-center", compact ? "gap-0.5" : "gap-1")} dir="ltr">
      <button className={cn(iconButton, compact && "size-8")} onClick={onMute} aria-label={muted ? t("unmute") : t("mute")} title={muted ? t("unmute") : t("mute")}>
        <VolumeIcon level={level} width={compact ? 16 : 18} height={compact ? 16 : 18} />
      </button>
      <Ltr>
        <Slider.Root value={Math.round(level * 100)} onValueChange={(v) => onVolume((v as number) / 100)} min={0} max={100}>
          <Slider.Control className={cn("flex touch-none items-center py-3 select-none", compact ? "w-16" : "w-28")}>
            <Slider.Track className="h-1 w-full rounded-full bg-stone-900/15 select-none dark:bg-white/20">
              <Slider.Indicator className="rounded-full bg-accent select-none" />
              <Slider.Thumb
                aria-label={t("volume")}
                className="size-3.5 rounded-full bg-white shadow-md ring-1 ring-black/10 transition-transform duration-150 ease-out select-none hover:scale-125 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
              />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      </Ltr>
    </div>
  );
}
