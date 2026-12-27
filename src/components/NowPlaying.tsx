import type { NowPlaying as NowPlayingData } from "../metadata";
import type { Mood, Station } from "../stations";
import type { PlayerStatus } from "../usePlayer";
import { useI18n } from "../i18n";
import { cn } from "../cn";
import { StationArt } from "./StationArt";
import { Transport, Volume, iconButton } from "./Controls";
import { MoreMenu } from "./MoreMenu";
import { PodcastControls } from "./PodcastControls";
import { CastMenu, type CastDevice } from "./CastMenu";
import { isTauri } from "../platform";
import { Menu } from "@base-ui/react/menu";
import type { Programme } from "../useEpg";
import { Visualizer } from "./Visualizer";
import { RecordButton } from "./Recording";
import { soundEngine } from "../sound";
import { SubtitlesMenu, type SubtitleStyle } from "./Subtitles";
import { fmtTime, useProgress } from "../useProgress";
import { ytEngine } from "../youtube";
import { CloseIcon, HeartIcon, RadioIcon, TheaterIcon, FullscreenIcon, ListIcon, ChromecastIcon } from "./Icons";

interface Props {
  station: Station | null;
  np: NowPlayingData | null;
  artSrc?: string;
  /** A YouTube video is loaded and should be shown in place of the cover. */
  showVideo: boolean;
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
  onRetry: () => void;
  onStart: () => void;
  /** Stop and deselect the station. */
  onClose: () => void;
  /** Live video: open theater mode, or go straight to full screen. */
  onTheater?: () => void;
  onFullscreen?: () => void;
  subtitleStyle?: SubtitleStyle;
  /** Play on another device (Chromecast, AirPlay). */
  cast?: { casting: string | null; canCast: boolean; onCast: (d: CastDevice) => void; onStop: () => void; onAirPlay: () => void };
  /** Podcast episodes: seek, skip and speed. */
  podcast?: { media: () => HTMLMediaElement | null; speed: number; onSpeed: (s: number) => void };
  /** Live TV: the program guide (now, next, later). */
  epg?: { now: number; current: Programme | null; next: Programme | null; upcoming: Programme[] };
  /** Show the visualizer over the cover (radio through the sound graph only). */
  visualizer?: boolean;
  onSubtitleStyle?: (s: SubtitleStyle) => void;
  onMoods: (s: Station, moods: Mood[] | null) => void;
  /** Player size from the splitter: 1 is the default. */
  scale?: number;
  onShare: () => void;
  /** Radio: record the stream to a file. */
  record?: { recording: boolean; onToggle: () => void };
  /** Rendered between the volume control and the like / more buttons. */
  quick?: React.ReactNode;
}

/** "20:30" in the reader's clock and digits. */
export const clock = (unix: number, lang: string) =>
  new Intl.DateTimeFormat(lang === "fa" ? "fa-IR" : "en-GB", { hour: "2-digit", minute: "2-digit" }).format(new Date(unix * 1000));

/** The channel's program guide: what's on now and the rest of the day. */
export function GuideMenu({ upcoming, now }: { upcoming: Programme[]; now: number }) {
  const { t, lang } = useI18n();
  return (
    <Menu.Root>
      <Menu.Trigger className={iconButton} aria-label={t("epgGuide")} title={t("epgGuide")}>
        <ListIcon />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="z-50 outline-none" sideOffset={6} align="end">
          <Menu.Popup className="glass-thin max-h-[min(var(--available-height),26rem)] w-80 origin-(--transform-origin) overflow-y-auto rounded-xl p-1.5 text-ink transition-[scale,opacity] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <p className="px-2.5 pt-1 pb-1.5 text-xs font-semibold text-stone-500 dark:text-stone-400">{t("epgGuide")}</p>
            {upcoming.map((pr) => {
              const on = pr.start <= now && pr.stop > now;
              return (
                <Menu.Item key={pr.start} className={cn("flex cursor-default gap-3 rounded-lg px-2.5 py-2 outline-none data-highlighted:bg-stone-900/5 dark:data-highlighted:bg-white/10", on && "bg-accent/10")}>
                  <span className={cn("w-11 shrink-0 pt-0.5 text-xs tabular-nums", on ? "font-semibold text-accent" : "text-stone-500 dark:text-stone-400")} dir="ltr">
                    {clock(pr.start, lang)}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="text-sm font-medium" dir="auto">
                      {pr.title}
                    </span>
                    {pr.desc && (
                      <span className="line-clamp-2 text-xs text-stone-500 dark:text-stone-400" dir="auto">
                        {pr.desc}
                      </span>
                    )}
                  </span>
                </Menu.Item>
              );
            })}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** What's on now (with progress) and next, from the program guide. */
export function EpgNow({ epg, className }: { epg: NonNullable<Props["epg"]>; className?: string }) {
  const { t, lang } = useI18n();
  if (!epg.current) return null;
  return (
                <div className={cn("flex max-w-lg flex-col gap-1 pt-1", className)}>
                  <p className="flex min-w-0 items-baseline gap-2 text-sm">
                    <span className="shrink-0 text-xs font-semibold text-accent uppercase">{t("epgNow")}</span>
                    <span className="truncate font-medium" dir="auto" title={epg.current.desc || epg.current.title}>
                      {epg.current.title}
                    </span>
                    <span className="shrink-0 text-xs text-stone-500 tabular-nums dark:text-stone-400" dir="ltr">
                      {clock(epg.current.start, lang)}–{clock(epg.current.stop, lang)}
                    </span>
                  </p>
                  <div className="h-1 overflow-hidden rounded-full bg-stone-900/10 dark:bg-white/15" aria-hidden>
                    <div
                      className="h-full origin-left bg-accent rtl:origin-right"
                      style={{ transform: `scaleX(${Math.min(1, Math.max(0, (epg.now - epg.current.start) / (epg.current.stop - epg.current.start)))})` }}
                    />
                  </div>
                  {epg.next && (
                    <p className="flex min-w-0 items-baseline gap-2 text-xs text-stone-500 dark:text-stone-400">
                      <span className="shrink-0 font-semibold uppercase">{t("epgNext")}</span>
                      <span className="truncate" dir="auto">
                        {epg.next.title}
                      </span>
                      <span className="shrink-0 tabular-nums" dir="ltr">
                        {clock(epg.next.start, lang)}
                      </span>
                    </p>
                  )}
                </div>
              );
}

export function NowPlaying(p: Props) {
  const { t, lang, num } = useI18n();
  const progress = useProgress(p.np);

  if (!p.station) {
    return (
      <section className="glass mx-4 flex flex-col items-center justify-center gap-3 rounded-3xl px-8 py-14 text-center">
        <div className="flex size-16 items-center justify-center rounded-full bg-stone-900/5 text-stone-500 dark:bg-white/10 dark:text-stone-400">
          <RadioIcon width={28} height={28} />
        </div>
        <h1 className="font-display text-3xl font-medium text-balance">{t("pickStation")}</h1>
        <p className="max-w-sm text-sm text-pretty text-stone-600 dark:text-stone-400">{t("pickStationHint")}</p>
        <button
          onClick={p.onStart}
          className="mt-2 h-10 rounded-full bg-accent px-6 text-sm font-semibold text-on-accent shadow-lg shadow-accent/30 transition-transform duration-150 ease-out hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {t("startListening")}
        </button>
      </section>
    );
  }

  const s = p.station;
  const track = p.np?.track ?? null;
  const loadingMeta = !p.np;
  const playing = p.status === "playing";

  return (
    <section className="glass relative mx-4 rounded-3xl p-6" style={{ ["--np" as string]: p.scale ?? 1 }}>
      <button
        className={cn(iconButton, "absolute end-3 top-3 size-8 text-stone-500 dark:text-stone-400")}
        onClick={p.onClose}
        aria-label={t("closeStation")}
        title={t("closeStation")}
      >
        <CloseIcon width={15} height={15} />
      </button>
      <div className="flex items-end gap-8">
        {p.showVideo ? (
          <div data-yt-slot className="aspect-video w-[min(calc(24rem*var(--np)),42vw)] shrink-0 rounded-2xl bg-black shadow-2xl shadow-stone-900/25" />
        ) : (
          <div className="relative shrink-0">
            <StationArt station={s} src={p.artSrc} size="lg" className="sheen size-[min(calc(12rem*var(--np)),26vw)] rounded-2xl shadow-2xl shadow-stone-900/25" />
            <Visualizer
              active={!!p.visualizer && playing && !!soundEngine.active && !s.youtube && !s.tv}
              className="inset-x-3 bottom-3 h-[38%] [mask-image:linear-gradient(to_top,black_70%,transparent)]"
            />
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-1 pb-1">
          <div className="flex items-center gap-2 text-sm text-stone-600 dark:text-stone-400">
            <span
              className={cn(
                "inline-flex h-5 items-center gap-1.5 rounded px-1.5 text-xs font-semibold",
                s.podcast ? "bg-accent/15 text-accent" : playing ? "bg-red-600 text-white" : "bg-stone-900/10 text-stone-600 dark:bg-white/15 dark:text-stone-300",
              )}
            >
              {s.podcast ? t("podcastBadge") : t("live")}
            </span>
            <span className="truncate">
              {[s.name, s.network.replace(/^[\s,·]+|[\s,·]+$/g, "")].filter(Boolean).join(" · ")}
            </span>
          </div>

          {loadingMeta ? (
            <div className="flex flex-col gap-2 pt-2" aria-hidden>
              <div className="h-8 w-2/3 rounded-md bg-stone-900/10 dark:bg-white/10" />
              <div className="h-5 w-1/3 rounded-md bg-stone-900/10 dark:bg-white/10" />
            </div>
          ) : (
            <>
              <h1
                className={cn(
                  "line-clamp-2 font-display font-medium text-balance select-text rtl:text-right",
                  // Persian and Arabic letters reach higher and lower: tight lines would overlap.
                  /[\u0600-\u06FF]/.test(track?.title ?? "") ? "leading-normal" : "leading-tight",
                  // Episode names and long titles get a smaller size, so two lines hold them.
                  s.podcast || (track?.title?.length ?? 0) > 48
                    ? "text-[calc(1.625rem*(0.6+0.4*var(--np)))]"
                    : "text-[calc(2.25rem*(0.55+0.45*var(--np)))]",
                )}
                dir="auto"
                title={track?.title}
              >
                {track?.title || t("unknownTrack")}
              </h1>
              <p className="truncate text-xl text-accent select-text rtl:text-right" dir="auto">
                {track ? track.artist || "—" : t("unknownArtist")}
              </p>
              {p.cast?.casting && (
                <p className="mt-1 inline-flex w-fit items-center gap-2 rounded-full bg-accent/12 py-1 ps-3 pe-1 text-sm text-accent">
                  <ChromecastIcon width={14} height={14} />
                  {t("castPlayingOn").replace("{d}", p.cast.casting)}
                  <button className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" onClick={p.cast.onStop}>
                    {t("castStop")}
                  </button>
                </p>
              )}
              {s.podcast && p.podcast && <PodcastControls media={p.podcast.media} speed={p.podcast.speed} onSpeed={p.podcast.onSpeed} />}
              {s.tv && p.epg?.current && <EpgNow epg={p.epg} />}
              {track?.album && (
                <p className="truncate text-sm text-stone-600 rtl:text-right dark:text-stone-400" dir="auto">
                  {track.album}
                </p>
              )}
            </>
          )}

          {(p.status === "loading" || p.status === "retrying") && (
            <p className="pt-1 text-sm text-stone-600 dark:text-stone-400" role="status">
              {p.status === "loading" ? t("connecting") : t("streamError")}
            </p>
          )}
          {p.status === "error" && (
            <p className="flex items-center gap-3 pt-1 text-sm text-red-600 dark:text-red-400" role="alert">
              {s.tv ? t("tvError") : s.youtube ? t("youtubeOffline") : t("streamFailed")}
              {s.youtube && ytEngine.lastError && <span className="text-xs opacity-80">({ytEngine.lastError})</span>}
              <button onClick={p.onRetry} className="font-semibold underline underline-offset-2">
                {t("retry")}
              </button>
            </p>
          )}

          {progress && p.active && (
            <div className="flex max-w-md items-center gap-3 pt-3 text-xs text-stone-500 tabular-nums dark:text-stone-400" dir="ltr">
              <span>{num(fmtTime(progress.elapsed))}</span>
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-stone-900/10 dark:bg-white/15">
                <div className="h-full origin-left bg-accent" style={{ transform: `scaleX(${progress.pct / 100})` }} />
              </div>
              <span>{num(fmtTime(progress.duration))}</span>
            </div>
          )}
        </div>
      </div>

      {/* Size container: the quick strip and listener count drop out as space runs out. */}
      <div className="@container mt-5">
        <div className="flex items-center gap-x-5 gap-y-3">
        <Transport status={p.status} active={p.active} onToggle={p.onToggle} onPrev={p.onPrev} onNext={p.onNext} />
        <Volume volume={p.volume} muted={p.muted} onVolume={p.onVolume} onMute={p.onMute} />
        {p.quick}
        <div className="ms-auto flex shrink-0 items-center gap-1">
          {p.np?.listeners !== undefined && (
            <span className="me-2 text-xs whitespace-nowrap text-stone-500 tabular-nums @max-[860px]:hidden dark:text-stone-400">
              {num(p.np.listeners.toLocaleString(lang === "fa" ? "fa-IR" : "en-US"))} {t("listeners")}
            </span>
          )}
          {p.record && <RecordButton recording={p.record.recording} onToggle={p.record.onToggle} />}
          {isTauri && p.cast && <CastMenu canCast={p.cast.canCast} onCast={p.cast.onCast} onAirPlay={p.cast.onAirPlay} />}
          {s.tv && p.epg && p.epg.upcoming.length > 0 && <GuideMenu upcoming={p.epg.upcoming} now={p.epg.now} />}
          {s.tv && p.showVideo && p.subtitleStyle && p.onSubtitleStyle && <SubtitlesMenu style={p.subtitleStyle} onStyle={p.onSubtitleStyle} className={iconButton} />}
          {p.showVideo && p.onTheater && (
            <button className={iconButton} onClick={p.onTheater} aria-label={t("theaterMode")} title={t("theaterMode")}>
              <TheaterIcon />
            </button>
          )}
          {p.showVideo && p.onFullscreen && (
            <button className={iconButton} onClick={p.onFullscreen} aria-label={t("fullScreen")} title={t("fullScreen")}>
              <FullscreenIcon />
            </button>
          )}
          {track && (
            <button
              className={cn(iconButton, p.liked && "text-accent hover:text-accent dark:text-accent dark:hover:text-accent")}
              onClick={p.onLike}
              aria-pressed={p.liked}
              aria-label={p.liked ? t("unlike") : t("like")}
              title={p.liked ? t("unlike") : t("like")}
            >
              <HeartIcon filled={p.liked} />
            </button>
          )}
          <MoreMenu station={s} track={track} onShare={p.onShare} onMoods={p.onMoods} />
        </div>
        </div>
      </div>
    </section>
  );
}
