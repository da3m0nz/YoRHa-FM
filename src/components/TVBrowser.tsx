import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Select } from "@base-ui/react/select";
import { Dialog } from "@base-ui/react/dialog";
import { Switch } from "@base-ui/react/switch";
import { useI18n } from "../i18n";
import { cn } from "../cn";
import { useLocalState } from "../useLocalState";
import { BUILT_IN_PLAYLISTS, forgetPlaylist, loadPlaylist, savePlaylistFile, type Channel, type Playlist } from "../iptv";
import { countryDisplayName } from "../radioBrowser";
import { checkChannels, useChannelHealth } from "../channelHealth";
import { Flag } from "./Flag";
import { buttonPrimary, buttonSecondary, dialogBackdrop, dialogPopup } from "./AddStationDialog";
import { CheckIcon, FileImportIcon, HistoryIcon, LinkIcon, PlaylistAddIcon, ResetIcon, SearchIcon, SelectorIcon, PencilIcon, PulseIcon, SpeakerWaveIcon, StarIcon, TrashIcon, TvIcon } from "./Icons";

interface Props {
  currentId: string | null;
  playing: boolean;
  onPlay: (ch: Channel, playlistName: string) => void;
  /** The channels on screen, in order (for next / previous). */
  onList: (list: { ch: Channel; playlist: string }[]) => void;
  favorites: Channel[];
  onToggleFavorite: (ch: Channel) => void;
  recent: Channel[];
  /** Narrow column (the Live TV layout): categories become a dropdown so the list gets the height. */
  compact?: boolean;
}

type Source = "favorites" | "recent" | string;
type Load = { status: "loading" | "ready" | "error"; channels: Channel[] };

/** Rows rendered at a time (lists run to thousands; more load while scrolling). */
const PAGE = 150;

/** iptv-org's standard categories in Persian (other playlists keep their own names). */
const CATEGORY_FA: Record<string, string> = {
  Animation: "انیمیشن", Auto: "خودرو", Business: "کسب‌وکار", Classic: "کلاسیک", Comedy: "کمدی", Cooking: "آشپزی", Culture: "فرهنگ",
  Documentary: "مستند", Education: "آموزش", Entertainment: "سرگرمی", Family: "خانواده", General: "عمومی", Interactive: "تعاملی", Kids: "کودک",
  Legislative: "مجلس", Lifestyle: "سبک زندگی", Movies: "فیلم", Music: "موسیقی", News: "خبر", Outdoor: "طبیعت‌گردی", Public: "عمومی دولتی",
  Relax: "آرامش", Religious: "مذهبی", Science: "علم", Series: "سریال", Shop: "خرید", Sports: "ورزش", Travel: "سفر", Weather: "هواشناسی",
};
const categoryName = (g: string, lang: string) => (lang === "fa" ? (CATEGORY_FA[g] ?? g) : g);

const chip =
  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-accent";
const chipOff = "bg-stone-900/5 text-stone-600 hover:bg-stone-900/10 hover:text-stone-900 dark:bg-white/10 dark:text-stone-300 dark:hover:bg-white/15 dark:hover:text-white";
const chipOn = "bg-ink text-paper dark:bg-white dark:text-stone-900";
const popupClass =
  "glass-thin max-h-(--available-height) min-w-56 origin-(--transform-origin) overflow-y-auto rounded-xl p-1 text-ink transition-[scale,opacity] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0";
const itemClass = "flex h-8 cursor-default items-center gap-2.5 rounded-lg px-2.5 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-white";

/** Arrow keys move between the buttons of a list; Home / End jump to its ends. */
function arrowNav(e: KeyboardEvent<HTMLElement>, selector: string) {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>(selector)];
  const i = items.indexOf(document.activeElement as HTMLElement);
  const next = e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : Math.min(items.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1)));
  items[next]?.focus();
  items[next]?.scrollIntoView({ block: "nearest" });
  e.preventDefault();
}

/** The country filter: a dropdown with flags and channel counts. */
function CountryPicker({ value, onChange, options, className }: { value: string; onChange: (v: string) => void; options: { code: string; name: string; n: number }[]; className?: string }) {
  const { t, num } = useI18n();
  const current = options.find((o) => o.code === value);
  return (
    <Select.Root value={value} onValueChange={(v) => onChange(v as string)}>
      <Select.Trigger
        aria-label={t("tvCountry")}
        className={cn(
          "inline-flex h-8 max-w-48 min-w-0 shrink-0 items-center gap-2 rounded-lg bg-white/60 px-2.5 text-sm shadow-sm shadow-stone-900/5 hover:bg-white/80 focus-visible:outline-2 focus-visible:outline-accent dark:bg-white/10 dark:hover:bg-white/15",
          className,
        )}
      >
        {current && <Flag code={current.code} className="w-[18px]" />}
        <span className="truncate">{current?.name ?? t("allCountries")}</span>
        <SelectorIcon width={14} height={14} className="ms-auto shrink-0 opacity-60" />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner className="z-50 outline-none" sideOffset={6} alignItemWithTrigger={false}>
          <Select.Popup className={popupClass}>
            <Select.List>
              <Select.Item value="" className={itemClass}>
                <Select.ItemText className="flex-1">{t("allCountries")}</Select.ItemText>
                <Select.ItemIndicator className="flex w-4">
                  <CheckIcon width={14} height={14} />
                </Select.ItemIndicator>
              </Select.Item>
              {options.map((o) => (
                <Select.Item key={o.code} value={o.code} className={itemClass}>
                  <Flag code={o.code} className="w-[18px]" />
                  <Select.ItemText className="flex-1 truncate">{o.name}</Select.ItemText>
                  <span className="text-xs tabular-nums opacity-60">{num(o.n)}</span>
                  <Select.ItemIndicator className="flex w-4">
                    <CheckIcon width={14} height={14} />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}

/** The category dropdown (compact layout). */
function CategoryPicker({ value, onChange, options, allLabel, allCount }: { value: string; onChange: (v: string) => void; options: { value: string; label: string; n: number }[]; allLabel: string; allCount: number }) {
  const { t, num } = useI18n();
  const current = options.find((o) => o.value === value);
  return (
    <Select.Root value={value} onValueChange={(v) => onChange(v as string)}>
      <Select.Trigger
        aria-label={t("tvCategory")}
        className="inline-flex h-8 min-w-0 flex-1 basis-0 items-center gap-2 rounded-lg bg-white/60 px-2.5 text-sm shadow-sm shadow-stone-900/5 hover:bg-white/80 focus-visible:outline-2 focus-visible:outline-accent dark:bg-white/10 dark:hover:bg-white/15"
      >
        <span className="truncate">{current?.label ?? allLabel}</span>
        <span className="ms-auto shrink-0 text-xs text-stone-500 tabular-nums dark:text-stone-400">{num(current?.n ?? allCount)}</span>
        <SelectorIcon width={14} height={14} className="shrink-0 opacity-60" />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner className="z-50 outline-none" sideOffset={6} alignItemWithTrigger={false}>
          <Select.Popup className={popupClass}>
            <Select.List>
              {[{ value: "", label: allLabel, n: allCount }, ...options].map((o) => (
                <Select.Item key={o.value || "all"} value={o.value} className={itemClass}>
                  <Select.ItemText className="flex-1 truncate">{o.label}</Select.ItemText>
                  <span className="text-xs tabular-nums opacity-60">{num(o.n)}</span>
                  <Select.ItemIndicator className="flex w-4">
                    <CheckIcon width={14} height={14} />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}

/**
 * Live TV, laid out as plain text lists: the playlists along the top, the
 * playlist's own categories down the side, and its channels beside them.
 * Arrow keys move through both lists; Enter plays.
 */
export function TVBrowser(p: Props) {
  const { t, lang, num } = useI18n();
  const [playlists, setPlaylists] = useLocalState<Playlist[]>("yorha.tvPlaylists", BUILT_IN_PLAYLISTS);
  const [source, setSource] = useLocalState<Source>("yorha.tvSource", BUILT_IN_PLAYLISTS[0].id);
  const [category, setCategory] = useState("");
  const [country, setCountry] = useState("");
  const [query, setQuery] = useState("");
  const [loads, setLoads] = useState<Record<string, Load>>({});
  const [shown, setShown] = useState(PAGE);
  const [managing, setManaging] = useState(false);
  const health = useChannelHealth();
  const [hideOffline, setHideOffline] = useLocalState("yorha.tvHideOffline", false);
  const [checking, setChecking] = useState<{ done: number; total: number } | null>(null);
  const stopCheck = useRef(false);
  const listRef = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLLIElement>(null);

  const enabled = playlists.filter((pl) => pl.enabled);
  const load = (pl: Playlist, force = false) => {
    setLoads((l) => ({ ...l, [pl.id]: { status: "loading", channels: l[pl.id]?.channels ?? [] } }));
    loadPlaylist(pl, force)
      .then((channels) => setLoads((l) => ({ ...l, [pl.id]: { status: "ready", channels } })))
      .catch(() => setLoads((l) => ({ ...l, [pl.id]: { status: "error", channels: l[pl.id]?.channels ?? [] } })));
  };
  // Load each playlist the first time it's needed.
  useEffect(() => {
    for (const pl of enabled) if (!loads[pl.id]) load(pl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playlists]);
  // A source that went away (removed or turned off): fall back to the first playlist.
  useEffect(() => {
    if (source !== "favorites" && source !== "recent" && !enabled.some((pl) => pl.id === source)) setSource(enabled[0]?.id ?? "favorites");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playlists, source]);

  const playlistName = (id: string) => playlists.find((pl) => pl.id === id)?.name ?? "TV";
  const base: Channel[] = source === "favorites" ? p.favorites : source === "recent" ? p.recent : (loads[source]?.channels ?? []);
  const status = source === "favorites" || source === "recent" ? "ready" : (loads[source]?.status ?? "loading");

  // The source's own categories, and the countries in the chosen category.
  const categories = useMemo(() => {
    const cats = new Map<string, number>();
    for (const ch of base) for (const g of ch.groups) cats.set(g, (cats.get(g) ?? 0) + 1);
    return [...cats].sort((a, b) => categoryName(a[0], lang).localeCompare(categoryName(b[0], lang), lang));
  }, [base, lang]);
  const countries = useMemo(() => {
    const ctry = new Map<string, number>();
    for (const ch of base) if (ch.country && (!category || ch.groups.includes(category))) ctry.set(ch.country, (ctry.get(ch.country) ?? 0) + 1);
    return [...ctry].map(([code, n]) => ({ code, n, name: countryDisplayName(code, lang) })).sort((a, b) => a.name.localeCompare(b.name, lang));
  }, [base, category, lang]);

  // Filters from another source may not exist here.
  useEffect(() => {
    setCategory("");
    setCountry("");
  }, [source]);
  useEffect(() => {
    if (country && !countries.some((c) => c.code === country)) setCountry("");
  }, [countries, country]);

  const q = query.trim().toLowerCase();
  const list = useMemo(
    () =>
      base.filter(
        (ch) =>
          (!category || ch.groups.includes(category)) &&
          (!country || ch.country === country) &&
          (!q || ch.name.toLowerCase().includes(q) || ch.groups.some((g) => g.toLowerCase().includes(q))) &&
          (!hideOffline || health(ch.url) !== false),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [base, category, country, q, hideOffline, hideOffline && checking === null],
  );
  useEffect(() => {
    setShown(PAGE);
    listRef.current?.scrollTo({ top: 0 });
  }, [list]);
  useEffect(() => {
    p.onList(list.map((ch) => ({ ch, playlist: playlistName(ch.source) })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list]);

  // More rows as the list scrolls.
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => e[0]?.isIntersecting && setShown((n) => n + PAGE), { root: listRef.current, rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [list, shown]);

  const favIds = new Set(p.favorites.map((c) => c.id));
  const sourceLabel = source === "favorites" ? t("favorites") : source === "recent" ? t("tvRecent") : playlistName(source);

  const catButton = (value: string, label: string, n: number) => {
    const on = category === value;
    return (
      <li key={value || "all"}>
        <button
          data-cat
          onClick={() => setCategory(value)}
          aria-current={on ? "true" : undefined}
          className={cn(
            "flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-start text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-accent",
            on ? "bg-accent/15 font-semibold text-accent" : "text-stone-700 hover:bg-stone-900/5 dark:text-stone-300 dark:hover:bg-white/10",
          )}
        >
          <span className="flex-1 truncate" dir="auto">
            {label}
          </span>
          <span className={cn("text-xs tabular-nums", on ? "text-accent/80" : "text-stone-500 dark:text-stone-400")}>{num(n)}</span>
        </button>
      </li>
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* Sources: favorites, recent, then each playlist, and the playlists manager. */}
      <div className={cn("-mx-1 flex shrink-0 items-center gap-2 px-1 pb-1", p.compact ? "flex-wrap" : "overflow-x-auto")} role="tablist" aria-label={t("playlistsLabel")}>
        <button role="tab" aria-selected={source === "favorites"} className={cn(chip, source === "favorites" ? chipOn : chipOff)} onClick={() => setSource("favorites")}>
          <StarIcon width={14} height={14} filled={source === "favorites"} />
          {t("favorites")}
          {p.favorites.length > 0 && <span className="text-xs tabular-nums opacity-60">{num(p.favorites.length)}</span>}
        </button>
        <button role="tab" aria-selected={source === "recent"} className={cn(chip, source === "recent" ? chipOn : chipOff)} onClick={() => setSource("recent")}>
          <HistoryIcon width={14} height={14} />
          {t("tvRecent")}
        </button>
        <span className={cn("mx-1 h-5 w-px shrink-0 bg-stone-900/10 dark:bg-white/15", p.compact && "hidden")} aria-hidden />
        {enabled.map((pl) => {
          const l = loads[pl.id];
          return (
            <button key={pl.id} role="tab" aria-selected={source === pl.id} className={cn(chip, source === pl.id ? chipOn : chipOff)} onClick={() => setSource(pl.id)}>
              {pl.name}
              {l?.status === "ready" && <span className="text-xs tabular-nums opacity-60">{num(l.channels.length)}</span>}
              {l?.status === "loading" && <span className="size-1.5 animate-pulse rounded-full bg-current opacity-60" aria-hidden />}
            </button>
          );
        })}
        <button className={cn(chip, chipOff, "ms-auto", p.compact && "px-2.5")} onClick={() => setManaging(true)} aria-label={t("managePlaylists")} title={t("managePlaylists")}>
          <PlaylistAddIcon width={16} height={16} />
          {!p.compact && t("managePlaylists")}
        </button>
      </div>

      <div className={p.compact ? "flex min-h-0 flex-1 flex-col" : "grid min-h-0 flex-1 grid-cols-[minmax(10rem,13rem)_1fr] gap-4 max-[760px]:grid-cols-[minmax(8.5rem,10rem)_1fr]"}>
        {/* Categories, as the playlist names them. */}
        <nav className={cn("flex min-h-0 flex-col", p.compact && "hidden")} aria-label={t("tvCategory")}>
          <h3 className="px-2.5 pb-1.5 text-xs font-semibold text-stone-500 dark:text-stone-400">{t("tvCategories")}</h3>
          <ul className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-2" onKeyDown={(e) => arrowNav(e, "[data-cat]")}>
            {catButton("", t("allCategories"), base.length)}
            {categories.map(([g, n]) => catButton(g, categoryName(g, lang), n))}
          </ul>
        </nav>

        {/* Channels: search, country, and the list. */}
        <section className="flex min-h-0 min-w-0 flex-col rounded-xl bg-white/40 dark:bg-white/[0.04]" aria-label={sourceLabel}>
          <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-stone-900/5 p-2 dark:border-white/5">
            <label
              className={cn(
                "flex h-8 min-w-36 flex-1 items-center gap-2 rounded-lg bg-white/70 px-2.5 shadow-sm shadow-stone-900/5 focus-within:outline-2 focus-within:outline-accent dark:bg-white/10",
                p.compact && "basis-full",
              )}
            >
              <SearchIcon width={15} height={15} className="shrink-0 text-stone-500 dark:text-stone-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  // Down from the search box goes into the list.
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    listRef.current?.querySelector<HTMLElement>("[data-ch]")?.focus();
                  }
                }}
                placeholder={t("searchChannels")}
                spellCheck={false}
                className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-stone-500 dark:placeholder:text-stone-400"
              />
            </label>
            {p.compact ? (
              // Compact: category and country side by side, half the width each.
              (categories.length > 0 || countries.length > 1) && (
                <div className="flex w-full min-w-0 gap-2">
                  {categories.length > 0 && (
                    <CategoryPicker
                      value={category}
                      onChange={setCategory}
                      allLabel={t("allCategories")}
                      allCount={base.length}
                      options={categories.map(([g, n]) => ({ value: g, label: categoryName(g, lang), n }))}
                    />
                  )}
                  {countries.length > 1 && <CountryPicker value={country} onChange={setCountry} options={countries} className="max-w-none flex-1 basis-0" />}
                </div>
              )
            ) : (
              countries.length > 1 && <CountryPicker value={country} onChange={setCountry} options={countries} />
            )}
            {checking ? (
              <button
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent/12 px-2.5 text-xs font-semibold text-accent tabular-nums focus-visible:outline-2 focus-visible:outline-accent"
                onClick={() => (stopCheck.current = true)}
                title={t("cancel")}
              >
                <PulseIcon width={14} height={14} className="motion-safe:animate-pulse" />
                {t("checkingChannels").replace("{done}", num(checking.done)).replace("{total}", num(checking.total))}
              </button>
            ) : (
              <button
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/70 px-2.5 text-xs font-semibold shadow-sm shadow-stone-900/5 hover:bg-white focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50 dark:bg-white/10 dark:hover:bg-white/15"
                disabled={list.length === 0}
                title={t("checkChannelsBody")}
                onClick={async () => {
                  stopCheck.current = false;
                  const targets = list.slice(0, 400);
                  setChecking({ done: 0, total: targets.length });
                  await checkChannels(targets, (done, total) => setChecking({ done, total }), () => stopCheck.current);
                  setChecking(null);
                }}
              >
                <PulseIcon width={14} height={14} />
                {t("checkChannels")}
              </button>
            )}
            <button
              aria-pressed={hideOffline}
              onClick={() => setHideOffline(!hideOffline)}
              className={cn(
                "inline-flex h-8 items-center rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-accent",
                hideOffline ? "bg-ink text-paper dark:bg-white dark:text-stone-900" : "bg-white/70 shadow-sm shadow-stone-900/5 hover:bg-white dark:bg-white/10 dark:hover:bg-white/15",
              )}
            >
              {t("hideOffline")}
            </button>
            <span className="px-1 text-xs whitespace-nowrap text-stone-500 tabular-nums dark:text-stone-400" role="status">
              {t("channelsCount").replace("{n}", num(list.length.toLocaleString(lang === "fa" ? "fa-IR" : "en-US")))}
            </span>
          </div>

          <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto p-1" onKeyDown={(e) => arrowNav(e, "[data-ch]")}>
            {status === "loading" && base.length === 0 ? (
              <ul className="flex flex-col gap-1 p-1 motion-safe:animate-pulse" aria-busy="true" aria-label={t("loadingChannels")}>
                {Array.from({ length: 12 }, (_, i) => (
                  <li key={i} className="flex h-11 items-center gap-3 px-2.5">
                    <span className="h-3.5 rounded bg-stone-900/[0.07] dark:bg-white/[0.07]" style={{ width: `${30 + ((i * 17) % 35)}%` }} />
                  </li>
                ))}
              </ul>
            ) : status === "error" && base.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-12 text-center">
                <p className="text-sm text-stone-600 dark:text-stone-400">{t("couldNotLoadPlaylist")}</p>
                <button className={buttonPrimary} onClick={() => enabled.filter((pl) => pl.id === source).forEach((pl) => load(pl, true))}>
                  {t("retry")}
                </button>
              </div>
            ) : list.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                <span className="mb-1 flex size-12 items-center justify-center rounded-2xl bg-stone-900/5 text-stone-500 dark:bg-white/10 dark:text-stone-400">
                  {source === "favorites" ? <StarIcon width={22} height={22} /> : source === "recent" ? <HistoryIcon width={22} height={22} /> : <TvIcon width={22} height={22} />}
                </span>
                <p className="text-[15px] font-semibold text-balance">{source === "favorites" ? t("tvFavEmptyTitle") : source === "recent" ? t("nothingYet") : t("noChannels")}</p>
                <p className="max-w-xs text-sm text-pretty text-stone-500 dark:text-stone-400">
                  {source === "favorites" ? t("tvFavEmpty") : source === "recent" ? t("tvRecentEmpty") : t("noResultsBody")}
                </p>
              </div>
            ) : (
              <ul className="flex flex-col">
                {list.slice(0, shown).map((ch, i) => {
                  const current = ch.id === p.currentId;
                  const fav = favIds.has(ch.id);
                  const ok = health(ch.url);
                  const where = [ch.groups.map((g) => categoryName(g, lang)).join(" · "), ch.country ? countryDisplayName(ch.country, lang) : ""].filter(Boolean).join(" — ");
                  return (
                    <li key={ch.id} className={cn("group flex items-center gap-1 rounded-lg pe-1 transition-colors", current ? "bg-accent/12" : "hover:bg-stone-900/5 dark:hover:bg-white/[0.06]")}>
                      <button
                        data-ch
                        onClick={() => p.onPlay(ch, playlistName(ch.source))}
                        aria-current={current ? "true" : undefined}
                        className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2.5 py-2 text-start focus-visible:outline-2 focus-visible:outline-accent"
                      >
                        <span className={cn("w-8 shrink-0 text-end text-xs tabular-nums", current ? "text-accent" : "text-stone-400 dark:text-stone-500")}>
                          {current && p.playing ? <SpeakerWaveIcon width={14} height={14} className="ms-auto" /> : num(i + 1)}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className={cn("flex min-w-0 items-center gap-1.5 text-sm font-medium", current && "text-accent", ok === false && !current && "text-stone-400 dark:text-stone-500")}>
                            {ok === true && <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" title={t("channelOnline")} aria-label={t("channelOnline")} />}
                            <span className="truncate" dir="auto">
                              {ch.name}
                            </span>
                          </span>
                          {where && (
                            <span className="truncate text-xs text-stone-500 dark:text-stone-400" dir="auto">
                              {where}
                            </span>
                          )}
                        </span>
                        {ok === false && (
                          <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold text-red-700 ring-1 ring-red-600/30 dark:text-red-300 dark:ring-red-300/30">{t("channelOffline")}</span>
                        )}
                        {ch.geoBlocked && (
                          <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-600/30 dark:text-amber-300 dark:ring-amber-300/30" title={t("geoBlockedBody")}>
                            {t("geoBlocked")}
                          </span>
                        )}
                        {ch.quality && <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold text-stone-500 tabular-nums ring-1 ring-stone-900/10 dark:text-stone-400 dark:ring-white/15">{ch.quality}</span>}
                      </button>
                      <button
                        onClick={() => p.onToggleFavorite(ch)}
                        aria-label={fav ? t("unfavorite") : t("favorite")}
                        title={fav ? t("unfavorite") : t("favorite")}
                        aria-pressed={fav}
                        className={cn(
                          "inline-flex size-8 shrink-0 items-center justify-center rounded-full transition-opacity hover:bg-stone-900/5 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-accent dark:hover:bg-white/10",
                          fav ? "text-amber-500 opacity-100 dark:text-amber-400" : "text-stone-500 opacity-0 group-hover:opacity-100 dark:text-stone-400",
                        )}
                      >
                        <StarIcon filled={fav} width={15} height={15} />
                      </button>
                    </li>
                  );
                })}
                {shown < list.length && <li ref={sentinel} className="h-8" aria-hidden />}
              </ul>
            )}
          </div>
        </section>
      </div>
      <p className="shrink-0 text-center text-[11px] text-pretty text-stone-500 dark:text-stone-400">{t("tvNotice")}</p>

      <PlaylistManager
        open={managing}
        onClose={() => setManaging(false)}
        playlists={playlists}
        loads={loads}
        onChange={setPlaylists}
        onReload={(pl) => load(pl, true)}
        onAdded={(pl) => {
          setSource(pl.id);
          load(pl);
        }}
      />
    </div>
  );
}

/** Add, turn on or off, refresh and remove playlists (the built-in ones can be restored). */
function PlaylistManager({
  open,
  onClose,
  playlists,
  loads,
  onChange,
  onReload,
  onAdded,
}: {
  open: boolean;
  onClose: () => void;
  playlists: Playlist[];
  loads: Record<string, Load>;
  onChange: (fn: (all: Playlist[]) => Playlist[]) => void;
  onReload: (pl: Playlist) => void;
  onAdded: (pl: Playlist) => void;
}) {
  const { t, lang, num } = useI18n();
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const rename = (id: string, value: string) => {
    const v = value.trim().slice(0, 40);
    if (v) onChange((all) => all.map((x) => (x.id === id ? { ...x, name: v } : x)));
    setRenaming(null);
  };
  useEffect(() => {
    if (open) {
      setName("");
      setUrl("");
    }
  }, [open]);
  const valid = /^https?:\/\/\S+$/i.test(url.trim());
  const missing = BUILT_IN_PLAYLISTS.filter((b) => !playlists.some((pl) => pl.id === b.id));
  const add = (pl: Playlist) => {
    onChange((all) => [...all, pl]);
    onAdded(pl);
  };
  const field =
    "h-9 w-full min-w-0 rounded-lg bg-white/70 px-3 text-sm text-ink shadow-inner shadow-stone-900/5 outline-none placeholder:text-stone-500 focus:outline-2 focus:outline-accent dark:bg-white/10 dark:placeholder:text-stone-400";
  const small =
    "inline-flex size-8 shrink-0 items-center justify-center rounded-full text-stone-500 hover:bg-stone-900/5 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-accent dark:text-stone-400 dark:hover:bg-white/10 dark:hover:text-white";

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className={dialogBackdrop} />
        <Dialog.Popup className={cn(dialogPopup, "max-h-[calc(100dvh-3rem)] w-[34rem] overflow-y-auto")}>
          <div className="flex flex-col gap-1">
            <Dialog.Title className="font-display text-2xl font-medium">{t("playlistsLabel")}</Dialog.Title>
            <Dialog.Description className="text-sm text-pretty text-stone-600 dark:text-stone-400">{t("playlistsBody")}</Dialog.Description>
          </div>

          <ul className="flex flex-col gap-1 rounded-xl bg-white/50 p-1.5 dark:bg-white/5">
            {playlists.map((pl) => {
              const l = loads[pl.id];
              return (
                <li key={pl.id} className="flex items-center gap-3 rounded-lg px-2 py-1.5">
                  <Switch.Root
                    checked={pl.enabled}
                    onCheckedChange={(on) => onChange((all) => all.map((x) => (x.id === pl.id ? { ...x, enabled: on } : x)))}
                    aria-label={pl.name}
                    className="relative inline-flex h-5 w-9 shrink-0 cursor-default rounded-full bg-stone-900/15 p-0.5 transition-colors duration-150 data-checked:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent dark:bg-white/20"
                  >
                    <Switch.Thumb className="size-4 rounded-full bg-white shadow-sm transition-transform duration-150 ease-out data-checked:translate-x-4 rtl:data-checked:-translate-x-4" />
                  </Switch.Root>
                  <span className="flex min-w-0 flex-1 flex-col">
                    {renaming === pl.id ? (
                      <input
                        autoFocus
                        defaultValue={pl.name}
                        aria-label={t("renamePlaylist")}
                        dir="auto"
                        onFocus={(e) => e.currentTarget.select()}
                        onBlur={(e) => rename(pl.id, e.currentTarget.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") rename(pl.id, e.currentTarget.value);
                          if (e.key === "Escape") {
                            e.stopPropagation();
                            setRenaming(null);
                          }
                        }}
                        className="-my-0.5 h-7 rounded-md bg-white/80 px-2 text-sm font-medium outline-2 outline-accent dark:bg-white/10"
                      />
                    ) : (
                      <button
                        className="w-fit max-w-full truncate rounded text-start text-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-accent"
                        onClick={() => setRenaming(pl.id)}
                        title={t("renamePlaylist")}
                        dir="auto"
                      >
                        {pl.name}
                      </button>
                    )}
                    <span className="truncate text-xs text-stone-500 dark:text-stone-400" dir="ltr">
                      {pl.url.startsWith("local:") ? t("playlistFromFile") : pl.url.replace(/^https?:\/\//, "")}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-stone-500 tabular-nums dark:text-stone-400">
                    {l?.status === "ready"
                      ? t("channelsCount").replace("{n}", num(l.channels.length.toLocaleString(lang === "fa" ? "fa-IR" : "en-US")))
                      : l?.status === "loading"
                        ? t("loadingShort")
                        : l?.status === "error"
                          ? t("loadFailed")
                          : ""}
                  </span>
                  <button className={small} onClick={() => setRenaming(pl.id)} aria-label={`${t("renamePlaylist")}: ${pl.name}`} title={t("renamePlaylist")}>
                    <PencilIcon width={15} height={15} />
                  </button>
                  {!pl.url.startsWith("local:") && (
                    <button className={small} onClick={() => onReload(pl)} aria-label={`${t("refreshPlaylists")}: ${pl.name}`} title={t("refreshPlaylists")}>
                      <ResetIcon width={15} height={15} />
                    </button>
                  )}
                  <button
                    className={cn(small, "hover:text-red-600 dark:hover:text-red-400")}
                    onClick={() => {
                      void forgetPlaylist(pl);
                      onChange((all) => all.filter((x) => x.id !== pl.id));
                    }}
                    aria-label={`${t("remove")}: ${pl.name}`}
                    title={t("remove")}
                  >
                    <TrashIcon width={15} height={15} />
                  </button>
                </li>
              );
            })}
            {playlists.length === 0 && <li className="px-2 py-3 text-center text-sm text-stone-500 dark:text-stone-400">{t("noPlaylists")}</li>}
          </ul>

          {/* Add from a link. */}
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!valid) return;
              const u = url.trim();
              add({ id: `pl-${Date.now().toString(36)}`, name: name.trim() || new URL(u).hostname, url: u, enabled: true });
              setName("");
              setUrl("");
            }}
          >
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <LinkIcon width={15} height={15} />
              {t("addPlaylistLink")}
            </span>
            <div className="flex gap-2 max-[520px]:flex-col">
              <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…/playlist.m3u" dir="ltr" spellCheck={false} aria-label={t("playlistUrl")} className={cn(field, "flex-[2]")} />
              <input value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} placeholder={t("playlistName")} dir="auto" aria-label={t("playlistName")} className={cn(field, "flex-1")} />
              <button type="submit" className={cn(buttonPrimary, "shrink-0")} disabled={!valid}>
                {t("add")}
              </button>
            </div>
          </form>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button className={cn(buttonSecondary, "inline-flex items-center gap-1.5")} onClick={() => fileRef.current?.click()}>
              <FileImportIcon width={15} height={15} />
              {t("openPlaylistFile")}
            </button>
            {missing.length > 0 && (
              <button className={cn(buttonSecondary, "inline-flex items-center gap-1.5")} onClick={() => onChange((all) => [...missing, ...all])}>
                <ResetIcon width={15} height={15} />
                {t("restorePlaylists")}
              </button>
            )}
            <button className={cn(buttonSecondary, "ms-auto")} onClick={onClose}>
              {t("done")}
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".m3u,.m3u8,audio/x-mpegurl,application/vnd.apple.mpegurl"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              const text = await f.text();
              if (!text.includes("#EXTINF")) return;
              const id = `file-${Date.now().toString(36)}`;
              await savePlaylistFile(id, text);
              add({ id, name: f.name.replace(/\.m3u8?$/i, ""), url: `local:${id}`, enabled: true });
            }}
          />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
