import { useState } from "react";
import type { Track } from "../metadata";
import { timeAgo, useI18n } from "../i18n";
import { openExternal } from "../platform";
import { searchLinks } from "./NowPlayingPanel";
import { HeartIcon } from "./Icons";

export type LikedTrack = Track & { station: string; likedAt: number };

interface Props {
  history: (Track & { station?: string })[];
  next?: Track | null;
  liked: LikedTrack[];
  onUnlike: (t: LikedTrack) => void;
}

function Row({ track, sub, action }: { track: Track; sub?: string; action?: React.ReactNode }) {
  return (
    <li className="track-row">
      <div className="track-thumb">{track.art ? <img src={track.art} alt="" referrerPolicy="no-referrer" /> : <span>♪</span>}</div>
      <button className="track-row-text" onClick={() => openExternal(searchLinks(track)[0].url)} title={`${track.artist} — ${track.title}`}>
        <span className="track-row-title" dir="auto">
          {track.title}
        </span>
        <span className="track-row-artist" dir="auto">
          {track.artist}
        </span>
      </button>
      {sub && <span className="track-row-sub">{sub}</span>}
      {action}
    </li>
  );
}

export function TrackPanel({ history, next, liked, onUnlike }: Props) {
  const { t, lang } = useI18n();
  const [tab, setTab] = useState<"history" | "liked">("history");
  return (
    <section className="track-panel glass">
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "history"} className={tab === "history" ? "is-active" : ""} onClick={() => setTab("history")}>
          {t("recentlyPlayed")}
        </button>
        <button role="tab" aria-selected={tab === "liked"} className={tab === "liked" ? "is-active" : ""} onClick={() => setTab("liked")}>
          {t("liked")}
          {liked.length > 0 && <span className="badge">{liked.length}</span>}
        </button>
      </div>
      {tab === "history" ? (
        <ul className="track-list">
          {next && (
            <>
              <li className="list-label">{t("upNext")}</li>
              <Row track={next} />
              <li className="list-label">{t("recentlyPlayed")}</li>
            </>
          )}
          {history.map((tr, i) => (
            <Row key={`${tr.title}-${tr.playedAt ?? i}`} track={tr} sub={tr.playedAt ? timeAgo(tr.playedAt, t, lang) : tr.station} />
          ))}
          {history.length === 0 && <li className="empty">{t("nothingYet")}</li>}
        </ul>
      ) : (
        <ul className="track-list">
          {liked.map((tr) => (
            <Row
              key={`${tr.title}-${tr.likedAt}`}
              track={tr}
              sub={tr.station}
              action={
                <button className="icon-btn liked-btn" onClick={() => onUnlike(tr)} aria-label={t("unlike")} title={t("unlike")}>
                  <HeartIcon filled width={15} height={15} />
                </button>
              }
            />
          ))}
          {liked.length === 0 && <li className="empty">{t("noLiked")}</li>}
        </ul>
      )}
    </section>
  );
}
