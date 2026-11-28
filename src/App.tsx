import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DirectionProvider } from "@base-ui/react/direction-provider";
import { STATIONS, type Station } from "./stations";
import { DICTS, I18nContext, localizeDigits, moodKey, type Lang, type TKey } from "./i18n";
import { useLocalState } from "./useLocalState";
import { usePlayer } from "./usePlayer";
import { useNowPlaying } from "./useNowPlaying";
import { useArtwork } from "./useArtwork";
import { accentVars, hexToRgb, isColorful } from "./color";
import { trackKey, type Track } from "./metadata";
import { setMiniWindow } from "./platform";
import { Sidebar, type Filter } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { NowPlaying } from "./components/NowPlaying";
import { Library, type LibraryTab, type LikedTrack } from "./components/Library";
import { MiniPlayer } from "./components/MiniPlayer";
import { Backdrop } from "./components/Backdrop";
import { YouTubeHost } from "./components/YouTubeHost";
import { AddStationDialog } from "./components/AddStationDialog";
import { RemoveStationDialog } from "./components/RemoveStationDialog";
import { useDesktopBridge } from "./useDesktopBridge";
import { FocusPanel } from "./components/FocusPanel";
import { usePomodoro, fmtClock, type Phase } from "./usePomodoro";
import { ambientEngine, AMBIENT_IDS, type AmbientId } from "./ambient";
import { MINI_OPACITY_MIN, notify } from "./platform";
import { useIntegrations } from "./useIntegrations";
import { SettingsDialog } from "./components/SettingsDialog";
import { QuickStrip } from "./components/QuickStrip";
import { useTheme } from "./useTheme";
import { cn } from "./cn";
import { useMiniAutoHide } from "./useMiniAutoHide";
import { transitionLanguage, transitionTheme } from "./transitions";
import { useSpotlight } from "./useSpotlight";

type SeenTrack = Track & { station: string };

export default function App() {
  const [lang, setLang] = useLocalState<Lang>("yorha.lang", "en");
  const { theme, setTheme, dark } = useTheme();
  const [volume, setVolume] = useLocalState("yorha.volume", 0.8);
  const [muted, setMuted] = useLocalState("yorha.muted", false);
  const [favorites, setFavorites] = useLocalState<string[]>("yorha.favorites", []);
  const [liked, setLiked] = useLocalState<LikedTrack[]>("yorha.liked", []);
  const [lastStationId, setLastStationId] = useLocalState<string | null>("yorha.lastStation", null);
  const [mini, setMini] = useState(false);
  const [seen, setSeen] = useState<SeenTrack[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<LibraryTab>("stations");
  const [customStations, setCustomStations] = useLocalState<Station[]>("yorha.customStations", []);
  const [addOpen, setAddOpen] = useState(false);
  const [removing, setRemoving] = useState<Station | null>(null);

  const allStations = useMemo(() => [...STATIONS, ...customStations], [customStations]);
  const station = useMemo(() => allStations.find((s) => s.id === lastStationId) ?? null, [allStations, lastStationId]);
  const [ambient, setAmbient] = useLocalState<Record<AmbientId, number>>(
    "yorha.ambient",
    Object.fromEntries(AMBIENT_IDS.map((id) => [id, 0])) as Record<AmbientId, number>,
  );

  // Pomodoro: chime + notification at each transition, and optionally pause the music for breaks.
  const pausedByTimer = useRef(false);
  const playerRef = useRef<ReturnType<typeof usePlayer> | null>(null);
  const stationRef = useRef<Station | null>(null);
  const breakActionRef = useRef<string>("lower");
  const onPhaseEnd = (finished: Phase, next: Phase) => {
    const t = DICTS[lang];
    ambientEngine.chime();
    if (finished === "focus") notify(t.notifyFocusDone, t.notifyFocusBody);
    else notify(t.notifyBreakDone, t.notifyBreakBody);
    const p = playerRef.current;
    if (breakActionRef.current !== "pause" || !p) return;
    if (next !== "focus" && p.isActive) {
      p.stop();
      pausedByTimer.current = true;
    } else if (next === "focus" && pausedByTimer.current && stationRef.current) {
      p.play(stationRef.current);
      pausedByTimer.current = false;
    }
  };
  const pomodoro = usePomodoro(onPhaseEnd);
  breakActionRef.current = pomodoro.settings.breakAction;
  const ducked = pomodoro.started && pomodoro.phase !== "focus" && pomodoro.settings.breakAction === "lower";

  const player = usePlayer(ducked ? volume * 0.3 : volume, muted);
  playerRef.current = player;
  stationRef.current = station;
  const np = useNowPlaying(station);
  const track = np?.track ?? null;
  const art = useArtwork(track?.art);
  useSpotlight();

  const i18n = useMemo(() => ({ lang, t: (k: TKey) => DICTS[lang][k], num: (v: string | number) => localizeDigits(v, lang) }), [lang]);
  const dir = lang === "fa" ? "rtl" : "ltr";

  // Layout effect: applied in the same commit so the language cross-fade captures it.
  useLayoutEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  // One accent per view: the cover's color when it has one, otherwise the station's.
  const accent = useMemo(() => {
    if (art?.color && isColorful(art.color)) return accentVars(art.color);
    return station ? accentVars(hexToRgb(station.color)) : undefined;
  }, [art, station]);

  // Accent variables live on <html> so popups rendered in portals pick them up too.
  useEffect(() => {
    const root = document.documentElement.style;
    root.removeProperty("--accent-light");
    root.removeProperty("--accent-dark");
    for (const [k, v] of Object.entries(accent ?? {})) root.setProperty(k, String(v));
  }, [accent]);

  // Local log of tracks heard this session (for stations whose API has no history).
  useEffect(() => {
    if (!track || !station) return;
    setSeen((prev) =>
      trackKey(prev[0]) === trackKey(track) ? prev : [{ ...track, station: station.name, playedAt: track.playedAt ?? Date.now() }, ...prev].slice(0, 50),
    );
  }, [track, station]);

  const source = np?.history.length ? np.history : seen;
  const history = source.filter((tr) => trackKey(tr) !== trackKey(track)).slice(0, 30);

  const q = query.trim().toLowerCase();
  const visibleStations = allStations.filter((s) => {
    if (filter === "favorites" && !favorites.includes(s.id)) return false;
    if (filter === "radio" && s.youtube) return false;
    if (filter === "video" && !s.youtube) return false;
    if (filter !== "all" && filter !== "favorites" && filter !== "radio" && filter !== "video" && !s.moods.includes(filter)) return false;
    return !q || [s.name, s.network, s.tagline, ...s.moods].some((x) => x.toLowerCase().includes(q));
  });
  const listTitle =
    filter === "all"
      ? i18n.t("stations")
      : filter === "favorites"
        ? i18n.t("favorites")
        : filter === "radio"
          ? i18n.t("radioOnly")
          : filter === "video"
            ? i18n.t("videoOnly")
            : i18n.t(moodKey(filter));

  const selectStation = useCallback(
    (s: Station) => {
      setLastStationId(s.id);
      player.play(s);
    },
    [player, setLastStationId],
  );

  const step = useCallback(
    (d: 1 | -1) => {
      const idx = station ? allStations.findIndex((s) => s.id === station.id) : -1;
      selectStation(allStations[(idx + d + allStations.length) % allStations.length]);
    },
    [station, selectStation, allStations],
  );

  const toggle = useCallback(() => {
    if (station) player.toggle(station);
    else selectStation(STATIONS[0]);
  }, [player, station, selectStation]);

  const isLiked = !!track && liked.some((l) => trackKey(l) === trackKey(track));
  const toggleLike = () => {
    if (!track || !station) return;
    setLiked((prev) =>
      prev.some((l) => trackKey(l) === trackKey(track))
        ? prev.filter((l) => trackKey(l) !== trackKey(track))
        : [{ ...track, station: station.name, likedAt: Date.now() }, ...prev],
    );
  };

  const removeStation = (s: Station) => {
    if (station?.id === s.id) {
      player.stop();
      setLastStationId(null);
    }
    setCustomStations((list) => list.filter((x) => x.id !== s.id));
    setFavorites((f) => f.filter((id) => id !== s.id));
    setRemoving(null);
  };

  const showVideo = !!station?.youtube && ["playing", "loading", "retrying", "paused"].includes(player.status);

  // Ambient sounds can only start after a user gesture; resume saved levels on the first one.
  const ambientRef = useRef(ambient);
  ambientRef.current = ambient;
  useEffect(() => {
    const resume = () => AMBIENT_IDS.forEach((id) => ambientEngine.setLevel(id, ambientRef.current[id] ?? 0));
    window.addEventListener("pointerdown", resume, { once: true });
    return () => window.removeEventListener("pointerdown", resume);
  }, []);
  const setAmbientLevel = (id: AmbientId, level: number) => {
    setAmbient((a) => ({ ...a, [id]: level }));
    ambientEngine.setLevel(id, level);
  };
  // Quick toggles remember the last level you set, so switching back on restores it.
  const [ambientLast, setAmbientLast] = useLocalState<Partial<Record<AmbientId, number>>>("yorha.ambientLast", {});
  const toggleAmbient = (id: AmbientId) => {
    const level = ambient[id] ?? 0;
    if (level > 0) {
      setAmbientLast((m) => ({ ...m, [id]: level }));
      setAmbientLevel(id, 0);
    } else {
      setAmbientLevel(id, ambientLast[id] || 0.5);
    }
  };
  const favoriteStations = favorites.map((id) => allStations.find((s) => s.id === id)).filter((s): s is Station => !!s);
  const timerText = pomodoro.started ? localizeDigits(fmtClock(pomodoro.left), lang) : null;

  // Discord status and Last.fm scrobbling.
  const [discordOn, setDiscordOn] = useLocalState("yorha.discord", true);
  const [lastfmOn, setLastfmOn] = useLocalState("yorha.lastfm", true);
  const [miniAutoHide, setMiniAutoHide] = useLocalState("yorha.miniAutoHide", true);
  const [storedMiniOpacity, setMiniOpacity] = useLocalState("yorha.miniOpacity", 100);
  // Older settings may hold values below the minimum; never go fainter than it.
  const miniOpacity = Math.min(100, Math.max(MINI_OPACITY_MIN, storedMiniOpacity));
  const miniShown = useMiniAutoHide(mini, miniAutoHide, `${station?.id}::${trackKey(track)}`);
  const miniAlpha = miniShown ? miniOpacity / 100 : 0;
  useIntegrations({ station, np, status: player.status, discord: discordOn, lastfm: lastfmOn, art: track?.art });

  // Tray / menu bar and global shortcuts.
  useDesktopBridge((c) => (c === "toggle" ? toggle() : step(c === "next" ? 1 : -1)), {
    text: station ? [track?.title, track?.artist || station.name].filter(Boolean).join(" — ") : "",
    playing: player.isActive,
    timer: timerText,
    labels: {
      show: i18n.t("trayShow"),
      play: i18n.t("play"),
      pause: i18n.t("pause"),
      next: i18n.t("trayNext"),
      prev: i18n.t("trayPrev"),
      quit: i18n.t("trayQuit"),
    },
  });

  // Switching between full and mini: fade the current view out, change the
  // window while nothing is visible (it's transparent), then fade the new view in.
  const [switching, setSwitching] = useState(false);
  const switchingRef = useRef(false);
  const toggleMini = useCallback(async () => {
    if (switchingRef.current) return;
    switchingRef.current = true;
    const next = !mini;
    setSwitching(true);
    await new Promise((r) => window.setTimeout(r, 190));
    try {
      await setMiniWindow(next);
    } finally {
      setMini(next);
      // Two frames so the new layout is painted at opacity 0 before fading in.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          setSwitching(false);
          switchingRef.current = false;
        }),
      );
    }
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
      if (el?.closest("input, textarea, [contenteditable], [role=slider], [role=tab], [role=menu]")) return;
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

  const playerProps = {
    station,
    np,
    artSrc: art?.src,
    showVideo,
    status: player.status,
    active: player.isActive,
    onToggle: toggle,
    onPrev: () => step(-1),
    onNext: () => step(1),
  };

  return (
    <I18nContext.Provider value={i18n}>
      <DirectionProvider direction={dir}>
        <div className={cn("transition-opacity ease-out", switching ? "opacity-0 duration-150" : "opacity-100 duration-300")}>
          {!mini && <Backdrop station={station} artSrc={art?.src} />}
        </div>
        <YouTubeHost active={showVideo} opacity={switching ? 0 : mini ? miniAlpha : 1} />
        <AddStationDialog
          open={addOpen}
          onOpenChange={setAddOpen}
          onAdd={(s) => {
            setCustomStations((list) => [...list, s]);
            setFilter("all");
            setTab("stations");
            selectStation(s);
          }}
        />
        <RemoveStationDialog station={removing} onCancel={() => setRemoving(null)} onConfirm={removeStation} />
        <div
          className={cn(
            "flex h-dvh transition-[opacity,scale] ease-out",
            // Scale only while switching: a resting transform would break the glass blur and fixed elements.
            switching ? "scale-[0.97] opacity-0 duration-150" : "opacity-100 duration-300",
          )}
        >
          {mini ? (
            <div className="min-w-0 flex-1">
              <MiniPlayer {...playerProps} liked={isLiked} onLike={toggleLike} onExpand={toggleMini} timer={timerText ?? undefined} opacity={miniAlpha} />
            </div>
          ) : (
            <>
              <Sidebar
                filter={filter}
                query={query}
                onFilter={(f) => {
                  setFilter(f);
                  setTab("stations");
                }}
                onQuery={(v) => {
                  setQuery(v);
                  setTab("stations");
                }}
                onAddStation={() => setAddOpen(true)}
              />
              <main className="flex min-w-0 flex-1 flex-col">
                <TopBar
                  lang={lang}
                  onLang={setLang}
                  dark={dark}
                  onDark={(d) => setTheme(d ? "dark" : "light")}
                  onMini={toggleMini}
                  focus={<FocusPanel pomodoro={pomodoro} ambient={ambient} onAmbient={setAmbientLevel} />}
                  settings={
                    <SettingsDialog
                      theme={theme}
                      onTheme={(v) => transitionTheme(() => setTheme(v))}
                      lang={lang}
                      onLang={(v) => transitionLanguage(() => setLang(v))}
                      miniAutoHide={miniAutoHide}
                      onMiniAutoHide={setMiniAutoHide}
                      miniOpacity={miniOpacity}
                      onMiniOpacity={setMiniOpacity}
                      discord={discordOn} onDiscord={setDiscordOn} lastfm={lastfmOn} onLastfm={setLastfmOn} />}
                />
                <NowPlaying
                  {...playerProps}
                  volume={volume}
                  muted={muted}
                  liked={isLiked}
                  onVolume={(v) => {
                    setVolume(v);
                    if (v > 0) setMuted(false);
                  }}
                  onMute={() => setMuted((m) => !m)}
                  onLike={toggleLike}
                  onRetry={() => station && player.play(station)}
                  quick={
                    <QuickStrip
                      favorites={favoriteStations}
                      currentId={station?.id ?? null}
                      onSelect={selectStation}
                      onShowFavorites={() => {
                        setFilter("favorites");
                        setTab("stations");
                      }}
                      ambient={ambient}
                      onToggleAmbient={toggleAmbient}
                    />
                  }
                  onStart={() => selectStation(STATIONS[0])}
                />
                <Library
                  tab={tab}
                  onTab={setTab}
                  title={listTitle}
                  stations={visibleStations}
                  currentId={station?.id ?? null}
                  playing={player.status === "playing"}
                  favorites={favorites}
                  history={history}
                  next={np?.next}
                  liked={liked}
                  onSelect={selectStation}
                  onRemove={setRemoving}
                  onToggleFavorite={(id) => setFavorites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]))}
                  onUnlike={(t) => setLiked((prev) => prev.filter((l) => !(trackKey(l) === trackKey(t) && l.likedAt === t.likedAt)))}
                />
              </main>
            </>
          )}
        </div>
      </DirectionProvider>
    </I18nContext.Provider>
  );
}
