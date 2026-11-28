import type { NowPlaying } from "../metadata";
import type { Station } from "../stations";
import type { PlayerStatus } from "../usePlayer";
import { useI18n } from "../i18n";
import { isMac } from "../platform";
import { StationArt } from "./StationArt";
import { Controls } from "./Controls";
import { ExpandIcon } from "./Icons";

interface Props {
  station: Station | null;
  np: NowPlaying | null;
  status: PlayerStatus;
  active: boolean;
  onToggle: () => void;
  onPrev: () => void;
  onNext: () => void;
  onExpand: () => void;
}

export function MiniPlayer(p: Props) {
  const { t } = useI18n();
  const track = p.np?.track;
  const style = p.station ? ({ "--c1": p.station.colors[0], "--c2": p.station.colors[1] } as React.CSSProperties) : undefined;
  return (
    <div className={`mini glass ${isMac ? "is-mac" : ""}`} style={style} data-tauri-drag-region>
      {p.station && <StationArt station={p.station} image={track?.art} size="sm" spinning={p.status === "playing"} />}
      <div className="mini-text" data-tauri-drag-region>
        <div className="mini-title" dir="auto" data-tauri-drag-region>
          {p.station ? track?.title || t("unknownTrack") : t("pickStation")}
        </div>
        <div className="mini-sub" dir="auto" data-tauri-drag-region>
          {track?.artist ? `${track.artist} · ` : ""}
          {p.station?.name}
        </div>
      </div>
      <Controls compact status={p.status} active={p.active} volume={1} muted={false} onToggle={p.onToggle} onPrev={p.onPrev} onNext={p.onNext} onVolume={() => {}} onMute={() => {}} />
      <button className="icon-btn" onClick={p.onExpand} aria-label={t("exitMini")} title={`${t("exitMini")} (Shift+M)`}>
        <ExpandIcon width={16} height={16} />
      </button>
    </div>
  );
}
