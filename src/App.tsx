import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DirectionProvider } from "@base-ui/react/direction-provider";
import { MOODS, STATIONS, canPlay, type Mood, type Station } from "./stations";
import { DICTS, I18nContext, localizeDigits, moodKey, type Lang, type TKey } from "./i18n";
import { useLocalState } from "./useLocalState";
import { usePlayer } from "./usePlayer";
import { useNowPlaying } from "./useNowPlaying";
import { useArtwork } from "./useArtwork";
import { accentVars, hexToRgb, isColorful } from "./color";
import { trackKey, type Track } from "./metadata";
import { setMiniWindow, switchMiniLayout } from "./platform";
import { Sidebar, type Filter } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { NowPlaying } from "./components/NowPlaying";
import { Library, type LibraryTab, type LikedTrack, type StationView } from "./components/Library";
import { MiniPlayer } from "./components/MiniPlayer";
import { Backdrop } from "./components/Backdrop";
import { YouTubeHost } from "./components/YouTubeHost";
import { VideoStage } from "./components/VideoStage";
import { TVBrowser } from "./components/TVBrowser";
import { TVPlayerPanel } from "./components/TVPlayerPanel";
import { SubtitlesMenu } from "./components/Subtitles";
import { iconButton } from "./components/Controls";
import { CastMenu } from "./components/CastMenu";
import { WhatsNew, hasNews, releaseLine } from "./components/WhatsNew";
import { DEFAULT_SOUND, type SoundSettings } from "./sound";
import { useSchedules, type Schedule } from "./useSchedules";
import { forYou } from "./forYou";
import { useEpg } from "./useEpg";
import { PodcastBrowser } from "./components/PodcastBrowser";
import { episodeStation, rememberEpisode, type Episode, type Podcast } from "./podcasts";
import type { CastDevice } from "./components/CastMenu";
import { tvEngine } from "./tv";
import { applySubtitleStyle, DEFAULT_SUBTITLE_STYLE, type SubtitleStyle } from "./components/Subtitles";
import { channelStation, type Channel } from "./iptv";
import { PanelSplitter, PLAYER_SCALE } from "./components/PanelSplitter";
import { setFullscreen } from "./platform";
import { AddStationDialog } from "./components/AddStationDialog";
import { RemoveStationDialog } from "./components/RemoveStationDialog";
import { useDesktopBridge } from "./useDesktopBridge";
import { FocusPanel } from "./components/FocusPanel";
import { usePomodoro, fmtClock, type Phase } from "./usePomodoro";
import { ambientEngine, AMBIENT_IDS, type AmbientId } from "./ambient";
import { MINI_OPACITY_MIN, notify } from "./platform";
import { lastfmApi, useIntegrations } from "./useIntegrations";
import { SettingsDialog } from "./components/SettingsDialog";
import { QuickStrip } from "./components/QuickStrip";
import { useTheme } from "./useTheme";
import { useCountryStations } from "./useCountryStations";
import { DEFAULT_COUNTRIES, countryDisplayName, countryLabel } from "./radioBrowser";
import { useDirectorySearch } from "./useDirectorySearch";
import { CountriesDialog } from "./components/CountriesDialog";
import { Onboarding } from "./components/Onboarding";
import { cn } from "./cn";
import { useMiniAutoHide } from "./useMiniAutoHide";
import { transitionLanguage, transitionTheme } from "./transitions";
import { useSpotlight } from "./useSpotlight";
import { useSleepTimer } from "./useSleepTimer";
import { useSystemMedia } from "./useSystemMedia";
import { useReminders, type ReminderSetting } from "./useReminders";
import { greeting as makeGreeting, reminderText, shareFooter, shareLabel } from "./messages";
import { useGlobalShortcuts } from "./useGlobalShortcuts";
import { SHORTCUTS, comboFromEvent, defaultShortcuts, normalize, type ShortcutAction, type ShortcutMap } from "./shortcuts";
import { CommandPalette, type PaletteItem } from "./components/CommandPalette";
import { ShareDialog } from "./components/ShareDialog";
import type { CardInput } from "./shareCard";
import { formatCombo } from "./shortcuts";
import { MOOD_ICONS } from "./components/Sidebar";
import { Flag } from "./components/Flag";
import { CloseIcon, GearIcon, LanguagesIcon, MiniIcon, NextIcon, PlayIcon, PlusIcon, PrevIcon, SleepIcon, SunIcon } from "./components/Icons";
import { useListeningStats } from "./useListeningStats";
import { StatsPanel } from "./components/StatsPanel";
import { useLyrics } from "./useLyrics";
import { LyricsPanel } from "./components/LyricsPanel";
import { useProgress } from "./useProgress";
import { checkForUpdate } from "./updater";
import { isTauri } from "./platform";
import { isEmbedded, onHost, toHost } from "./embed";
import { EmbedNav } from "./components/EmbedNav";
import { SleepTimer } from "./components/SleepTimer";
import { prefetchQuality, streamFor, type Quality } from "./quality";
import { canRecord, useRecorder } from "./recorder";
import { RecordingPill, SavedNotice } from "./components/Recording";

type SeenTrack = Track & { station: string };

export default function App() {
  const [lang, setLang] = useLocalState<Lang>("yorha.lang", "en");
  const { theme, setTheme, dark } = useTheme();
  const [volume, setVolume] = useLocalState("yorha.volume", 0.8);
  const [muted, setMuted] = useLocalState("yorha.muted", false);
  const [favorites, setFavorites] = useLocalState<string[]>("yorha.favorites", []);
  const [liked, setLiked] = useLocalState<LikedTrack[]>("yorha.liked", []);
  // Every launch starts on "Pick a station"; nothing plays or is selected until you choose.
  const [lastStationId, setLastStationId] = useState<string | null>(null);
  const [mini, setMini] = useState(false);
  // Every track heard, across stations and sessions (newest first).
  const [seen, setSeen] = useLocalState<SeenTrack[]>("yorha.history", []);
  const [filter, setFilter] = useState<Filter>("all");
  // Clicking the page you're on again takes you back to its start (for example from a podcast to the podcast home).
  const [navTick, setNavTick] = useState(0);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<LibraryTab>("stations");
  const [customStations, setCustomStations] = useLocalState<Station[]>("yorha.customStations", []);
  const [addOpen, setAddOpen] = useState(false);
  const [removing, setRemoving] = useState<Station | null>(null);
  const [countriesOpen, setCountriesOpen] = useState(false);
  // Countries pinned in the sidebar and on the Radio page, in the user's order.
  const [pinnedCountries, setPinnedCountries] = useLocalState<string[]>("yorha.countries", DEFAULT_COUNTRIES);
  const pinCountry = (code: string) => setPinnedCountries((list) => (list.includes(code) ? list : [...list, code]));
  // First launch after install: welcome + initial setup.
  const [onboardedStored, setOnboarded] = useLocalState("yorha.onboarded", false);
  // As a plugin, the host app already welcomed the user: no setup screens.
  const onboarded = onboardedStored || isEmbedded;
  // After every update or reinstall the welcome screens show again (with the current settings),
  // so you can change them. The program file's install time tells the copies apart.
  const [installStamp, setInstallStamp] = useLocalState<number | null>("yorha.installStamp", null);
  const [newInstall, setNewInstall] = useState<number | null>(null);
  useEffect(() => {
    if (!isTauri) return;
    void import("@tauri-apps/api/core")
      .then(({ invoke }) => invoke<number | null>("install_stamp"))
      .then((stamp) => {
        if (stamp == null || stamp === installStamp) return;
        setNewInstall(stamp);
        setOnboarded(false);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // What's New: once per release line (1.4, 1.5…), for people who updated (not on a first install).
  const [seenVersion, setSeenVersion] = useLocalState<string | null>("yorha.seenVersion", null);
  const showNews = !isEmbedded && onboarded && seenVersion !== releaseLine(__APP_VERSION__) && hasNews(__APP_VERSION__);
  // Personal touches: your name in greetings, stats and share cards.
  const [userName, setUserName] = useLocalState("yorha.userName", "");
  const name = userName.trim();
  const [greetingOn, setGreetingOn] = useLocalState("yorha.greeting", true);
  // One greeting per launch (and a new one every hour), not one per render.
  const [greetSeed, setGreetSeed] = useState(Math.random);
  useEffect(() => {
    const id = window.setInterval(() => setGreetSeed(Math.random()), 3_600_000);
    return () => window.clearInterval(id);
  }, []);
  // Wellbeing reminders.
  const [walkReminder, setWalkReminder] = useLocalState<ReminderSetting>("yorha.walkReminder", { on: true, every: 50 });
  const [waterReminder, setWaterReminder] = useLocalState<ReminderSetting>("yorha.waterReminder", { on: true, every: 60 });
  const [remindOnlyPlaying, setRemindOnlyPlaying] = useLocalState("yorha.remindOnlyPlaying", true);

  // Stations hidden by the user (built-in or directory ones; custom ones are deleted instead).
  const [hiddenIds, setHiddenIds] = useLocalState<string[]>("yorha.hiddenStations", []);
  // Country-list stations you've played or starred are kept in your library.
  // Display mode, remembered separately for the library and for (long) country lists.
  const [libraryView, setLibraryView] = useLocalState<StationView>("yorha.view", "grid");
  const [countryView, setCountryView] = useLocalState<StationView>("yorha.countryView", "list");
  const [directoryStations, setDirectoryStations] = useLocalState<Station[]>("yorha.directoryStations", []);
  // Moods the user picked for a station, in place of its own.
  const [moodEdits, setMoodEdits] = useLocalState<Record<string, Mood[]>>("yorha.moodEdits", {});
  const withMoods = useCallback((s: Station): Station => (moodEdits[s.id] ? { ...s, moods: moodEdits[s.id], moodsEdited: true } : s), [moodEdits]);
  const setStationMoods = useCallback(
    (s: Station, moods: Mood[] | null) =>
      setMoodEdits((prev) => {
        const next = { ...prev };
        if (moods) next[s.id] = moods;
        else delete next[s.id];
        return next;
      }),
    [setMoodEdits],
  );
  const allStations = useMemo(() => {
    const hidden = new Set(hiddenIds);
    return [...STATIONS, ...customStations, ...directoryStations].filter((s) => !hidden.has(s.id) && canPlay(s)).map(withMoods);
  }, [customStations, directoryStations, hiddenIds, withMoods]);
  // Live TV: the channel being watched (TV channels aren't in the station list), favorites and recents.
  const [tvStation, setTvStation] = useLocalState<Station | null>("yorha.tvStation", null);
  const [tvFavorites, setTvFavorites] = useLocalState<Channel[]>("yorha.tvFavorites", []);
  const [tvRecent, setTvRecent] = useLocalState<Channel[]>("yorha.tvRecent", []);
  const toggleTvFavorite = (ch: Channel) => setTvFavorites((prev) => (prev.some((c) => c.id === ch.id) ? prev.filter((c) => c.id !== ch.id) : [ch, ...prev]));
  const tvList = useRef<{ ch: Channel; playlist: string }[]>([]);
  // Podcasts: the shows you follow, the episode that's on, and the playback speed.
  const [podcasts, setPodcasts] = useLocalState<Podcast[]>("yorha.podcasts", []);
  const [podStation, setPodStation] = useLocalState<Station | null>("yorha.podStation", null);
  const [podSpeed, setPodSpeed] = useLocalState("yorha.podSpeed", 1);
  const station = useMemo(
    () =>
      lastStationId?.startsWith("tv-")
        ? tvStation?.id === lastStationId
          ? tvStation
          : null
        : lastStationId?.startsWith("pod-")
          ? podStation?.id === lastStationId
            ? podStation
            : null
          : (allStations.find((s) => s.id === lastStationId) ?? null),
    [allStations, lastStationId, tvStation, podStation],
  );
  const keepDirectoryStation = useCallback(
    (s: Station) => {
      if (s.directory) setDirectoryStations((list) => (list.some((x) => x.id === s.id) ? list : [...list, s]));
    },
    [setDirectoryStations],
  );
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

  // Sleep timer: fades the music out, then stops it.
  const sleep = useSleepTimer(() => playerRef.current?.stop());
  const [quality, setQuality] = useLocalState<Quality>("yorha.quality", "standard");
  useEffect(() => prefetchQuality(quality), [quality]);

  const [sound, setSound] = useLocalState<SoundSettings>("yorha.sound", DEFAULT_SOUND);
  // Alarm with a gentle start: the volume comes up over a few minutes.
  const [wake, setWake] = useState(1);
  const player = usePlayer((ducked ? volume * 0.3 : volume) * sleep.fade * wake, muted, quality, sound);
  playerRef.current = player;
  stationRef.current = station;
  // Paused: keep the last track on screen, but stop following the station.
  const np = useNowPlaying(station, player.isActive || player.status === "loading" || player.status === "retrying");
  const track = np?.track ?? null;
  const art = useArtwork(track?.art);
  // Listening time (only while something actually plays).
  const { stats } = useListeningStats(player.status === "playing", station?.name ?? null, track?.artist || null);
  // Lyrics: fetched only while the Lyrics tab is open.
  const lyrics = useLyrics(track, np?.duration, tab === "lyrics");
  const progress = useProgress(np);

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

  // Log tracks while they're actually being heard.
  const hearing = player.isActive;
  useEffect(() => {
    if (!track || !station || !hearing || !track.title) return;
    setSeen((prev) =>
      trackKey(prev[0]) === trackKey(track)
        ? prev
        : [{ title: track.title, artist: track.artist, album: track.album, art: track.art, station: station.name, playedAt: Date.now() }, ...prev].slice(0, 500),
    );
  }, [track, station, hearing, setSeen]);

  const history = seen.filter((tr, i) => i > 0 || trackKey(tr) !== trackKey(track) || !hearing);

  const q = query.trim().toLowerCase();
  const countryId = filter.startsWith("country:") ? filter.slice("country:".length) : null;
  const country = useCountryStations(countryId);
  // Searching also looks through every station in the worldwide directory.
  const directorySearch = useDirectorySearch(query, !countryId);
  const matchesQuery = (s: Station) => !q || [s.name, s.network, s.tagline, ...s.moods].some((x) => x.toLowerCase().includes(q));
  const visibleStations = countryId
    ? country.stations.filter((s) => !hiddenIds.includes(s.id) && matchesQuery(s)).map(withMoods)
    : allStations.filter((s) => {
    if (filter === "favorites" && !favorites.includes(s.id)) return false;
    if (filter === "radio" && s.youtube) return false;
    if (filter === "video" && !s.youtube) return false;
    if (filter !== "all" && filter !== "favorites" && filter !== "radio" && filter !== "video" && !s.moods.includes(filter as Mood)) return false;
    return matchesQuery(s);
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
            : filter === "tv"
              ? i18n.t("liveTV")
              : filter === "podcasts"
                ? i18n.t("podcasts")
            : countryId
              ? countryLabel(countryId, lang, i18n.t)
              : i18n.t(moodKey(filter as Mood));

  const selectStation = useCallback(
    (s: Station) => {
      keepDirectoryStation(s);
      setLastStationId(s.id);
      player.play(s);
    },
    [player, setLastStationId, keepDirectoryStation],
  );

  // Schedules and alarms: start (or stop) the music at set times.
  const [schedules, setSchedules] = useLocalState<Schedule[]>("yorha.schedules", []);
  const wakeTimer = useRef<number | undefined>(undefined);
  useSchedules(schedules, (sch) => {
    if (sch.action === "stop") {
      player.stop();
      return;
    }
    const st = sch.station;
    if (!st) return;
    window.clearInterval(wakeTimer.current);
    if (sch.gentle) {
      // From very quiet to the usual volume over three minutes.
      const t0 = Date.now();
      setWake(0.05);
      wakeTimer.current = window.setInterval(() => {
        const k = Math.min(1, (Date.now() - t0) / 180_000);
        setWake(0.05 + 0.95 * k);
        if (k >= 1) window.clearInterval(wakeTimer.current);
      }, 1000);
    } else setWake(1);
    if (st.tv) setTvStation(st);
    else keepDirectoryStation(st);
    setLastStationId(st.id);
    player.play(st);
    if (isTauri) {
      const t = DICTS[langRef.current];
      import("@tauri-apps/api/core").then(({ invoke }) =>
        invoke("show_toast", {
          payload: {
            kind: "alarm",
            title: st.name,
            artist: sch.gentle ? (userName ? t.alarmToastNamed.replace("{n}", userName) : t.alarmToast) : t.scheduleToast,
            station: "",
            color: "",
            glyph: "",
            dark: darkRef.current,
            opacity: 100,
            rtl: langRef.current === "fa",
            duration: 10000,
          },
        }).catch(() => {}),
      );
    }
  });

  const playEpisode = useCallback(
    (p: Podcast, e: Episode) => {
      const st = episodeStation(p, e);
      rememberEpisode(p, e);
      setPodStation(st);
      setLastStationId(st.id);
      player.play(st);
    },
    [player, setPodStation],
  );
  // Podcast speed applies to the episode that's playing.
  useEffect(() => {
    const el = player.media();
    if (el) el.playbackRate = station?.podcast ? podSpeed : 1;
  }, [player, station, podSpeed, player.status]);

  const playChannel = useCallback(
    (ch: Channel, playlistName: string) => {
      const st = channelStation(ch, playlistName);
      setTvStation(st);
      setTvRecent((prev) => [ch, ...prev.filter((c) => c.id !== ch.id)].slice(0, 30));
      setLastStationId(st.id);
      player.play(st);
    },
    [player, setTvStation, setTvRecent],
  );

  const step = useCallback(
    (d: 1 | -1) => {
      // A podcast episode: back 15 seconds or forward 30.
      if (station?.podcast) {
        const el = player.media();
        if (el && Number.isFinite(el.duration)) el.currentTime = Math.max(0, Math.min(el.duration - 1, el.currentTime + (d < 0 ? -15 : 30)));
        return;
      }
      // Watching TV: step through the channels on screen.
      if (station?.tv) {
        const list = tvList.current;
        const idx = list.findIndex((x) => x.ch.id === station.id);
        if (list.length && idx >= 0) {
          const next = list[(idx + d + list.length) % list.length];
          playChannel(next.ch, next.playlist);
        }
        return;
      }
      // Step through the list on screen when the current station is in it, otherwise the whole library.
      const list = station && visibleStations.some((s) => s.id === station.id) ? visibleStations : allStations;
      if (!list.length) return;
      const idx = station ? list.findIndex((s) => s.id === station.id) : -1;
      selectStation(list[(idx + d + list.length) % list.length]);
    },
    [station, selectStation, allStations, visibleStations, playChannel, player],
  );

  // Leave the station: stop and go back to "Pick a station".
  const closeStation = useCallback(() => {
    player.stop();
    setLastStationId(null);
  }, [player]);

  const toggle = useCallback(() => {
    if (station) player.toggle(station);
    else selectStation(STATIONS[0]);
  }, [player, station, selectStation]);

  const [spotifySave, setSpotifySave] = useLocalState("yorha.spotifySave", true);
  const isLiked = !!track && liked.some((l) => trackKey(l) === trackKey(track));
  // Liking a track also loves it on Last.fm (when connected and enabled).
  const lastfmLove = (t: { artist: string; title: string }, love: boolean) => {
    if (isTauri && lastfmOn && lastfmLoveOn && t.artist && t.title) lastfmApi.love(t.artist, t.title, love).catch(() => {});
  };
  const toggleLike = () => {
    if (!track || !station) return;
    lastfmLove(track, !isLiked);
    // Spotify: add to (or take out of) Liked Songs when connected.
    if (isTauri && spotifySave && track.artist && !station.tv && !station.podcast)
      import("@tauri-apps/api/core").then(({ invoke }) => invoke("spotify_save", { artist: track.artist, title: track.title, save: !isLiked }).catch(() => {}));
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
    if (s.custom) setCustomStations((list) => list.filter((x) => x.id !== s.id));
    else setHiddenIds((ids) => (ids.includes(s.id) ? ids : [...ids, s.id]));
    setDirectoryStations((list) => list.filter((x) => x.id !== s.id));
    setFavorites((f) => f.filter((id) => id !== s.id));
    setRemoving(null);
  };

  const showVideo = !!(station?.youtube || station?.tv) && ["playing", "loading", "retrying", "paused"].includes(player.status);
  // The light that follows the pointer redraws glass on every move: off while a video plays.
  useSpotlight(!showVideo);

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
  const favoriteStations = favorites.map((id) => allStations.find((s) => s.id === id)).filter((s): s is Station => !!s);
  const timerText = pomodoro.started ? localizeDigits(fmtClock(pomodoro.left), lang) : null;

  // Discord status and Last.fm scrobbling.
  const [discordOn, setDiscordOn] = useLocalState("yorha.discord", true);
  const [lastfmOn, setLastfmOn] = useLocalState("yorha.lastfm", true);
  const [lastfmLoveOn, setLastfmLoveOn] = useLocalState("yorha.lastfmLove", true);
  const [toastOn, setToastOn] = useLocalState("yorha.toast", true);
  const [storedToastOpacity, setToastOpacity] = useLocalState("yorha.toastOpacity", 100);
  const toastOpacity = Math.min(100, Math.max(MINI_OPACITY_MIN, storedToastOpacity));

  // Track popup: a new track while YoRHa FM isn't in front.
  const toastKey = station && track?.title && player.isActive ? `${station.id}::${trackKey(track)}` : null;
  const lastToast = useRef<string | null>(null);
  const toastSeen = useRef<string[]>([]);
  const lastToastAt = useRef(0);
  useEffect(() => {
    if (!toastKey || toastKey === lastToast.current) return;
    const first = lastToast.current === null || !lastToast.current.startsWith(`${station!.id}::`);
    lastToast.current = toastKey;
    // Not for the first track after picking a station (you just chose it), nor when the window is in front.
    if (first || !isTauri || !toastOn) return;
    // Some stations flip their title back and forth (ads, IDs): skip a title shown
    // lately, and show at most one popup a minute.
    if (toastSeen.current.includes(toastKey) || document.hasFocus() || Date.now() - lastToastAt.current < 60_000) return;
    lastToastAt.current = Date.now();
    toastSeen.current = [toastKey, ...toastSeen.current].slice(0, 8);
    import("@tauri-apps/api/core").then(({ invoke }) =>
      invoke("show_toast", {
        payload: {
          title: track!.title,
          artist: track!.artist,
          station: station!.name,
          art: art?.src ?? track!.art,
          color: station!.color,
          glyph: station!.glyph,
          dark,
          opacity: toastOpacity,
          rtl: lang === "fa",
        },
      }).catch(() => {}),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toastKey]);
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
      app: i18n.t("appName"),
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
  // Live TV gets the 16:9 mini player; everything else the strip.
  const miniVideo = !!station?.tv;
  const miniLayout = useRef(miniVideo);
  const toggleMini = useCallback(async () => {
    // The mini player is a window of its own: not available inside another app.
    if (isEmbedded || switchingRef.current) return;
    switchingRef.current = true;
    const next = !mini;
    setSwitching(true);
    await new Promise((r) => window.setTimeout(r, 190));
    try {
      await setMiniWindow(next, next ? miniVideo : miniLayout.current);
      miniLayout.current = miniVideo;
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
  }, [mini, miniVideo]);
  // A TV channel started or stopped while in the mini player: change its shape.
  useEffect(() => {
    if (!mini || miniLayout.current === miniVideo || switchingRef.current) return;
    const from = miniLayout.current;
    miniLayout.current = miniVideo;
    setSwitching(true);
    window.setTimeout(() => {
      void switchMiniLayout(from, miniVideo).finally(() => requestAnimationFrame(() => setSwitching(false)));
    }, 190);
  }, [mini, miniVideo]);

  // Look for a new version shortly after launch; mention it once.
  // New version: check soon after launch (also when opened at login and kept in
  // the tray) and every few hours, and announce each version once with the popup.
  const announced = useRef<string | null>(null);
  useEffect(() => {
    if (!isTauri) return;
    const run = async () => {
      const st = await checkForUpdate();
      if (st.kind !== "available" || announced.current === st.version) return;
      announced.current = st.version;
      const t = DICTS[langRef.current];
      const { invoke } = await import("@tauri-apps/api/core");
      invoke("show_toast", {
        payload: {
          kind: "update",
          title: t.updateToastTitle,
          artist: t.updateToastBody.replace("{v}", localizeDigits(st.version, langRef.current)),
          station: "",
          color: "",
          glyph: "",
          dark: darkRef.current,
          opacity: 100,
          rtl: langRef.current === "fa",
          duration: 15000,
        },
      }).catch(() => {});
    };
    const first = window.setTimeout(run, 8000);
    const every = window.setInterval(run, 6 * 3600 * 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(every);
    };
  }, []);
  useEffect(() => {
    if (!isTauri) return;
    let off: (() => void) | undefined;
    import("@tauri-apps/api/event").then(async ({ listen }) => {
      off = await listen<string>("toast-action", (e) => {
        if (e.payload !== "update") return;
        setSettingsOpen(true);
        window.setTimeout(() => document.getElementById("settings-updates")?.scrollIntoView({ block: "center", behavior: "smooth" }), 250);
      });
    });
    return () => off?.();
  }, []);
  const langRef = useRef(lang);
  langRef.current = lang;
  const darkRef = useRef(dark);
  darkRef.current = dark;

  useReminders(walkReminder, waterReminder, !remindOnlyPlaying || player.status === "playing", (kind) => {
    if (!isTauri) return;
    import("@tauri-apps/api/core").then(({ invoke }) =>
      invoke("show_toast", {
        payload: {
          kind,
          title: i18n.t(kind === "walk" ? "walkTitle" : "waterTitle"),
          artist: reminderText(kind, lang, name),
          station: "",
          color: "#c4623f",
          glyph: "",
          dark,
          opacity: toastOpacity,
          rtl: lang === "fa",
          duration: 9000,
        },
      }).catch(() => {}),
    );
  });

  // OS media controls (media keys, Now Playing widget, Windows media flyout).
  useSystemMedia(station, track, player.isActive, (a) => {
    if (a === "next" || a === "prev") step(a === "next" ? 1 : -1);
    else if (a === "toggle") toggle();
    else if (a === "play") {
      if (station && !player.isActive) player.play(station);
    } else player.stop();
  });

  // Plugin mode: tell the host what's playing, and take its commands and theme.
  const bridge = useRef({ toggle, step, station, player, setVolume, setMuted, setTheme });
  bridge.current = { toggle, step, station, player, setVolume, setMuted, setTheme };
  useEffect(() => {
    if (!isEmbedded) return;
    const offs = [
      onHost("theme", (m) => bridge.current.setTheme(m.dark ? "dark" : "light")),
      onHost("command", (m) => {
        const b = bridge.current;
        switch (m.command) {
          case "toggle":
            b.toggle();
            break;
          case "play":
            if (b.station && !b.player.isActive) b.player.play(b.station);
            break;
          case "pause":
          case "stop":
            if (b.player.isActive) b.player.stop();
            break;
          case "next":
          case "prev":
            b.step(m.command === "next" ? 1 : -1);
            break;
          case "volume":
            if (typeof m.value === "number") {
              b.setVolume(Math.max(0, Math.min(1, m.value)));
              b.setMuted(false);
            }
            break;
        }
      }),
    ];
    toHost("ready", { version: __APP_VERSION__ });
    return () => offs.forEach((off) => off());
  }, []);
  useEffect(() => {
    if (!isEmbedded) return;
    toHost("state", {
      status: player.status,
      active: player.isActive,
      station: station ? { id: station.id, name: station.name, network: station.network, color: station.color, glyph: station.glyph, tv: !!station.tv, podcast: !!station.podcast } : null,
      title: track?.title ?? "",
      artist: track?.artist ?? "",
      art: track?.art || station?.podcast?.art || station?.tv?.logo || "",
      volume: muted ? 0 : volume,
    });
  }, [player.status, player.isActive, station, track?.title, track?.artist, track?.art, volume, muted]);

  // Keyboard shortcuts (editable in Settings).
  const [storedShortcuts, setShortcuts] = useLocalState<Partial<ShortcutMap>>("yorha.shortcuts", {});
  const shortcuts = useMemo(() => ({ ...defaultShortcuts(), ...storedShortcuts }) as ShortcutMap, [storedShortcuts]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  // Share card for the current track, or for some of its lyrics.
  const [shareInput, setShareInput] = useState<CardInput | null>(null);
  const openShare = (lines: string[] = []) => {
    if (!station) return;
    setShareInput({
      title: track?.title || station.name,
      artist: track?.artist || station.network,
      station: station.name,
      cover: art?.src,
      color: art?.color && isColorful(art.color) ? art.color : hexToRgb(station.color),
      glyph: station.glyph,
      lines,
      label: name ? shareLabel(lang, name) : i18n.t("cardListening"),
      footer: name ? shareFooter(lang, name) : i18n.t("cardFooter"),
    });
  };
  const [settingsOpen, setSettingsOpen] = useState(false);
  const toggleFavorite = (id: string) => setFavorites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
  const runAction = (a: ShortcutAction) => {
    switch (a) {
      case "playPause":
      case "gToggle":
        return toggle();
      case "next":
      case "gNext":
        return step(1);
      case "prev":
      case "gPrev":
        return step(-1);
      case "gShow":
        return isTauri && import("@tauri-apps/api/core").then(({ invoke }) => invoke("show_main_window"));
      case "volUp":
        setMuted(false);
        return setVolume((v) => Math.min(1, Math.round((v + 0.05) * 100) / 100));
      case "volDown":
        return setVolume((v) => Math.max(0, Math.round((v - 0.05) * 100) / 100));
      case "mute":
        return setMuted((m) => !m);
      case "like":
        return toggleLike();
      case "favorite":
        return station && toggleFavorite(station.id);
      case "mini":
        return toggleMini();
      case "palette":
        return setPaletteOpen((o) => !o);
    }
  };
  const actionRef = useRef(runAction);
  actionRef.current = runAction;
  useGlobalShortcuts(shortcuts, (a) => actionRef.current(a));

  const shortcutsRef = useRef(shortcuts);
  shortcutsRef.current = shortcuts;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      const typing = !!el?.closest("input, textarea, [contenteditable], [data-recording]");
      let combo = comboFromEvent(e);
      if (!combo) return;
      // In the Persian (right-to-left) layout the arrow keys follow the screen: → is "previous".
      if (document.documentElement.dir === "rtl") combo = combo.replace(/ArrowLeft$|ArrowRight$/, (k) => (k === "ArrowLeft" ? "ArrowRight" : "ArrowLeft"));
      const norm = normalize(combo);
      const hit = SHORTCUTS.find((sc) => sc.scope === "app" && shortcutsRef.current[sc.id] && normalize(shortcutsRef.current[sc.id]) === norm);
      if (!hit) return;
      // Plain keys stay with text fields, sliders, tabs and menus; shortcuts with ⌘/Ctrl work everywhere.
      const plain = !combo.includes("CommandOrControl") && !combo.includes("Control");
      if (plain && (typing || el?.closest("[role=slider], [role=tab], [role=menu], [role=listbox], [role=dialog]"))) return;
      if (hit.id === "playPause" && el?.tagName === "BUTTON" && plain) return;
      e.preventDefault();
      actionRef.current(hit.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // ⌘K: everything you can play or do, in one list.
  const paletteItems: PaletteItem[] = useMemo(() => {
    const t = i18n.t;
    const sc = (a: ShortcutAction) => (shortcuts[a] ? formatCombo(shortcuts[a]) : undefined);
    const go = (f: Filter) => {
      setFilter(f);
      setTab("stations");
    };
    const actions: PaletteItem[] = [
      { id: "a-play", group: "action", label: player.isActive ? t("pause") : t("play"), hint: sc("playPause"), icon: <PlayIcon width={15} height={15} />, run: toggle },
      { id: "a-next", group: "action", label: t("nextStation"), hint: sc("next"), icon: <NextIcon width={15} height={15} />, run: () => step(1) },
      { id: "a-prev", group: "action", label: t("prevStation"), hint: sc("prev"), icon: <PrevIcon width={15} height={15} />, run: () => step(-1) },
      { id: "a-mini", group: "action", label: t("miniPlayer"), hint: sc("mini"), icon: <MiniIcon width={16} height={16} />, run: toggleMini },
      { id: "a-sleep", group: "action", label: t("actionSleep"), icon: <SleepIcon width={16} height={16} />, run: () => sleep.start(30) },
      { id: "a-theme", group: "action", label: t("actionTheme"), icon: <SunIcon width={16} height={16} />, run: () => transitionTheme(() => setTheme(dark ? "light" : "dark")) },
      { id: "a-lang", group: "action", label: t("actionLanguage"), keywords: "language زبان english فارسی", icon: <LanguagesIcon width={16} height={16} />, run: () => transitionLanguage(() => setLang(lang === "en" ? "fa" : "en")) },
      { id: "a-add", group: "action", label: t("addStation"), icon: <PlusIcon width={16} height={16} />, run: () => setAddOpen(true) },
      { id: "a-countries", group: "action", label: t("allCountries"), icon: <Flag code="world" />, run: () => setCountriesOpen(true) },
      { id: "a-settings", group: "action", label: t("actionSettings"), icon: <GearIcon width={16} height={16} />, run: () => setSettingsOpen(true) },
      ...(station ? [{ id: "a-close", group: "action", label: t("closeStation"), icon: <CloseIcon width={14} height={14} />, run: closeStation }] : []),
    ];
    const moods: PaletteItem[] = MOODS.map((m) => ({ id: `m-${m}`, group: "mood", label: t(moodKey(m)), keywords: m, icon: MOOD_ICONS[m], run: () => go(m) }));
    const countries: PaletteItem[] = pinnedCountries.map((c) => ({
      id: `c-${c}`,
      group: "country",
      label: countryLabel(c, lang, t),
      keywords: `${c} ${countryDisplayName(c, "en")}`,
      icon: <Flag code={c} />,
      run: () => go(`country:${c}`),
    }));
    const stations: PaletteItem[] = allStations.map((st) => ({
      id: `s-${st.id}`,
      group: "station",
      label: st.name,
      hint: st.network,
      keywords: `${st.tagline} ${st.moods.join(" ")}`,
      station: st,
      run: () => selectStation(st),
    }));
    return [...stations, ...actions, ...moods, ...countries];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i18n, shortcuts, player.isActive, station, allStations, pinnedCountries, dark, lang]);

  // Live video: theater mode (large, with an ambient glow) and full screen.
  const [playerScale, setPlayerScale] = useLocalState("yorha.playerScale", PLAYER_SCALE.default);
  const [theater, setTheater] = useState(false);
  const [ambientLight, setAmbientLight] = useLocalState("yorha.ambient", true);
  const [subtitleStyle, setSubtitleStyle] = useLocalState<SubtitleStyle>("yorha.subtitleStyle", DEFAULT_SUBTITLE_STYLE);
  useEffect(() => applySubtitleStyle(subtitleStyle), [subtitleStyle]);
  const [fullscreen, setFullscreenState] = useState(false);
  const changeFullscreen = useCallback((v: boolean) => {
    setFullscreenState(v);
    void setFullscreen(v);
  }, []);
  const closeTheater = useCallback(() => {
    setTheater(false);
    if (fullscreen) changeFullscreen(false);
  }, [fullscreen, changeFullscreen]);
  // Leave it when the video goes away or the mini player opens.
  useEffect(() => {
    if (theater && (!showVideo || mini)) closeTheater();
  }, [theater, showVideo, mini, closeTheater]);

  const epg = useEpg(station);
  // Casting: the device that's playing instead of this computer.
  const [casting, setCasting] = useState<string | null>(null);
  const castTo = async (d: CastDevice) => {
    if (!station || station.youtube) return;
    const url = station.tv?.url ?? station.stream;
    const kind = station.tv || /\.m3u8?(\?|$)/i.test(url) ? "application/x-mpegURL" : /\.aac(\?|$)/i.test(url) ? "audio/aac" : /\.og[ga](\?|$)/i.test(url) ? "audio/ogg" : "audio/mpeg";
    const image = [track?.art, station.tv?.logo, station.podcast?.art].find((u) => u?.startsWith("http"));
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("cast_play", { host: d.host, port: d.port, url, contentType: kind, title: track?.title || station.name, subtitle: station.podcast ? station.name : track?.artist || station.network, image: image ?? null, live: !station.podcast });
      player.stop();
      setCasting(d.name);
    } catch (e) {
      notify("YoRHa FM", `${i18n.t("castFailed")} ${String(e)}`);
    }
  };
  const stopCast = () => {
    setCasting(null);
    import("@tauri-apps/api/core").then(({ invoke }) => invoke("cast_stop").catch(() => {}));
  };
  // A new station while casting stops the cast (the new one plays here).
  useEffect(() => {
    if (casting) stopCast();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [station?.id]);
  const recorder = useRecorder(useCallback((e: string) => notify("YoRHa FM", `${i18n.t("recordFailed")} ${e}`), [i18n]));
  const toggleRecord = () => {
    if (recorder.rec) return void recorder.stop();
    if (station && canRecord(station)) void streamFor(station, quality).then((url) => recorder.start(station, url));
  };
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
    onClose: closeStation,
    onTheater: () => setTheater(true),
    onFullscreen: () => {
      setTheater(true);
      changeFullscreen(true);
    },
    subtitleStyle,
    onSubtitleStyle: setSubtitleStyle,
    visualizer: sound.visualizer,
    epg,
    onMoods: setStationMoods,
    podcast: { media: player.media, speed: podSpeed, onSpeed: setPodSpeed },
    cast: {
      casting,
      canCast: !!station && !station.youtube,
      onCast: (d: CastDevice) => void castTo(d),
      onStop: stopCast,
      onAirPlay: () => {
        const el = (station?.tv ? tvEngine.videoElement : player.media()) as (HTMLMediaElement & { webkitShowPlaybackTargetPicker?: () => void }) | null;
        el?.webkitShowPlaybackTargetPicker?.();
      },
    },
  };

  return (
    <I18nContext.Provider value={i18n}>
      <DirectionProvider direction={dir}>
        <div className={cn("transition-opacity ease-out", switching ? "opacity-0 duration-150" : "opacity-100 duration-300")}>
          {/* As a plugin, the host app's own background shows through. */}
          {!mini && !isEmbedded && !(theater && station) && <Backdrop station={station} artSrc={art?.src} />}
        </div>
        {theater && station && !mini && (
          <VideoStage
            station={station.name}
            title={track?.title}
            art={art?.src}
            tv={!!station.tv}
            playing={player.status === "playing"}
            onToggle={toggle}
            fullscreen={fullscreen}
            onFullscreen={changeFullscreen}
            ambient={ambientLight}
            onAmbient={setAmbientLight}
            subtitleStyle={subtitleStyle}
            onSubtitleStyle={setSubtitleStyle}
            onClose={closeTheater}
          />
        )}
        <YouTubeHost active={showVideo} tv={!!station?.tv} opacity={switching ? 0 : mini ? miniAlpha : 1} />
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
        {!onboarded && !mini && (
          <Onboarding
            lang={lang}
            onLang={(v) => transitionLanguage(() => setLang(v), { snapshot: false })}
            theme={theme}
            onTheme={(v) => transitionTheme(() => setTheme(v), undefined, undefined, { snapshot: false })}
            quality={quality}
            onQuality={setQuality}
            discord={discordOn}
            onDiscord={setDiscordOn}
            miniAutoHide={miniAutoHide}
            onMiniAutoHide={setMiniAutoHide}
            name={userName}
            onName={setUserName}
            onDone={() => {
              setOnboarded(true);
              if (newInstall != null) setInstallStamp(newInstall);
              // A first install has nothing new to show; after an update, What's New comes next.
              if (installStamp == null && seenVersion == null) setSeenVersion(releaseLine(__APP_VERSION__));
            }}
          />
        )}
        <WhatsNew open={showNews && !mini} version={__APP_VERSION__} onClose={() => setSeenVersion(releaseLine(__APP_VERSION__))} />
        {recorder.saved && <SavedNotice info={recorder.saved} onClose={recorder.dismiss} />}
        <ShareDialog input={shareInput} onClose={() => setShareInput(null)} />
        <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} items={paletteItems} />
        <CountriesDialog
          open={countriesOpen}
          onOpenChange={setCountriesOpen}
          pinned={pinnedCountries}
          onToggle={(code) => setPinnedCountries((list) => (list.includes(code) ? list.filter((c) => c !== code) : [...list, code]))}
          onPick={(code) => {
            pinCountry(code);
            setFilter(`country:${code}`);
            setTab("stations");
          }}
        />
        <RemoveStationDialog station={removing} onCancel={() => setRemoving(null)} onConfirm={removeStation} />
        <div
          data-app-layout
          className={cn(
            "flex h-dvh transition-[opacity,scale] ease-out",
            // Scale only while switching: a resting transform would break the glass blur and fixed elements.
            switching ? "scale-[0.97] opacity-0 duration-150" : "opacity-100 duration-300",
            // Under the theater view nothing of the app shows: skip drawing it (its glass blurs are costly behind video).
            theater && station && !mini && "invisible",
          )}
        >
          {mini ? (
            <div className="min-w-0 flex-1">
              <MiniPlayer
                {...playerProps}
                liked={isLiked}
                onLike={toggleLike}
                onExpand={toggleMini}
                timer={timerText ?? undefined}
                opacity={miniAlpha}
                volume={volume}
                muted={muted}
                onVolume={(v) => {
                  setVolume(v);
                  if (v > 0) setMuted(false);
                }}
                onMute={() => setMuted((m) => !m)}
              />
            </div>
          ) : (
            <>
              {!isEmbedded && <Sidebar
                filter={filter}
                query={query}
                onFilter={(f) => {
                  if (f === filter) setNavTick((n) => n + 1);
                  setFilter(f);
                  setTab("stations");
                }}
                onQuery={(v) => {
                  setQuery(v);
                  setTab("stations");
                }}
                onAddStation={() => setAddOpen(true)}
                onAllCountries={() => setCountriesOpen(true)}
                countries={pinnedCountries}
                onCountries={setPinnedCountries}
              />}
              <main className="flex min-w-0 flex-1 flex-col">
                <TopBar
                  nav={
                    isEmbedded ? (
                      <EmbedNav
                        filter={filter}
                        query={query}
                        onFilter={(f) => {
                          if (f === filter) setNavTick((n) => n + 1);
                          setFilter(f);
                          setTab("stations");
                        }}
                        onQuery={(v) => {
                          setQuery(v);
                          setTab("stations");
                        }}
                        onAddStation={() => setAddOpen(true)}
                        onAllCountries={() => setCountriesOpen(true)}
                        countries={pinnedCountries}
                      />
                    ) : undefined
                  }
                  greeting={greetingOn && name ? makeGreeting(lang, name, greetSeed) : ""}
                  lang={lang}
                  onLang={setLang}
                  dark={dark}
                  onDark={(d) => setTheme(d ? "dark" : "light")}
                  onMini={toggleMini}
                  focus={<FocusPanel pomodoro={pomodoro} ambient={ambient} onAmbient={setAmbientLevel} />}
                  recording={recorder.rec && <RecordingPill rec={recorder.rec} onStop={() => void recorder.stop()} />}
                  sleep={<SleepTimer left={sleep.left} onStart={sleep.start} onCancel={sleep.cancel} />}
                  settings={
                    <SettingsDialog
                      theme={theme}
                      onTheme={(v) => transitionTheme(() => setTheme(v), undefined, undefined, { snapshot: false })}
                      lang={lang}
                      onLang={(v) => transitionLanguage(() => setLang(v), { snapshot: false })}
                      miniAutoHide={miniAutoHide}
                      onMiniAutoHide={setMiniAutoHide}
                      miniOpacity={miniOpacity}
                      onMiniOpacity={setMiniOpacity}
                      quality={quality}
                      onQuality={setQuality}
                      hiddenCount={hiddenIds.length}
                      onRestoreHidden={() => setHiddenIds([])}
                      discord={discordOn} onDiscord={setDiscordOn} lastfm={lastfmOn} onLastfm={setLastfmOn} lastfmLove={lastfmLoveOn} onLastfmLove={setLastfmLoveOn}
                      sound={sound} onSound={setSound}
                      spotify={spotifySave} onSpotify={setSpotifySave}
                      schedules={schedules} onSchedules={setSchedules} scheduleStations={[...favoriteStations, ...allStations.filter((x) => !favorites.includes(x.id) && !x.directory)]}
                      toast={toastOn} onToast={setToastOn} toastOpacity={toastOpacity} onToastOpacity={setToastOpacity}
                      open={settingsOpen} onOpenChange={setSettingsOpen}
                      shortcuts={shortcuts} onShortcuts={setShortcuts}
                      userName={userName} onUserName={setUserName} greeting={greetingOn} onGreeting={setGreetingOn}
                      walk={walkReminder} onWalk={setWalkReminder} water={waterReminder} onWater={setWaterReminder}
                      remindOnlyPlaying={remindOnlyPlaying} onRemindOnlyPlaying={setRemindOnlyPlaying} />}
                />
                {filter === "tv" ? (
                  // Live TV: the channel list down the side and a large player beside it.
                  <div className="flex min-h-0 flex-1 gap-4 px-4 pb-4">
                    <aside className="glass flex w-[min(25rem,42%)] shrink-0 flex-col rounded-3xl p-4">
                      <TVBrowser
                        compact
                        currentId={station?.id ?? null}
                        playing={player.status === "playing"}
                        onPlay={playChannel}
                        onList={(l) => (tvList.current = l)}
                        favorites={tvFavorites}
                        onToggleFavorite={toggleTvFavorite}
                        recent={tvRecent}
                      />
                    </aside>
                    <section className="glass flex min-w-0 flex-1 flex-col rounded-3xl p-5">
                      <TVPlayerPanel
                        station={station}
                        showVideo={showVideo}
                        status={player.status}
                        active={player.isActive}
                        volume={volume}
                        muted={muted}
                        onToggle={toggle}
                        onPrev={() => step(-1)}
                        onNext={() => step(1)}
                        onVolume={(v) => {
                          setVolume(v);
                          if (v > 0) setMuted(false);
                        }}
                        onMute={() => setMuted((m) => !m)}
                        onClose={closeStation}
                        onTheater={() => setTheater(true)}
                        onFullscreen={() => {
                          setTheater(true);
                          changeFullscreen(true);
                        }}
                        favorite={!!station && tvFavorites.some((c) => c.id === station.id)}
                        onFavorite={() => {
                          const ch = station && tvRecent.find((c) => c.id === station.id);
                          if (ch) toggleTvFavorite(ch);
                        }}
                        epg={epg}
                        elsewhere={station && !station.tv ? station.name : undefined}
                        extras={
                          <>
                            {station?.tv && showVideo && <SubtitlesMenu style={subtitleStyle} onStyle={setSubtitleStyle} className={iconButton} />}
                            {isTauri && station?.tv && <CastMenu canCast onCast={(d) => void castTo(d)} onAirPlay={playerProps.cast.onAirPlay} />}
                          </>
                        }
                      />
                    </section>
                  </div>
                ) : (
                  <>
                {/* Nothing on: the library gets the whole height (For You and the shelves are the way in). */}
                {station && (
                <NowPlaying
                    scale={playerScale}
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
                    onShare={() => openShare()}
                    record={canRecord(station) || recorder.rec?.stationId === station?.id ? { recording: !!recorder.rec, onToggle: toggleRecord } : undefined}
                    quick={
                      <QuickStrip
                        favorites={favoriteStations}
                        currentId={station?.id ?? null}
                        onSelect={selectStation}
                        onShowFavorites={() => {
                          setFilter("favorites");
                          setTab("stations");
                        }}
                      />
                    }
                    onStart={() => selectStation(STATIONS[0])}
                  />
                )}
                  {station && <PanelSplitter scale={playerScale} onScale={setPlayerScale} />}
                  <Library
                    tab={tab}
                    onTab={setTab}
                    custom={
                      filter === "podcasts" ? (
                        <PodcastBrowser
                          key={navTick}
                          following={podcasts}
                          onFollow={(pod, follow) => setPodcasts((prev) => (follow ? [pod, ...prev.filter((x) => x.feedUrl !== pod.feedUrl)] : prev.filter((x) => x.feedUrl !== pod.feedUrl)))}
                          onPlay={playEpisode}
                          currentGuid={station?.podcast?.guid ?? null}
                          playing={player.status === "playing"}
                        />
                      ) : undefined
                    }
                    forYou={
                      filter === "all" && !q && !countryId
                        ? (() => {
                            const fy = forYou(stats, allStations);
                            return {
                              title: i18n.t("forYou"),
                              body: i18n.t(fy.usual.length ? "forYouBody" : "forYouNewBody").replace("{part}", i18n.t(`part_${fy.part}` as TKey)),
                              usual: fy.usual,
                              discover: fy.discover,
                            };
                          })()
                        : undefined
                    }
                    browse={
                      filter === "all" && !q
                        ? {
                            favorites: favoriteStations,
                            onFilter: (f) => {
                              setFilter(f);
                              setTab("stations");
                            },
                          }
                        : undefined
                    }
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
                    onMoods={setStationMoods}
                    countries={filter === "radio" && !q ? pinnedCountries : undefined}
                    onOpenCountry={(id) => {
                      setFilter(`country:${id}`);
                      setTab("stations");
                    }}
                    view={countryId ? countryView : libraryView}
                    onView={countryId ? setCountryView : setLibraryView}
                    listStatus={countryId ? country.status : undefined}
                    listNote={countryId ? i18n.t("fromDirectory") : undefined}
                    onRetryList={country.retry}
                    onToggleFavorite={(id) => {
                      const s = visibleStations.find((x) => x.id === id);
                      if (s) keepDirectoryStation(s);
                      setFavorites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
                    }}
                    onClearHistory={() => setSeen([])}
                    directory={directorySearch}
                    onAllCountries={() => setCountriesOpen(true)}
                    lyrics={<LyricsPanel status={lyrics.status} lyrics={lyrics.lyrics} elapsed={player.isActive ? progress?.elapsed : undefined} onShare={openShare} />}
                    stats={
                      <StatsPanel
                        stats={stats}
                        name={name}
                        onShareRecap={(recap) =>
                          setShareInput({
                            title: "",
                            artist: "",
                            station: "",
                            color: art?.color && isColorful(art.color) ? art.color : hexToRgb(station?.color ?? "#c4623f"),
                            glyph: "",
                            lines: [],
                            label: name ? i18n.t("recapLabelNamed").replace("{n}", name) : i18n.t("recapLabel"),
                            footer: name ? shareFooter(lang, name) : i18n.t("cardFooter"),
                            recap,
                          })
                        }
                      />
                    }
                    onUnlike={(t) => {
                      lastfmLove(t, false);
                      setLiked((prev) => prev.filter((l) => !(trackKey(l) === trackKey(t) && l.likedAt === t.likedAt)));
                    }}
                  />
                  </>
                )}
              </main>
            </>
          )}
        </div>
      </DirectionProvider>
    </I18nContext.Provider>
  );
}
