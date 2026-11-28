import type { NowPlaying } from "../metadata";
import type { Station } from "../stations";
import type { PlayerStatus } from "../usePlayer";
import { useI18n } from "../i18n";
import { isMac } from "../platform";
import { cn } from "../cn";
import { StationArt } from "./StationArt";
import { Transport, iconButton } from "./Controls";
import { ExpandIcon } from "./Icons";

interface Props {
  station: Station | null;
  np: NowPlaying | null;
  artSrc?: string;
  showVideo: boolean;
  status: PlayerStatus;
  active: boolean;
  onToggle: () => void;
  onPrev: () => void;
  onNext: () => void;
  onExpand: () => void;
  timer?: string;
}

export function MiniPlayer(p: Props) {
  const { t } = useI18n();
  const track = p.np?.track;
  return (
    <div className={cn("glass flex h-full items-center gap-3 px-3", isMac && "pt-5")} data-tauri-drag-region>
      {p.station &&
        (p.showVideo ? (
          <div data-yt-slot className="aspect-video w-24 shrink-0 rounded-lg bg-black shadow-md" />
        ) : (
          <StationArt station={p.station} src={p.artSrc} size="sm" className="sheen size-14 rounded-xl shadow-md" />
        ))}
      <div className="min-w-0 flex-1" data-tauri-drag-region>
        <p className="truncate font-serif text-base font-medium rtl:text-right" dir="auto" data-tauri-drag-region>
          {p.station ? track?.title || t("unknownTrack") : t("pickStation")}
        </p>
        <p className="truncate text-sm text-stone-500 rtl:text-right dark:text-stone-400" dir="auto" data-tauri-drag-region>
          {p.timer && <span className="me-2 font-medium text-accent tabular-nums">{p.timer}</span>}
          {track?.artist || p.station?.name}
        </p>
      </div>
      <Transport compact status={p.status} active={p.active} onToggle={p.onToggle} onPrev={p.onPrev} onNext={p.onNext} />
      <button className={iconButton} onClick={p.onExpand} aria-label={t("exitMini")} title={`${t("exitMini")} (Shift+M)`}>
        <ExpandIcon width={16} height={16} />
      </button>
    </div>
  );
}
