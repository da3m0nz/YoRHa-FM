import { isTauri } from "../platform";
import { useEffect, useState, type ReactNode } from "react";
import { useI18n } from "../i18n";
import { cn } from "../cn";
import { DownloadButton } from "./DownloadButton";
import { downloadedEpisodes, useDownloads } from "../downloads";
import { episodeProgress, loadFeed, markEpisodeDone, recentEpisodes, searchPodcasts, suggestedPodcasts, type Episode, type Podcast, type RecentEpisode } from "../podcasts";
import { buttonPrimary, buttonSecondary } from "./AddStationDialog";
import { CheckIcon, ChevronDownIcon, CloseIcon, PlayIcon, PlusIcon, PodcastIcon, SearchIcon, SpeakerWaveIcon } from "./Icons";

interface Props {
  following: Podcast[];
  onFollow: (p: Podcast, follow: boolean) => void;
  onPlay: (p: Podcast, e: Episode) => void;
  /** The episode playing now (by guid). */
  currentGuid: string | null;
  playing: boolean;
}

/** Show artwork, or the show's initials on a colored tile. */
function Art({ p, className }: { p: Podcast; className?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={cn("relative flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-accent/70 to-accent/30 shadow-md shadow-stone-900/15", className)}>
      {p.art && !failed ? (
        <img src={p.art} alt="" loading="lazy" draggable={false} referrerPolicy="no-referrer" onError={() => setFailed(true)} className="size-full object-cover" />
      ) : (
        <PodcastIcon width={28} height={28} className="text-white/90" />
      )}
    </div>
  );
}

const dur = (s: number | undefined, t: (k: "podMin" | "podHourMin") => string) => {
  if (!s) return "";
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  return h ? t("podHourMin").replace("{h}", String(h)).replace("{m}", String(m)) : t("podMin").replace("{m}", String(Math.max(1, m)));
};

/**
 * Podcasts: the shows you follow, search, and a show's episodes with where
 * you left off in each.
 */
export function PodcastBrowser(p: Props) {
  const { t, lang, num } = useI18n();
  useDownloads();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ status: "idle" | "loading" | "ready" | "error"; list: Podcast[] }>({ status: "idle", list: [] });
  const [open, setOpen] = useState<Podcast | null>(null);
  const [feed, setFeed] = useState<{ status: "loading" | "ready" | "error"; podcast?: Podcast; episodes: Episode[] }>({ status: "loading", episodes: [] });
  const [, bump] = useState(0);
  // Popular shows to start with (undefined while loading, null if they couldn't load).
  const [suggested, setSuggested] = useState<{ en: Podcast[]; fa: Podcast[] } | null | undefined>(undefined);
  const [recent, setRecent] = useState<RecentEpisode[]>(recentEpisodes);

  useEffect(() => {
    let alive = true;
    suggestedPodcasts()
      .then((s) => alive && setSuggested(s))
      .catch(() => alive && setSuggested(null));
    return () => {
      alive = false;
    };
  }, []);
  // Back on the home page: pick up episodes started meanwhile.
  useEffect(() => {
    if (!open) setRecent(recentEpisodes());
  }, [open, p.currentGuid]);

  // Search as you type (after a short pause).
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults({ status: "idle", list: [] });
      return;
    }
    setResults((r) => ({ status: "loading", list: r.list }));
    let alive = true;
    const id = window.setTimeout(() => {
      searchPodcasts(q)
        .then((list) => alive && setResults({ status: "ready", list }))
        .catch(() => alive && setResults({ status: "error", list: [] }));
    }, 400);
    return () => {
      alive = false;
      window.clearTimeout(id);
    };
  }, [query]);

  useEffect(() => {
    if (!open) return;
    setFeed({ status: "loading", episodes: [] });
    let alive = true;
    loadFeed(open.feedUrl)
      .then(({ podcast, episodes }) => alive && setFeed({ status: "ready", podcast: { ...podcast, art: open.art ?? podcast.art }, episodes }))
      .catch(() => alive && setFeed({ status: "error", episodes: [] }));
    return () => {
      alive = false;
    };
  }, [open]);

  // Progress bars move while an episode plays.
  useEffect(() => {
    if (!p.playing) return;
    const id = window.setInterval(() => bump((n) => n + 1), 5000);
    return () => window.clearInterval(id);
  }, [p.playing]);

  const following = (pod: Podcast) => p.following.some((f) => f.feedUrl === pod.feedUrl);
  const dateFmt = new Intl.DateTimeFormat(lang === "fa" ? "fa-IR" : "en-US", { day: "numeric", month: "short", year: "numeric" });

  const card = (pod: Podcast) => (
    <li key={pod.feedUrl} className="w-36 shrink-0 snap-start">
      <button onClick={() => setOpen(pod)} className="group flex w-full flex-col gap-2 text-start focus-visible:outline-none">
        <Art p={pod} className="w-full transition-transform duration-200 ease-out group-hover:-translate-y-1 group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-accent" />
        <span className="flex min-w-0 flex-col">
          <span className="line-clamp-2 text-sm font-medium" dir="auto">
            {pod.title}
          </span>
          <span className="truncate text-xs text-stone-500 dark:text-stone-400" dir="auto">
            {pod.author}
          </span>
        </span>
      </button>
    </li>
  );

  const grid = (list: Podcast[]) => (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-x-4 gap-y-5">
      {list.map((pod) => (
        <li key={pod.feedUrl}>
          <button onClick={() => setOpen(pod)} className="group flex w-full flex-col gap-2 text-start focus-visible:outline-none">
            <Art p={pod} className="w-full transition-transform duration-200 ease-out group-hover:-translate-y-1 group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-accent" />
            <span className="flex min-w-0 flex-col">
              <span className="line-clamp-2 text-sm font-medium" dir="auto">
                {pod.title}
              </span>
              <span className="truncate text-xs text-stone-500 dark:text-stone-400" dir="auto">
                {pod.author}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );

  // A show: its details, Follow, and the episodes.
  if (open) {
    const pod = feed.podcast ?? open;
    const isFollowing = following(pod);
    return (
      <div className="flex flex-col gap-5">
        <button onClick={() => setOpen(null)} className="inline-flex w-fit items-center gap-1 text-sm text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent">
          <ChevronDownIcon width={14} height={14} className="rotate-90 rtl:-rotate-90" />
          {t("podcasts")}
        </button>
        <div className="flex items-end gap-5">
          <Art p={pod} className="w-32 shrink-0" />
          <div className="flex min-w-0 flex-col gap-1">
            <h3 className="font-display text-3xl leading-tight font-medium text-balance" dir="auto">
              {pod.title}
            </h3>
            <p className="truncate text-sm text-stone-600 dark:text-stone-400" dir="auto">
              {pod.author}
            </p>
            <div className="flex gap-2 pt-2">
              <button className={cn(isFollowing ? buttonSecondary : buttonPrimary, "inline-flex items-center gap-1.5")} onClick={() => p.onFollow(pod, !isFollowing)}>
                {isFollowing ? <CheckIcon width={15} height={15} /> : <PlusIcon width={15} height={15} />}
                {isFollowing ? t("podFollowing") : t("podFollow")}
              </button>
              {feed.episodes[0] && (
                <button className={cn(buttonSecondary, "inline-flex items-center gap-1.5")} onClick={() => p.onPlay(pod, feed.episodes[0])}>
                  <PlayIcon width={14} height={14} />
                  {t("podLatest")}
                </button>
              )}
            </div>
          </div>
        </div>
        {feed.status === "loading" ? (
          <ul className="flex flex-col gap-3 motion-safe:animate-pulse" aria-busy="true">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="flex flex-col gap-1.5 py-1">
                <span className="h-3.5 w-2/3 rounded bg-stone-900/[0.07] dark:bg-white/[0.07]" />
                <span className="h-3 w-1/3 rounded bg-stone-900/[0.05] dark:bg-white/[0.05]" />
              </li>
            ))}
          </ul>
        ) : feed.status === "error" ? (
          <p className="py-8 text-center text-sm text-stone-500 dark:text-stone-400">{t("podFeedError")}</p>
        ) : (
          <ul className="flex flex-col">
            {feed.episodes.map((e) => {
              const prog = episodeProgress(e.guid);
              const current = e.guid === p.currentGuid;
              const pct = prog?.dur && prog.pos ? Math.min(1, prog.pos / prog.dur) : 0;
              return (
                <li key={e.guid} className={cn("group flex items-start gap-3 rounded-xl px-2 py-3", current ? "bg-accent/10" : "hover:bg-stone-900/[0.03] dark:hover:bg-white/[0.04]")}>
                  <button
                    onClick={() => p.onPlay(pod, e)}
                    aria-label={`${t("play")}: ${e.title}`}
                    className={cn(
                      "mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-accent",
                      current ? "bg-accent text-on-accent" : "bg-stone-900/5 text-stone-700 group-hover:bg-accent group-hover:text-on-accent dark:bg-white/10 dark:text-stone-200",
                    )}
                  >
                    {current && p.playing ? <SpeakerWaveIcon width={15} height={15} /> : <PlayIcon width={14} height={14} />}
                  </button>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                      {e.date && <span>{dateFmt.format(e.date)}</span>}
                      {e.duration && <span>· {num(dur(e.duration, t))}</span>}
                      {prog?.done && (
                        <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
                          · <CheckIcon width={12} height={12} /> {t("podPlayed")}
                        </span>
                      )}
                    </span>
                    <span className={cn("text-sm font-medium text-pretty", current && "text-accent", prog?.done && !current && "text-stone-500 dark:text-stone-400")} dir="auto">
                      {e.title}
                    </span>
                    {e.description && (
                      <span className="line-clamp-2 text-xs text-pretty text-stone-500 dark:text-stone-400" dir="auto">
                        {e.description}
                      </span>
                    )}
                    {pct > 0 && !prog?.done && (
                      <span className="mt-1 h-1 w-40 overflow-hidden rounded-full bg-stone-900/10 dark:bg-white/15" aria-label={t("podInProgress")}>
                        <span className="block h-full origin-left bg-accent rtl:origin-right" style={{ transform: `scaleX(${pct})` }} />
                      </span>
                    )}
                  </div>
                  {isTauri && <DownloadButton pod={pod} episode={e} />}
                  <button
                    onClick={() => {
                      markEpisodeDone(e.guid, !prog?.done);
                      bump((n) => n + 1);
                    }}
                    className="mt-1 shrink-0 rounded-full bg-stone-900/[0.06] px-2.5 py-1 text-xs text-stone-600 transition-colors hover:bg-stone-900/10 focus-visible:outline-2 focus-visible:outline-accent dark:bg-white/[0.08] dark:text-stone-300 dark:hover:bg-white/[0.14]"
                  >
                    {prog?.done ? t("podMarkUnplayed") : t("podMarkPlayed")}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  }

  const searching = query.trim().length >= 2;
  const downloads = isTauri ? downloadedEpisodes() : [];
  const continueList = recent.filter((r) => !episodeProgress(r.episode.guid)?.done).slice(0, 8);
  const popular = lang === "fa" ? [suggested?.fa, suggested?.en] : [suggested?.en, suggested?.fa];
  const popularTitles = lang === "fa" ? [t("podPopularFa"), t("podPopularEn")] : [t("podPopularEn"), t("podPopularFa")];

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-3 pt-1">
        <label className="flex h-11 items-center gap-2.5 rounded-xl bg-white/70 px-3.5 shadow-sm shadow-stone-900/5 ring-1 ring-stone-900/5 focus-within:outline-2 focus-within:outline-accent dark:bg-white/10 dark:ring-white/10">
          <SearchIcon width={17} height={17} className="shrink-0 text-stone-500 dark:text-stone-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("podSearch")} aria-label={t("podSearch")} spellCheck={false} dir="auto" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-stone-500 dark:placeholder:text-stone-400" />
          {query && (
            <button onClick={() => setQuery("")} aria-label={t("clearSearch")} className="inline-flex size-6 items-center justify-center rounded-full text-stone-500 hover:bg-stone-900/5 focus-visible:outline-2 focus-visible:outline-accent dark:text-stone-400 dark:hover:bg-white/10">
              <CloseIcon width={12} height={12} />
            </button>
          )}
        </label>
      </div>

      {searching ? (
        results.status === "loading" && !results.list.length ? (
          <p className="py-6 text-center text-sm text-stone-500 dark:text-stone-400" role="status">
            {t("podSearching")}
          </p>
        ) : results.status === "error" ? (
          <p className="py-6 text-center text-sm text-stone-500 dark:text-stone-400">{t("couldNotLoad")}</p>
        ) : results.list.length === 0 ? (
          <p className="py-6 text-center text-sm text-stone-500 dark:text-stone-400">{t("podNoResults")}</p>
        ) : (
          grid(results.list)
        )
      ) : (
        <>
          {continueList.length > 0 && (
            <Shelf title={t("podContinue")}>
              {continueList.map(({ podcast, episode }) => {
                const prog = episodeProgress(episode.guid);
                const pct = prog?.dur && prog.pos ? Math.min(1, prog.pos / prog.dur) : 0;
                const current = episode.guid === p.currentGuid;
                const left = prog?.dur ? prog.dur - prog.pos : episode.duration;
                return (
                  <li key={episode.guid} className="w-72 shrink-0 snap-start">
                    <div className={cn("group flex items-center gap-3 rounded-2xl p-2.5 ring-1 transition-colors", current ? "bg-accent/10 ring-accent/30" : "bg-white/50 ring-stone-900/5 hover:bg-white/80 dark:bg-white/[0.05] dark:ring-white/10 dark:hover:bg-white/[0.08]")}>
                      <button onClick={() => setOpen(podcast)} className="shrink-0 rounded-xl focus-visible:outline-2 focus-visible:outline-accent" aria-label={podcast.title}>
                        <Art p={{ ...podcast, art: episode.art ?? podcast.art }} className="w-16 rounded-lg" />
                      </button>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate text-xs text-stone-500 dark:text-stone-400" dir="auto">
                          {podcast.title}
                        </span>
                        <span className="line-clamp-2 text-sm leading-snug font-medium" dir="auto">
                          {episode.title}
                        </span>
                        <span className="mt-1 flex items-center gap-2">
                          <span className="h-1 flex-1 overflow-hidden rounded-full bg-stone-900/10 dark:bg-white/15">
                            <span className="block h-full origin-left bg-accent rtl:origin-right" style={{ transform: `scaleX(${pct})` }} />
                          </span>
                          {left ? <span className="shrink-0 text-[11px] text-stone-500 tabular-nums dark:text-stone-400">{num(t("podLeft").replace("{t}", dur(left, t)))}</span> : null}
                        </span>
                      </div>
                      <button
                        onClick={() => p.onPlay(podcast, episode)}
                        aria-label={`${t("play")}: ${episode.title}`}
                        className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-accent", current ? "bg-accent text-on-accent" : "bg-stone-900/5 text-stone-700 group-hover:bg-accent group-hover:text-on-accent dark:bg-white/10 dark:text-stone-200")}
                      >
                        {current && p.playing ? <SpeakerWaveIcon width={15} height={15} /> : <PlayIcon width={14} height={14} />}
                      </button>
                    </div>
                  </li>
                );
              })}
            </Shelf>
          )}

          {downloads.length > 0 && (
            <Shelf title={t("downloadedOnly")}>
              {downloads.map(({ podcast, episode }) => {
                const current = episode.guid === p.currentGuid;
                return (
                  <li key={episode.guid} className="w-72 shrink-0 snap-start">
                    <div className={cn("group flex items-center gap-3 rounded-2xl p-2.5 ring-1 transition-colors", current ? "bg-accent/10 ring-accent/30" : "bg-white/50 ring-stone-900/5 hover:bg-white/80 dark:bg-white/[0.05] dark:ring-white/10 dark:hover:bg-white/[0.08]")}>
                      <button onClick={() => setOpen(podcast)} className="shrink-0 rounded-xl focus-visible:outline-2 focus-visible:outline-accent" aria-label={podcast.title}>
                        <Art p={{ ...podcast, art: episode.art ?? podcast.art }} className="w-16 rounded-lg" />
                      </button>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate text-xs text-stone-500 dark:text-stone-400" dir="auto">
                          {podcast.title}
                        </span>
                        <span className="line-clamp-2 text-sm leading-snug font-medium" dir="auto">
                          {episode.title}
                        </span>
                        {episode.duration ? <span className="text-[11px] text-stone-500 tabular-nums dark:text-stone-400">{num(dur(episode.duration, t))}</span> : null}
                      </div>
                      <DownloadButton pod={podcast} episode={episode} />
                      <button
                        onClick={() => p.onPlay(podcast, episode)}
                        aria-label={`${t("play")}: ${episode.title}`}
                        className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-accent", current ? "bg-accent text-on-accent" : "bg-stone-900/5 text-stone-700 group-hover:bg-accent group-hover:text-on-accent dark:bg-white/10 dark:text-stone-200")}
                      >
                        {current && p.playing ? <SpeakerWaveIcon width={15} height={15} /> : <PlayIcon width={14} height={14} />}
                      </button>
                    </div>
                  </li>
                );
              })}
            </Shelf>
          )}

          {p.following.length > 0 && <Shelf title={t("podFollowingTitle")}>{p.following.map(card)}</Shelf>}

          {suggested === undefined ? (
            <Shelf title={popularTitles[0]} busy>
              {Array.from({ length: 6 }, (_, i) => (
                <li key={i} className="flex w-36 shrink-0 flex-col gap-2">
                  <span className="aspect-square w-full rounded-xl bg-stone-900/[0.07] dark:bg-white/[0.07]" />
                  <span className="h-3.5 w-3/4 rounded bg-stone-900/[0.07] dark:bg-white/[0.07]" />
                  <span className="h-3 w-1/2 rounded bg-stone-900/[0.05] dark:bg-white/[0.05]" />
                </li>
              ))}
            </Shelf>
          ) : suggested ? (
            popular.map((list, i) => list?.length ? <Shelf key={i} title={popularTitles[i]} note={i === 0 && !p.following.length ? t("podSuggestNote") : undefined}>{list.map(card)}</Shelf> : null)
          ) : !p.following.length && !continueList.length && !downloads.length ? (
            <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
              <span className="mb-1 flex size-12 items-center justify-center rounded-2xl bg-stone-900/5 text-stone-500 dark:bg-white/10 dark:text-stone-400">
                <PodcastIcon width={22} height={22} />
              </span>
              <p className="text-[15px] font-semibold">{t("podEmptyTitle")}</p>
              <p className="max-w-xs text-sm text-pretty text-stone-500 dark:text-stone-400">{t("podEmptyBody")}</p>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

/** A titled row of cards that scrolls sideways. */
function Shelf({ title, note, busy, children }: { title: string; note?: string; busy?: boolean; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-3" aria-busy={busy || undefined}>
      <div className="flex flex-col gap-0.5">
        <h3 className="font-display text-xl font-medium">{title}</h3>
        {note && <p className="text-xs text-stone-500 dark:text-stone-400">{note}</p>}
      </div>
      <ul className={cn("-mx-1 flex snap-x gap-4 overflow-x-auto px-1 pb-2", busy && "motion-safe:animate-pulse")}>{children}</ul>
    </section>
  );
}
