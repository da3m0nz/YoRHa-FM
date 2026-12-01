import { Slider } from "@base-ui/react/slider";
import type { NowPlaying } from "../metadata";
import type { Station } from "../stations";
import type { PlayerStatus } from "../usePlayer";
import { useI18n } from "../i18n";
import { cn } from "../cn";
import { useProgress } from "../useProgress";
import { StationArt } from "./StationArt";
import { Transport, Volume, iconButton, useWheelVolume } from "./Controls";
import { ExpandIcon, HeartIcon, TimerIcon, VolumeIcon } from "./Icons";

interface Props {
  station: Station | null;
  np: NowPlaying | null;
  artSrc?: string;
  showVideo: boolean;
  status: PlayerStatus;
  active: boolean;
  liked: boolean;
  timer?: string;
  /** 0–1: the opacity setting while shown, 0 while auto-hidden. */
  opacity: number;
  onLike: () => void;
  onToggle: () => void;
  onPrev: () => void;
  onNext: () => void;
  onExpand: () => void;
  onClose?: () => void;
  volume: number;
  muted: boolean;
  onVolume: (v: number) => void;
  onMute: () => void;
}

/**
 * Narrow mini player: the speaker button (click to mute, scroll to change the
 * volume). Pointing at it, or focusing it, slides out a small volume slider
 * over the controls beside it, so the strip stays uncluttered.
 */
function VolumeButtonOnly({ volume, muted, onVolume, onMute }: { volume: number; muted: boolean; onVolume: (v: number) => void; onMute: () => void }) {
  const { t, num } = useI18n();
  const ref = useWheelVolume(volume, muted, onVolume);
  const level = muted ? 0 : volume;
  const pct = Math.round(level * 100);
  return (
    <div ref={ref} className="group/vol relative">
      <div
        className={cn(
          "pointer-events-none absolute end-full top-1/2 z-10 -translate-y-1/2 pe-1 opacity-0 transition-[opacity,scale] duration-150 ease-out scale-95",
          "group-hover/vol:pointer-events-auto group-hover/vol:scale-100 group-hover/vol:opacity-100 group-focus-within/vol:pointer-events-auto group-focus-within/vol:scale-100 group-focus-within/vol:opacity-100",
        )}
      >
        <div className="flex h-8 items-center gap-2 rounded-full border border-[var(--glass-border)] bg-paper px-3 shadow-md" dir="ltr">
          <Slider.Root value={pct} onValueChange={(v) => onVolume((v as number) / 100)} min={0} max={100}>
            <Slider.Control className="flex w-20 touch-none items-center py-2 select-none">
              <Slider.Track className="h-1 w-full rounded-full bg-stone-900/15 select-none dark:bg-white/20">
                <Slider.Indicator className="rounded-full bg-accent select-none" />
                <Slider.Thumb
                  aria-label={t("volume")}
                  className="size-3 rounded-full bg-white shadow-md ring-1 ring-black/10 select-none has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
                />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
          <span className="w-7 text-end text-xs text-stone-500 tabular-nums dark:text-stone-400">{num(pct)}</span>
        </div>
      </div>
      <button className={cn(iconButton, "size-8")} onClick={onMute} aria-label={muted ? t("unmute") : t("mute")} title={`${muted ? t("unmute") : t("mute")} · ${pct}%`}>
        <VolumeIcon level={level} width={16} height={16} />
      </button>
    </div>
  );
}

/**
 * Compact always-on-top player. No window buttons: the whole strip drags the
 * window, and the single expand button (after the controls) returns to the full player.
 */
export function MiniPlayer(p: Props) {
  const { t } = useI18n();
  const track = p.np?.track;
  const progress = useProgress(p.np);
  const playing = p.status === "playing";

  return (
    <div
      className="@container relative flex h-full w-full flex-col overflow-hidden rounded-[14px] border border-[var(--glass-border)] bg-paper transition-opacity duration-500 ease-out"
      style={{ opacity: p.opacity }}
      data-tauri-drag-region
    >
      {/* Soft blurred copy of the cover behind everything, like the full window. */}
      {p.artSrc && (
        <img src={p.artSrc} alt="" aria-hidden className="pointer-events-none absolute -inset-1/4 size-[150%] max-w-none object-cover opacity-35 blur-3xl saturate-150 dark:opacity-25" />
      )}
      <div className="relative flex min-h-0 min-w-0 flex-1 items-center gap-3 ps-3 pe-2" data-tauri-drag-region>
        {p.station &&
          (p.showVideo ? (
            <div data-yt-slot className="aspect-video h-[calc(100dvh-36px)] max-h-36 min-h-14 shrink-0 rounded-lg bg-black shadow-md" />
          ) : (
            <StationArt station={p.station} src={p.artSrc} size="sm" className="sheen aspect-square h-[calc(100dvh-30px)] max-h-40 min-h-14 w-auto rounded-xl shadow-md shadow-stone-900/20" />
          ))}

        <div className="flex min-w-0 flex-1 flex-col gap-0.5" data-tauri-drag-region>
          <p className="truncate text-[15px] leading-tight font-semibold rtl:text-right" dir="auto" title={track?.title} data-tauri-drag-region>
            {p.station ? track?.title || t("unknownTrack") : t("pickStation")}
          </p>
          <p className="truncate text-sm text-stone-600 rtl:text-right dark:text-stone-300" dir="auto" data-tauri-drag-region>
            {track?.artist || p.station?.network || "—"}
          </p>
          <div className="mt-0.5 flex min-w-0 items-center gap-2 text-xs text-stone-500 dark:text-stone-400" data-tauri-drag-region>
            {p.station && (
              <span className="flex min-w-0 items-center gap-1.5" data-tauri-drag-region>
                <span className={cn("size-1.5 shrink-0 rounded-full", playing ? "bg-red-500" : "bg-stone-400")} aria-hidden />
                <span className="truncate">{p.station.name}</span>
              </span>
            )}
            {p.timer && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent/15 px-1.5 py-px font-semibold text-accent tabular-nums" dir="ltr">
                <TimerIcon width={11} height={11} />
                {p.timer}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          {track && (
            <button
              className={cn(iconButton, "size-8", p.liked && "text-accent hover:text-accent dark:text-accent dark:hover:text-accent")}
              onClick={p.onLike}
              aria-pressed={p.liked}
              aria-label={p.liked ? t("unlike") : t("like")}
              title={p.liked ? t("unlike") : t("like")}
            >
              <HeartIcon filled={p.liked} width={16} height={16} />
            </button>
          )}
          <Transport compact status={p.status} active={p.active} onToggle={p.onToggle} onPrev={p.onPrev} onNext={p.onNext} />
          {/* Volume: the slider shows when there's room; the button (mute, scroll to adjust) always. */}
          <div className="ms-0.5 hidden @min-[600px]:block">
            <Volume compact volume={p.volume} muted={p.muted} onVolume={p.onVolume} onMute={p.onMute} />
          </div>
          <div className="@min-[600px]:hidden">
            <VolumeButtonOnly volume={p.volume} muted={p.muted} onVolume={p.onVolume} onMute={p.onMute} />
          </div>
          <span className="mx-1 h-6 w-px bg-stone-900/10 dark:bg-white/15" aria-hidden />
          <button className={cn(iconButton, "size-8")} onClick={p.onExpand} aria-label={t("exitMini")} title={`${t("exitMini")} (Shift+M)`}>
            <ExpandIcon width={15} height={15} />
          </button>
        </div>
      </div>

      {/* Track progress along the bottom edge, when the station reports track length. */}
      <div className="relative h-[3px] shrink-0 bg-stone-900/10 dark:bg-white/10" aria-hidden>
        {progress && p.active && <div className="h-full origin-left bg-accent rtl:origin-right" style={{ transform: `scaleX(${progress.pct / 100})` }} />}
      </div>
    </div>
  );
}
