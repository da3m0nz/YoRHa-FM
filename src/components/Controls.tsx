import { useI18n } from "../i18n";
import type { PlayerStatus } from "../usePlayer";
import { NextIcon, PauseIcon, PlayIcon, PrevIcon, VolumeIcon } from "./Icons";

interface Props {
  status: PlayerStatus;
  active: boolean;
  volume: number;
  muted: boolean;
  compact?: boolean;
  onToggle: () => void;
  onPrev: () => void;
  onNext: () => void;
  onVolume: (v: number) => void;
  onMute: () => void;
}

export function Controls(p: Props) {
  const { t } = useI18n();
  const loading = p.status === "loading" || p.status === "retrying";
  const level = p.muted ? 0 : p.volume;
  return (
    <div className={`controls ${p.compact ? "is-compact" : ""}`}>
      <div className="transport" dir="ltr">
        <button className="icon-btn" onClick={p.onPrev} aria-label={t("prevStation")} title={t("prevStation")}>
          <PrevIcon />
        </button>
        <button
          className={`play-btn ${loading ? "is-loading" : ""}`}
          onClick={p.onToggle}
          aria-label={p.active ? t("pause") : t("play")}
          title={p.active ? t("pause") : t("play")}
        >
          {p.active ? <PauseIcon width={p.compact ? 18 : 24} height={p.compact ? 18 : 24} /> : <PlayIcon width={p.compact ? 18 : 24} height={p.compact ? 18 : 24} />}
        </button>
        <button className="icon-btn" onClick={p.onNext} aria-label={t("nextStation")} title={t("nextStation")}>
          <NextIcon />
        </button>
      </div>
      {!p.compact && (
        <div className="volume" dir="ltr">
          <button className="icon-btn" onClick={p.onMute} aria-label={p.muted ? t("unmute") : t("mute")} title={p.muted ? t("unmute") : t("mute")}>
            <VolumeIcon level={level} />
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={level}
            aria-label={t("volume")}
            style={{ "--fill": `${level * 100}%` } as React.CSSProperties}
            onChange={(e) => p.onVolume(Number(e.target.value))}
          />
        </div>
      )}
    </div>
  );
}
