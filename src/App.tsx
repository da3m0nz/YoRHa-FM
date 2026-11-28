import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { STATIONS, type Station } from "./stations";
import { DICTS, I18nContext, type Lang, type TKey } from "./i18n";
import { useLocalState } from "./useLocalState";
import { usePlayer } from "./usePlayer";
import { useNowPlaying } from "./useNowPlaying";
import { trackKey, type Track } from "./metadata";
import { setMiniWindow } from "./platform";
import { TitleBar } from "./components/TitleBar";
import { StationList } from "./components/StationList";
import { NowPlayingPanel } from "./components/NowPlayingPanel";
import { TrackPanel, type LikedTrack } from "./components/TrackPanel";
import { MiniPlayer } from "./components/MiniPlayer";

type SeenTrack = Track & { station: string };

export default function App() {
  const [lang, setLang] = useLocalState<Lang>("yorha.lang", "en");
  const [volume, setVolume] = useLocalState("yorha.volume", 0.8);
  const [muted, setMuted] = useLocalState("yorha.muted", false);
  const [favorites, setFavorites] = useLocalState<string[]>("yorha.favorites", []);
  const [liked, setLiked] = useLocalState<LikedTrack[]>("yorha.liked", []);
  const [lastStationId, setLastStationId] = useLocalState<string | null>("yorha.lastStation", null);
  const [mini, setMini] = useState(false);
  const [seen, setSeen] = useState<SeenTrack[]>([]);

  const station = useMemo(() => STATIONS.find((s) => s.id === lastStationId) ?? null, [lastStationId]);
  const player = usePlayer(volume, muted);
  const np = useNowPlaying(station);
  const track = np?.track ?? null;

  const i18n = useMemo(() => ({ lang, t: (k: TKey) => DICTS[lang][k] }), [lang]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
  }, [lang]);

  // Keep a local log of tracks heard this session (for stations whose API has no history).
  useEffect(() => {
    if (!track || !station) return;
    setSeen((prev) =>
      trackKey(prev[0]) === trackKey(track) ? prev : [{ ...track, station: station.name, playedAt: track.playedAt ?? Date.now() }, ...prev].slice(0, 50),
    );
  }, [track, station]);

  const history = useMemo(() => {
    const source = np?.history.length ? np.history : seen;
    return source.filter((tr) => trackKey(tr) !== trackKey(track)).slice(0, 30);
  }, [np, seen, track]);

  const selectStation = useCallback(
    (s: Station) => {
      setLastStationId(s.id);
      player.play(s);
    },
    [player, setLastStationId],
  );

  const step = useCallback(
    (dir: 1 | -1) => {
      const idx = station ? STATIONS.findIndex((s) => s.id === station.id) : -1;
      const next = STATIONS[(idx + dir + STATIONS.length) % STATIONS.length];
      selectStation(next);
    },
    [station, selectStation],
  );

  const toggle = useCallback(() => {
    if (station) player.toggle(station);
    else selectStation(STATIONS[0]);
  }, [player, station, selectStation]);

  const isLiked = !!track && liked.some((l) => trackKey(l) === trackKey(track));
  const toggleLike = useCallback(() => {
    if (!track || !station) return;
    setLiked((prev) =>
      prev.some((l) => trackKey(l) === trackKey(track))
        ? prev.filter((l) => trackKey(l) !== trackKey(track))
        : [{ ...track, station: station.name, likedAt: Date.now() }, ...prev],
    );
  }, [track, station, setLiked]);

  const toggleMini = useCallback(async () => {
    const next = !mini;
    setMini(next);
    await setMiniWindow(next);
  }, [mini]);

  // OS media controls (media keys, Now Playing widget, Windows media flyout).
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    ms.metadata = station
      ? new MediaMetadata({
          title: track?.title || station.name,
          artist: track?.artist || station.network,
          album: track?.album || `${station.name} · YoRHa FM`,
          artwork: track?.art ? [{ src: track.art, sizes: "512x512" }] : [],
        })
      : null;
    ms.playbackState = player.isActive ? "playing" : station ? "paused" : "none";
  }, [station, track, player.isActive]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ["play", () => station && player.play(station)],
      ["pause", () => player.stop()],
      ["stop", () => player.stop()],
      ["nexttrack", () => step(1)],
      ["previoustrack", () => step(-1)],
    ];
    for (const [action, handler] of handlers) {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        /* unsupported action */
      }
    }
  }, [station, player, step]);

  // Keyboard shortcuts.
  const keyState = useRef({ toggle, step, toggleMini, setVolume, setMuted });
  keyState.current = { toggle, step, toggleMini, setVolume, setMuted };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = keyState.current;
      const rtl = document.documentElement.dir === "rtl";
      switch (e.key) {
        case " ":
          if (el?.tagName === "BUTTON") return;
          e.preventDefault();
          k.toggle();
          break;
        case "ArrowRight":
          k.step(rtl ? -1 : 1);
          break;
        case "ArrowLeft":
          k.step(rtl ? 1 : -1);
          break;
        case "ArrowUp":
          e.preventDefault();
          k.setMuted(false);
          k.setVolume((v) => Math.min(1, Math.round((v + 0.05) * 100) / 100));
          break;
        case "ArrowDown":
          e.preventDefault();
          k.setVolume((v) => Math.max(0, Math.round((v - 0.05) * 100) / 100));
          break;
        case "m":
          k.setMuted((m) => !m);
          break;
        case "M":
          k.toggleMini();
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const bgStyle = station ? ({ "--c1": station.colors[0], "--c2": station.colors[1] } as React.CSSProperties) : undefined;

  return (
    <I18nContext.Provider value={i18n}>
      <div className={`app ${mini ? "is-mini" : ""} ${player.status === "playing" ? "is-playing" : ""}`} style={bgStyle}>
        <div className="backdrop" aria-hidden>
          <div className="blob blob-a" />
          <div className="blob blob-b" />
          <div className="grid" />
        </div>
        {mini ? (
          <MiniPlayer
            station={station}
            np={np}
            status={player.status}
            active={player.isActive}
            onToggle={toggle}
            onPrev={() => step(-1)}
            onNext={() => step(1)}
            onExpand={toggleMini}
          />
        ) : (
          <>
            <TitleBar onToggleLang={() => setLang(lang === "en" ? "fa" : "en")} onMini={toggleMini} />
            <main className="layout">
              <StationList
                stations={STATIONS}
                currentId={station?.id ?? null}
                playing={player.status === "playing"}
                favorites={favorites}
                onSelect={selectStation}
                onToggleFavorite={(id) => setFavorites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]))}
              />
              <div className="content">
                <NowPlayingPanel
                  station={station}
                  np={np}
                  status={player.status}
                  active={player.isActive}
                  volume={volume}
                  muted={muted}
                  liked={isLiked}
                  onToggle={toggle}
                  onPrev={() => step(-1)}
                  onNext={() => step(1)}
                  onVolume={(v) => {
                    setVolume(v);
                    if (v > 0) setMuted(false);
                  }}
                  onMute={() => setMuted((m) => !m)}
                  onLike={toggleLike}
                />
                <TrackPanel
                  history={history}
                  next={np?.next}
                  liked={liked}
                  onUnlike={(t) => setLiked((prev) => prev.filter((l) => !(trackKey(l) === trackKey(t) && l.likedAt === t.likedAt)))}
                />
              </div>
            </main>
            <footer className="statusbar">{i18n.t("shortcuts")}</footer>
          </>
        )}
      </div>
    </I18nContext.Provider>
  );
}
