import { memo, useMemo, useRef, useState, type ReactNode } from "react";
import { Tabs } from "@base-ui/react/tabs";
import type { Track } from "../metadata";
import { MOODS, type Mood, type Station } from "../stations";
import { MOOD_ICONS } from "./Sidebar";
import { moodKey, timeAgo, useI18n } from "../i18n";
import { openExternal } from "../platform";
import { cn } from "../cn";
import { useWheelX } from "../useWheelX";
import { StationArt } from "./StationArt";
import { Flag } from "./Flag";
import { countryLabel } from "../radioBrowser";
import { StationCover, assignCoverVariants } from "./StationCover";
import { searchLinks } from "./MoreMenu";
import { CheckIcon, CloseIcon, CopyIcon, SpotifyIcon, YoutubeIcon, GridIcon, HeartIcon, ListIcon, SearchIcon, SparklesIcon, SpeakerWaveIcon, TagIcon, StarIcon } from "./Icons";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { StationMoodsMenu } from "./StationMoodsMenu";
import { buttonDanger, buttonPrimary, buttonSecondary, buttonTinted, dialogBackdrop, dialogPopup } from "./AddStationDialog";
import { Toggle } from "@base-ui/react/toggle";

export type LikedTrack = Track & { station: string; likedAt: number };
export type LibraryTab = "stations" | "history" | "liked" | "lyrics" | "stats";
export type StationView = "grid" | "list";

interface Props {
  tab: LibraryTab;
  onTab: (t: LibraryTab) => void;
  title: string;
  stations: Station[];
  currentId: string | null;
  playing: boolean;
  favorites: string[];
  history: (Track & { station?: string })[];
  next?: Track | null;
  liked: LikedTrack[];
  onSelect: (s: Station) => void;
  onToggleFavorite: (id: string) => void;
  onRemove: (s: Station) => void;
  onMoods: (s: Station, moods: Mood[] | null) => void;
  /** Live TV: shown in place of the station list. */
  tv?: ReactNode;
  /** Another view (podcasts) in place of the station list; it scrolls with the panel. */
  custom?: ReactNode;
  /** All Stations without a search: show the library as shelves (by mood, video, radio) instead of one long grid. */
  browse?: { favorites: Station[]; onFilter: (f: "radio" | "video" | "favorites" | Mood) => void };
  /** Picks for this time of day (on All Stations, without a search). */
  forYou?: { title: string; body: string; usual: Station[]; discover: Station[] };
  /** Country sections load live; show their state. */
  listStatus?: "idle" | "loading" | "error" | "ready";
  listNote?: string;
  onRetryList?: () => void;
  /** On the Radio page: shortcuts to the country lists. */
  countries?: string[];
  /** Cards with artwork, or a compact text list. */
  view: StationView;
  onView: (v: StationView) => void;
  onOpenCountry?: (id: string) => void;
  onUnlike: (t: LikedTrack) => void;
  onClearHistory: () => void;
  /** Worldwide results for the current search. */
  directory?: { status: "idle" | "loading" | "error" | "ready"; stations: Station[] };
  /** Opens the list of every country. */
  onAllCountries?: () => void;
  /** Lyrics tab content. */
  lyrics: ReactNode;
  /** Stats tab content. */
  stats: ReactNode;
}

const tabClass =
  "flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap text-stone-600 outline-none select-none hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-accent data-active:text-stone-900 dark:text-stone-400 dark:hover:text-white dark:data-active:text-white";

/** An empty list: an icon, what goes here, and one way forward. */
function Empty({ icon, title, body, action }: { icon: ReactNode; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      <span className="mb-1 flex size-12 items-center justify-center rounded-2xl bg-stone-900/5 text-stone-500 dark:bg-white/10 dark:text-stone-400">{icon}</span>
      <p className="text-[15px] font-semibold text-balance">{title}</p>
      <p className="max-w-xs text-sm text-pretty text-stone-500 dark:text-stone-400">{body}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

const trackAction =
  "inline-flex size-8 items-center justify-center rounded-full text-stone-500 hover:bg-stone-900/5 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-accent dark:text-stone-400 dark:hover:bg-white/10 dark:hover:text-white";

/** Open the track in Spotify / YouTube Music, or copy "Artist — Title". Shown on hover. */
function TrackActions({ track }: { track: Track }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const q = encodeURIComponent([track.artist, track.title].filter(Boolean).join(" "));
  const copy = () => {
    navigator.clipboard?.writeText([track.artist, track.title].filter(Boolean).join(" — ")).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    });
  };
  return (
    <div className={cn("flex shrink-0 items-center opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100", copied && "opacity-100")}>
      <button className={trackAction} onClick={() => openExternal(`https://open.spotify.com/search/${q}`)} aria-label={t("openSpotify")} title={t("openSpotify")}>
        <SpotifyIcon width={16} height={16} />
      </button>
      <button className={trackAction} onClick={() => openExternal(`https://music.youtube.com/search?q=${q}`)} aria-label={t("openYouTube")} title={t("openYouTube")}>
        <YoutubeIcon width={16} height={16} />
      </button>
      <button className={cn(trackAction, copied && "text-emerald-600 dark:text-emerald-400")} onClick={copy} aria-label={copied ? t("copied") : t("copyTrack")} title={copied ? t("copied") : t("copyTrack")}>
        {copied ? <CheckIcon width={15} height={15} /> : <CopyIcon width={15} height={15} />}
      </button>
    </div>
  );
}

function TrackRow({ track, sub, action }: { track: Track; sub?: string; action?: React.ReactNode }) {
  return (
    <li className="group flex items-center gap-3 rounded-xl px-2 py-2 transition-colors duration-150 hover:bg-white/50 dark:hover:bg-white/5">
      <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-stone-900/5 text-stone-500 shadow-sm dark:bg-white/10 dark:text-stone-400">
        {track.art ? <img src={track.art} alt="" className="size-full object-cover" referrerPolicy="no-referrer" /> : "♪"}
      </div>
      <button
        className="flex min-w-0 flex-1 flex-col text-start focus-visible:outline-2 focus-visible:outline-accent"
        onClick={() => openExternal(searchLinks(track)[0].url)}
        title={`${track.artist} — ${track.title}`}
      >
        <span className="truncate text-sm rtl:text-right" dir="auto">
          {track.title}
        </span>
        <span className="truncate text-sm text-stone-500 rtl:text-right dark:text-stone-400" dir="auto">
          {track.artist}
        </span>
      </button>
      <TrackActions track={track} />
      {sub && <span className="shrink-0 text-xs text-stone-500 tabular-nums dark:text-stone-400">{sub}</span>}
      {action}
    </li>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-3 font-display text-xl font-medium">{children}</h3>;
}

/** A titled row of stations that scrolls sideways, with See All. */
function Shelf({ title, icon, wide, onAll, children }: { title: string; icon?: ReactNode; wide?: boolean; onAll: () => void; children: ReactNode }) {
  const { t } = useI18n();
  return (
    // Shelves off screen are skipped until they scroll into view (content-visibility): All Stations has hundreds of covers.
    // That also clips drawing to the shelf's box, so the box takes in the row's padding (the selected ring and hover lift).
    <section className="-mx-2 flex min-w-0 flex-col gap-2 [contain-intrinsic-size:auto_15rem] [content-visibility:auto]">
      <div className="flex items-center gap-2 px-2">
        {icon && <span className="text-accent [&_svg]:size-[18px]">{icon}</span>}
        <h3 className="font-display text-xl font-medium">{title}</h3>
        <button onClick={onAll} className="ms-auto rounded-md px-2 py-1 text-sm text-accent hover:bg-accent/10 focus-visible:outline-2 focus-visible:outline-accent">
          {t("seeAll")}
        </button>
      </div>
      <ul className={cn("flex snap-x scroll-px-2 gap-4 overflow-x-auto px-2 pt-1.5 pb-3 [&>li]:shrink-0 [&>li]:snap-start", wide ? "[&>li]:w-56" : "[&>li]:w-32")}>{children}</ul>
    </section>
  );
}

interface TileProps {
  s: Station;
  variant?: number;
  /** This station is the one loaded in the player. */
  current: boolean;
  /** It is playing (only true for the current station). */
  playing: boolean;
  fav: boolean;
  onSelect: (s: Station) => void;
  onToggleFavorite: (id: string) => void;
  onRemove: (s: Station) => void;
  onMoods: (s: Station, moods: Mood[] | null) => void;
}

// Memoized: a library has hundreds of these, and the app above re-renders for every clock tick and track change.
const StationTile = memo(function StationTile({ s, variant, current, playing, fav, onSelect, onToggleFavorite, onRemove, onMoods }: TileProps) {
  const { t } = useI18n();
  const artClass = cn(
    "sheen w-full rounded-xl shadow-md shadow-stone-900/15 transition-transform duration-200 ease-out group-hover:-translate-y-1 group-hover:shadow-xl group-has-[:focus-visible]:outline-2 group-has-[:focus-visible]:outline-offset-2 group-has-[:focus-visible]:outline-accent",
    current && "outline-2 outline-offset-2 outline-accent",
  );
  return (
    <li className="group relative">
      <button
        onClick={() => onSelect(s)}
        className="flex w-full flex-col gap-2 text-start focus-visible:outline-none"
        aria-current={current ? "true" : undefined}
      >
        {s.youtube ? (
          <div className={cn(artClass, "relative aspect-square overflow-hidden bg-stone-900")}>
            {/* Generated cover underneath: shows if the video has no thumbnail. */}
            <StationCover station={s} variant={variant} />
            <img
              src={`https://i.ytimg.com/vi/${s.youtube}/hqdefault.jpg`}
              alt=""
              draggable={false}
              referrerPolicy="no-referrer"
              // hqdefault is 4:3 with black bars above and below the 16:9 picture: zoom past them.
              className="relative size-full scale-[1.34] object-cover"
              onError={(e) => (e.currentTarget.style.visibility = "hidden")}
              onLoad={(e) => {
                // YouTube answers missing thumbnails with a 120×90 grey placeholder.
                if (e.currentTarget.naturalWidth <= 120) e.currentTarget.style.visibility = "hidden";
              }}
            />
            {/* Square like every cover, with a YouTube-red edge so videos stand out. */}
            <span className="pointer-events-none absolute inset-0 rounded-xl ring-2 ring-[#FF0033] ring-inset" aria-hidden />
            <span className="absolute start-2 bottom-2 inline-flex items-center gap-1 rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white uppercase">
              <span className="size-1.5 rounded-full bg-white" aria-hidden />
              {t("live")}
            </span>
          </div>
        ) : (
          <StationArt station={s} variant={variant} className={cn(artClass, "aspect-square")} />
        )}
        <span className="flex min-w-0 flex-col">
          <span className="flex items-center gap-1.5 truncate text-sm font-medium">
            {current && playing && <SpeakerWaveIcon width={14} height={14} className="shrink-0 text-accent" />}
            <span className="truncate">{s.name}</span>
          </span>
          <span className="truncate text-sm text-stone-500 dark:text-stone-400">{s.youtube ? s.tagline || s.network : s.network}</span>
        </span>
      </button>
      <button
        onClick={() => onToggleFavorite(s.id)}
        aria-label={fav ? t("unfavorite") : t("favorite")}
        title={fav ? t("unfavorite") : t("favorite")}
        aria-pressed={fav}
        className={cn(
          "absolute end-2 top-2 inline-flex size-8 items-center justify-center rounded-full bg-black/45 text-white focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-white",
          fav ? "opacity-100" : "opacity-0 group-hover:opacity-100",
        )}
      >
        <StarIcon filled={fav} width={15} height={15} />
      </button>
      <StationMoodsMenu
        station={s}
        onMoods={onMoods}
        className="absolute end-11 top-2 inline-flex size-8 items-center justify-center rounded-full bg-black/45 text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-white data-popup-open:opacity-100"
      >
        <TagIcon width={15} height={15} />
      </StationMoodsMenu>
      <button
        onClick={() => onRemove(s)}
        aria-label={`${t("remove")} ${s.name}`}
        title={t("removeStation")}
        className="absolute start-2 top-2 inline-flex size-8 items-center justify-center rounded-full bg-black/45 text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-white"
      >
        <CloseIcon width={14} height={14} />
      </button>
    </li>
  );
});

/** Compact text row: name, where it's from, tags. No artwork, so long lists stay light. */
const StationRow = memo(function StationRow({ s, current, playing, fav, onSelect, onToggleFavorite, onRemove, onMoods }: TileProps) {
  const { t } = useI18n();
  const small =
    "inline-flex size-8 shrink-0 items-center justify-center rounded-full text-stone-500 opacity-0 transition-opacity hover:bg-stone-900/5 hover:text-stone-900 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-accent dark:text-stone-400 dark:hover:bg-white/10 dark:hover:text-white";
  return (
    <li className={cn("group flex items-center gap-2 rounded-xl pe-1.5 transition-colors hover:bg-white/50 dark:hover:bg-white/5", current && "bg-accent/10 hover:bg-accent/15 dark:bg-accent/15")}>
      <button
        onClick={() => onSelect(s)}
        aria-current={current ? "true" : undefined}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2.5 text-start focus-visible:outline-2 focus-visible:outline-accent"
      >
        <span className={cn("size-2 shrink-0 rounded-full", current ? (playing ? "bg-red-500" : "bg-accent") : "bg-stone-900/15 dark:bg-white/20")} aria-hidden />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className={cn("truncate text-sm font-medium rtl:text-right", current && "text-accent")} dir="auto">
            {s.name}
          </span>
          <span className="truncate text-xs text-stone-500 rtl:text-right dark:text-stone-400" dir="auto">
            {[s.network, s.tagline].filter(Boolean).join(" · ")}
          </span>
        </span>
        {current && playing && <SpeakerWaveIcon width={15} height={15} className="shrink-0 text-accent" />}
      </button>
      <button
        onClick={() => onToggleFavorite(s.id)}
        aria-pressed={fav}
        aria-label={fav ? t("unfavorite") : t("favorite")}
        title={fav ? t("unfavorite") : t("favorite")}
        className={cn(small, fav && "text-amber-500 opacity-100 hover:text-amber-500 dark:text-amber-400")}
      >
        <StarIcon filled={fav} width={15} height={15} />
      </button>
      <StationMoodsMenu station={s} onMoods={onMoods} className={cn(small, "data-popup-open:opacity-100")}>
        <TagIcon width={15} height={15} />
      </StationMoodsMenu>
      <button onClick={() => onRemove(s)} aria-label={`${t("remove")} ${s.name}`} title={t("removeStation")} className={small}>
        <CloseIcon width={13} height={13} />
      </button>
    </li>
  );
});

export function Library(p: Props) {
  const { t, lang, num } = useI18n();
  const radio = p.stations.filter((s) => !s.youtube);
  const video = p.stations.filter((s) => s.youtube);
  // Neighbouring cards get different cover designs.
  const variants = assignCoverVariants([...radio, ...video]);
  const moodRow = useWheelX<HTMLElement>();
  // Callbacks that never change identity, so memoized tiles skip re-rendering.
  const latest = useRef(p);
  latest.current = p;
  const handlers = useMemo(
    () => ({
      onSelect: (s: Station) => latest.current.onSelect(s),
      onToggleFavorite: (id: string) => latest.current.onToggleFavorite(id),
      onRemove: (s: Station) => latest.current.onRemove(s),
      onMoods: (s: Station, moods: Mood[] | null) => latest.current.onMoods(s, moods),
    }),
    [],
  );
  const tileProps = (s: Station) => {
    const current = s.id === p.currentId;
    return { current, playing: current && p.playing, fav: p.favorites.includes(s.id), ...handlers };
  };
  return (
    <Tabs.Root value={p.tab} onValueChange={(v) => p.onTab(v as LibraryTab)} className="glass m-4 mt-3 flex min-h-0 flex-1 flex-col rounded-3xl pt-3">
      <Tabs.List className="relative z-0 mx-5 flex gap-1 border-b border-stone-900/10 pb-2 dark:border-white/10">
        <Tabs.Tab value="stations" className={tabClass}>
          {p.title}
        </Tabs.Tab>
        <Tabs.Tab value="history" className={tabClass}>
          {t("recentlyPlayed")}
        </Tabs.Tab>
        <Tabs.Tab value="liked" className={tabClass}>
          {t("liked")}
          {p.liked.length > 0 && <span className="text-xs text-stone-500 tabular-nums">{num(p.liked.length)}</span>}
        </Tabs.Tab>
        <Tabs.Tab value="lyrics" className={tabClass}>
          {t("lyricsTab")}
        </Tabs.Tab>
        <Tabs.Tab value="stats" className={tabClass}>
          {t("statsTab")}
        </Tabs.Tab>
        {p.tab === "stations" && !p.tv && !p.custom && (
          <ToggleGroup
            aria-label={t("viewMode")}
            value={[p.view]}
            onValueChange={(v) => v[0] && p.onView(v[0] as StationView)}
            className="ms-auto flex items-center gap-0.5 rounded-lg bg-stone-900/5 p-0.5 dark:bg-white/10"
          >
            {(
              [
                ["grid", <GridIcon width={15} height={15} />, t("viewGrid")],
                ["list", <ListIcon width={15} height={15} />, t("viewList")],
              ] as const
            ).map(([v, icon, label]) => (
              <Toggle
                key={v}
                value={v}
                aria-label={label}
                title={label}
                className="inline-flex size-7 items-center justify-center rounded-md text-stone-500 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-accent data-pressed:bg-white data-pressed:text-stone-900 data-pressed:shadow-sm dark:text-stone-400 dark:hover:text-white dark:data-pressed:bg-white/15 dark:data-pressed:text-white"
              >
                {icon}
              </Toggle>
            ))}
          </ToggleGroup>
        )}
        <Tabs.Indicator className="absolute top-0 left-0 -z-10 h-8 w-(--active-tab-width) translate-x-(--active-tab-left) rounded-lg bg-white/70 shadow-sm transition-[translate,width] duration-200 ease-out dark:bg-white/10" />
      </Tabs.List>

      <Tabs.Panel value="stations" className={cn("min-h-0 flex-1 px-5 py-4 outline-none", p.tv ? "flex flex-col overflow-hidden" : "overflow-y-auto")}>
        {p.tv ? (
          p.tv
        ) : p.custom ? (
          p.custom
        ) : (
          <>
        {p.listNote && <p className="mb-4 text-xs text-stone-500 dark:text-stone-400">{p.listNote}</p>}
        {p.listStatus === "loading" && p.view === "list" ? (
          <ul className="flex flex-col gap-1" aria-busy="true" aria-label={t("loadingStations")}>
            {Array.from({ length: 10 }, (_, i) => (
              <li key={i} className="flex flex-col gap-1.5 px-3 py-2.5">
                <div className="h-3.5 w-1/3 rounded bg-stone-900/[0.07] dark:bg-white/[0.07]" />
                <div className="h-3 w-1/2 rounded bg-stone-900/[0.05] dark:bg-white/[0.05]" />
              </li>
            ))}
          </ul>
        ) : p.listStatus === "loading" ? (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-x-4 gap-y-5" aria-busy="true" aria-label={t("loadingStations")}>
            {Array.from({ length: 12 }, (_, i) => (
              <li key={i} className="flex flex-col gap-2">
                <div className="aspect-square w-full rounded-xl bg-stone-900/[0.07] dark:bg-white/[0.07]" />
                <div className="h-3.5 w-3/4 rounded bg-stone-900/[0.07] dark:bg-white/[0.07]" />
              </li>
            ))}
          </ul>
        ) : p.listStatus === "error" ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-sm text-stone-600 dark:text-stone-400">{t("couldNotLoad")}</p>
            <button onClick={p.onRetryList} className={buttonPrimary}>
              {t("retry")}
            </button>
          </div>
        ) : p.stations.length === 0 && (!p.directory || p.directory.status === "idle" || (p.directory.status !== "loading" && p.directory.stations.length === 0)) ? (
          <Empty icon={<SearchIcon width={22} height={22} />} title={t("noResults")} body={t("noResultsBody")} />
        ) : (
          <div className="flex flex-col gap-6">
            {p.forYou && p.forYou.usual.length + p.forYou.discover.length > 0 && (
              <section className="rounded-2xl bg-gradient-to-br from-accent/12 to-transparent p-4 ring-1 ring-accent/15">
                <div className="mb-3 flex items-baseline gap-2">
                  <SparklesIcon width={16} height={16} className="shrink-0 self-center text-accent" />
                  <h3 className="font-display text-xl font-medium">{p.forYou.title}</h3>
                  <span className="truncate text-sm text-stone-500 dark:text-stone-400">{p.forYou.body}</span>
                </div>
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-x-4 gap-y-5">
                  {[...p.forYou.usual.slice(0, 2), ...p.forYou.discover].slice(0, 6).map((s) => (
                    <StationTile key={`fy-${s.id}`} s={s} variant={variants.get(s.id)} {...tileProps(s)} />
                  ))}
                </ul>
              </section>
            )}
            {p.countries && p.countries.length > 0 && (
              <section>
                <SectionTitle>{t("countries")}</SectionTitle>
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-3">
                  {p.countries.map((c) => (
                    <li key={c}>
                      <button
                        onClick={() => p.onOpenCountry?.(c)}
                        className="group flex w-full items-center gap-3 rounded-xl bg-white/60 p-3 text-start shadow-sm transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-accent dark:bg-white/[0.07]"
                      >
                        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent">
                          <Flag code={c} size="lg" />
                        </span>
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate text-sm font-semibold">{countryLabel(c, lang, t)}</span>
                          <span className="truncate text-xs text-stone-500 dark:text-stone-400">{t("countryCardBody")}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                  {p.onAllCountries && (
                    <li>
                      <button
                        onClick={p.onAllCountries}
                        className="group flex w-full items-center gap-3 rounded-xl bg-white/60 p-3 text-start shadow-sm transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-accent dark:bg-white/[0.07]"
                      >
                        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent">
                          <Flag code="world" size="lg" />
                        </span>
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate text-sm font-semibold">{t("allCountries")}</span>
                          <span className="truncate text-xs text-stone-500 dark:text-stone-400">{t("allCountriesBody")}</span>
                        </span>
                      </button>
                    </li>
                  )}
                </ul>
              </section>
            )}
            {p.browse && p.view === "grid" ? (
              <>
                <nav ref={moodRow} aria-label={t("moods")} className="-mx-1 flex gap-2 overflow-x-auto px-1 pt-0.5 pb-2">
                  {MOODS.filter((m) => p.stations.some((s) => s.moods.includes(m))).map((m) => (
                    <button
                      key={m}
                      onClick={() => p.browse!.onFilter(m)}
                      className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-white/60 px-3.5 text-sm font-medium shadow-sm shadow-stone-900/5 ring-1 ring-stone-900/5 transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-accent dark:bg-white/[0.07] dark:ring-white/10 dark:hover:bg-white/[0.12] [&_svg]:size-4 [&_svg]:text-accent"
                    >
                      {MOOD_ICONS[m]}
                      {t(moodKey(m))}
                    </button>
                  ))}
                </nav>
                {p.browse.favorites.length > 0 && (
                  <Shelf title={t("favorites")} onAll={() => p.browse!.onFilter("favorites")}>
                    {p.browse.favorites.slice(0, 14).map((s) => (
                      <StationTile key={`fav-${s.id}`} s={s} variant={variants.get(s.id)} {...tileProps(s)} />
                    ))}
                  </Shelf>
                )}
                {video.length > 0 && (
                  <Shelf title={t("sectionVideo")} onAll={() => p.browse!.onFilter("video")}>
                    {video.slice(0, 12).map((s) => (
                      <StationTile key={`v-${s.id}`} s={s} variant={variants.get(s.id)} {...tileProps(s)} />
                    ))}
                  </Shelf>
                )}
                {MOODS.map((m) => {
                  const list = radio.filter((s) => s.moods.includes(m));
                  return list.length ? (
                    <Shelf key={m} title={t(moodKey(m))} icon={MOOD_ICONS[m]} onAll={() => p.browse!.onFilter(m)}>
                      {list.slice(0, 14).map((s) => (
                        <StationTile key={`${m}-${s.id}`} s={s} variant={variants.get(s.id)} {...tileProps(s)} />
                      ))}
                    </Shelf>
                  ) : null;
                })}
                {radio.some((s) => !s.moods.length) && (
                  <Shelf title={t("sectionRadio")} onAll={() => p.browse!.onFilter("radio")}>
                    {radio.filter((s) => !s.moods.length).slice(0, 14).map((s) => (
                      <StationTile key={`r-${s.id}`} s={s} variant={variants.get(s.id)} {...tileProps(s)} />
                    ))}
                  </Shelf>
                )}
              </>
            ) : (
              <>
            {radio.length > 0 && (
              <section>
                {video.length > 0 && <SectionTitle>{t("sectionRadio")}</SectionTitle>}
                {p.view === "list" ? (
                  <ul className="flex flex-col gap-0.5">
                    {radio.map((s) => (
                      <StationRow key={s.id} s={s} {...tileProps(s)} />
                    ))}
                  </ul>
                ) : (
                  <ul className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-x-4 gap-y-5">
                    {radio.map((s) => (
                      <StationTile key={s.id} s={s} variant={variants.get(s.id)} {...tileProps(s)} />
                    ))}
                  </ul>
                )}
              </section>
            )}
            {video.length > 0 && (
              <section>
                {radio.length > 0 && <SectionTitle>{t("sectionVideo")}</SectionTitle>}
                {p.view === "list" ? (
                  <ul className="flex flex-col gap-0.5">
                    {video.map((s) => (
                      <StationRow key={s.id} s={s} {...tileProps(s)} />
                    ))}
                  </ul>
                ) : (
                  <ul className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-x-4 gap-y-5">
                    {video.map((s) => (
                      <StationTile key={s.id} s={s} variant={variants.get(s.id)} {...tileProps(s)} />
                    ))}
                  </ul>
                )}
              </section>
            )}
              </>
            )}
            {p.directory && p.directory.status !== "idle" && (
              <section>
                <SectionTitle>{t("directoryResults")}</SectionTitle>
                {p.directory.status === "loading" ? (
                  <p className="text-sm text-stone-500 dark:text-stone-400" role="status">
                    {t("searchingDirectory")}
                  </p>
                ) : p.directory.status === "error" ? (
                  <p className="text-sm text-stone-500 dark:text-stone-400">{t("couldNotLoad")}</p>
                ) : p.directory.stations.length === 0 ? (
                  <p className="text-sm text-stone-500 dark:text-stone-400">{t("noResults")}</p>
                ) : (
                  <ul className="flex flex-col gap-0.5">
                    {p.directory.stations.map((s) => (
                      <StationRow key={s.id} s={s} {...tileProps(s)} />
                    ))}
                  </ul>
                )}
              </section>
            )}
          </div>
        )}
          </>
        )}
      </Tabs.Panel>

      <Tabs.Panel value="history" className="min-h-0 flex-1 overflow-y-auto px-5 py-2 outline-none">
        {p.next && (
          <>
            <h3 className="pt-2 text-xs font-semibold text-stone-500 dark:text-stone-400">{t("upNext")}</h3>
            <ul>
              <TrackRow track={p.next} />
            </ul>
            <h3 className="pt-4 text-xs font-semibold text-stone-500 dark:text-stone-400">{t("recentlyPlayed")}</h3>
          </>
        )}
        {p.history.length === 0 ? (
          <Empty
            icon={<ListIcon width={22} height={22} />}
            title={t("nothingYet")}
            body={t("historyEmptyBody")}
            action={
              <button className={buttonTinted} onClick={() => p.onTab("stations")}>
                {t("browseStations")}
              </button>
            }
          />
        ) : (
          <>
            <ul>
              {p.history.map((tr, i) => (
                <TrackRow
                  key={`${tr.title}-${tr.playedAt ?? i}`}
                  track={tr}
                  sub={[tr.station, tr.playedAt ? timeAgo(tr.playedAt, t, lang) : null].filter(Boolean).join(" · ")}
                />
              ))}
            </ul>
            <div className="flex justify-center py-3">
              <AlertDialog.Root>
                <AlertDialog.Trigger className="text-xs text-stone-500 underline-offset-2 hover:text-stone-900 hover:underline dark:text-stone-400 dark:hover:text-white">
                  {t("clearHistory")}
                </AlertDialog.Trigger>
                <AlertDialog.Portal>
                  <AlertDialog.Backdrop className={dialogBackdrop} />
                  <AlertDialog.Popup className={dialogPopup}>
                    <div className="flex flex-col gap-1.5">
                      <AlertDialog.Title className="font-display text-2xl font-medium text-balance">{t("clearHistoryConfirm")}</AlertDialog.Title>
                      <AlertDialog.Description className="text-sm text-pretty text-stone-600 dark:text-stone-400">{t("clearHistoryBody")}</AlertDialog.Description>
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <AlertDialog.Close className={buttonSecondary}>{t("cancel")}</AlertDialog.Close>
                      <AlertDialog.Close className={buttonDanger} onClick={p.onClearHistory}>
                        {t("clearHistoryAction")}
                      </AlertDialog.Close>
                    </div>
                  </AlertDialog.Popup>
                </AlertDialog.Portal>
              </AlertDialog.Root>
            </div>
          </>
        )}
      </Tabs.Panel>

      <Tabs.Panel value="liked" className="min-h-0 flex-1 overflow-y-auto px-5 py-2 outline-none">
        {p.liked.length === 0 ? (
          <Empty
            icon={<HeartIcon width={22} height={22} />}
            title={t("likedEmptyTitle")}
            body={t("noLiked")}
            action={
              <button className={buttonTinted} onClick={() => p.onTab("stations")}>
                {t("browseStations")}
              </button>
            }
          />
        ) : (
          <ul>
            {p.liked.map((tr) => (
              <TrackRow
                key={`${tr.title}-${tr.likedAt}`}
                track={tr}
                sub={tr.station}
                action={
                  <button
                    className="inline-flex size-8 items-center justify-center rounded-full text-accent hover:bg-stone-900/5 dark:hover:bg-white/10"
                    onClick={() => p.onUnlike(tr)}
                    aria-label={t("unlike")}
                    title={t("unlike")}
                  >
                    <HeartIcon filled width={15} height={15} />
                  </button>
                }
              />
            ))}
          </ul>
        )}
      </Tabs.Panel>
      <Tabs.Panel value="lyrics" className="min-h-0 flex-1 overflow-y-auto px-5 py-2 outline-none">
        {p.lyrics}
      </Tabs.Panel>

      <Tabs.Panel value="stats" className="min-h-0 flex-1 overflow-y-auto px-5 py-4 outline-none">
        {p.stats}
      </Tabs.Panel>
    </Tabs.Root>
  );
}
