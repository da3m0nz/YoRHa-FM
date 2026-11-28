import { useEffect, useState } from "react";
import type { NowPlaying, Track } from "../metadata";
import type { Station } from "../stations";
import type { PlayerStatus } from "../usePlayer";
import { useI18n } from "../i18n";
import { openExternal } from "../platform";
import { StationArt } from "./StationArt";
import { Visualizer } from "./Visualizer";
import { Controls } from "./Controls";
import { ExternalIcon, HeartIcon, RadioIcon } from "./Icons";

interface Props {
  station: Station | null;
  np: NowPlaying | null;
  status: PlayerStatus;
  active: boolean;
  volume: number;
  muted: boolean;
  liked: boolean;
  onToggle: () => void;
  onPrev: () => void;
  onNext: () => void;
  onVolume: (v: number) => void;
  onMute: () => void;
  onLike: () => void;
}

const fmtTime = (s: number) => {
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
};

export const searchLinks = (track: Track) => {
  const q = encodeURIComponent([track.artist, track.title].filter(Boolean).join(" "));
  return [
    { name: "Spotify", url: `https://open.spotify.com/search/${q}` },
    { name: "YouTube Music", url: `https://music.youtube.com/search?q=${q}` },
    { name: "Apple Music", url: `https://music.apple.com/search?term=${q}` },
  ];
};

function useProgress(np: NowPlaying | null) {
  const [now, setNow] = useState(Date.now());
  const has = np?.elapsed !== undefined && !!np?.duration;
  useEffect(() => {
    if (!has) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [has]);
  if (!np || !has) return null;
  const elapsed = Math.min(np.duration!, np.elapsed! + (now - np.fetchedAt) / 1000);
  return { elapsed, duration: np.duration!, pct: (elapsed / np.duration!) * 100 };
}

export function NowPlayingPanel(p: Props) {
  const { t, lang } = useI18n();
  const progress = useProgress(p.np);

  if (!p.station) {
    return (
      <section className="hero glass hero-empty">
        <div className="empty-orb" aria-hidden>
          <RadioIcon width={44} height={44} />
        </div>
        <h2>{t("pickStation")}</h2>
        <p>{t("pickStationHint")}</p>
      </section>
    );
  }

  const s = p.station;
  const track = p.np?.track ?? null;
  const statusLine =
    p.status === "loading"
      ? t("connecting")
      : p.status === "retrying"
        ? t("streamError")
        : p.status === "error"
          ? t("streamFailed")
          : null;

  return (
    <section className="hero glass" style={{ "--c1": s.colors[0], "--c2": s.colors[1] } as React.CSSProperties}>
      <div className="hero-main">
        <StationArt station={s} image={track?.art} size="lg" spinning={p.status === "playing"} />
        <div className="hero-info">
          <div className="on-air">
            <span className={`live-dot ${p.status === "playing" ? "is-on" : ""}`} />
            <span>{p.status === "playing" ? t("onAir") : t("live")}</span>
            <span className="sep">/</span>
            <span className="on-air-station">{s.name}</span>
            <span className="sep">·</span>
            <span className="on-air-network">{s.network}</span>
          </div>
          <h1 className="track-title" dir="auto" title={track?.title}>
            {track?.title || t("unknownTrack")}
          </h1>
          <div className="track-artist" dir="auto">
            {track ? track.artist || "—" : t("unknownArtist")}
          </div>
          {track?.album && (
            <div className="track-album" dir="auto">
              {track.album}
            </div>
          )}
          {statusLine && <div className={`status-line ${p.status === "error" ? "is-error" : ""}`}>{statusLine}</div>}

          {progress && (
            <div className="progress" dir="ltr">
              <span>{fmtTime(progress.elapsed)}</span>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${progress.pct}%` }} />
              </div>
              <span>{fmtTime(progress.duration)}</span>
            </div>
          )}

          <div className="hero-actions">
            {track && (
              <button
                className={`chip-btn like ${p.liked ? "is-on" : ""}`}
                onClick={p.onLike}
                aria-pressed={p.liked}
                title={p.liked ? t("unlike") : t("like")}
              >
                <HeartIcon filled={p.liked} width={15} height={15} />
                <span>{p.liked ? t("liked") : t("like")}</span>
              </button>
            )}
            {track &&
              searchLinks(track).map((l) => (
                <button key={l.name} className="chip-btn ghost" onClick={() => openExternal(l.url)} title={`${t("findOn")} ${l.name}`}>
                  <span>{l.name}</span>
                  <ExternalIcon width={13} height={13} />
                </button>
              ))}
            <button className="chip-btn ghost" onClick={() => openExternal(s.homepage)}>
              <span>{t("visitStation")}</span>
              <ExternalIcon width={13} height={13} />
            </button>
          </div>
        </div>
      </div>

      <Visualizer active={p.status === "playing"} colors={s.colors} />

      <div className="hero-footer">
        <Controls
          status={p.status}
          active={p.active}
          volume={p.volume}
          muted={p.muted}
          onToggle={p.onToggle}
          onPrev={p.onPrev}
          onNext={p.onNext}
          onVolume={p.onVolume}
          onMute={p.onMute}
        />
        {p.np?.listeners !== undefined && (
          <div className="listeners">
            <span className="listeners-num">{p.np.listeners.toLocaleString(lang === "fa" ? "fa-IR" : "en-US")}</span> {t("listeners")}
          </div>
        )}
      </div>
    </section>
  );
}
