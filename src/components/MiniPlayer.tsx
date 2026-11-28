import type { NowPlaying } from "../metadata";
import type { Station } from "../stations";
import type { PlayerStatus } from "../usePlayer";
import { useI18n } from "../i18n";
import { cn } from "../cn";
import { useProgress } from "../useProgress";
import { StationArt } from "./StationArt";
import { Transport, iconButton } from "./Controls";
import { ExpandIcon, HeartIcon, TimerIcon } from "./Icons";

interface Props {
  station: Station | null;
  np: NowPlaying | null;
  artSrc?: string;
  showVideo: boolean;
  status: PlayerStatus;
  active: boolean;
  liked: boolean;
  timer?: string;
  onLike: () => void;
  onToggle: () => void;
  onPrev: () => void;
  onNext: () => void;
  onExpand: () => void;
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
    <div className="glass relative flex h-full w-full flex-col overflow-hidden rounded-none border-0" data-tauri-drag-region>
      <div className="flex min-h-0 min-w-0 flex-1 items-center gap-3 ps-3 pe-2" data-tauri-drag-region>
        {p.station &&
          (p.showVideo ? (
            <div data-yt-slot className="aspect-video h-[72px] shrink-0 rounded-lg bg-black shadow-md" />
          ) : (
            <StationArt station={p.station} src={p.artSrc} size="sm" className="sheen size-[76px] rounded-xl shadow-md shadow-stone-900/20" />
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
          <span className="mx-1 h-6 w-px bg-stone-900/10 dark:bg-white/15" aria-hidden />
          <button className={cn(iconButton, "size-8")} onClick={p.onExpand} aria-label={t("exitMini")} title={`${t("exitMini")} (Shift+M)`}>
            <ExpandIcon width={15} height={15} />
          </button>
        </div>
      </div>

      {/* Track progress along the bottom edge, when the station reports track length. */}
      <div className="h-[3px] shrink-0 bg-stone-900/10 dark:bg-white/10" aria-hidden>
        {progress && <div className="h-full origin-left bg-accent rtl:origin-right" style={{ transform: `scaleX(${progress.pct / 100})` }} />}
      </div>
    </div>
  );
}
