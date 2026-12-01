import { useEffect, useMemo, useRef, useState } from "react";
import { Menu } from "@base-ui/react/menu";
import { Select } from "@base-ui/react/select";
import { Dialog } from "@base-ui/react/dialog";
import { useI18n } from "../i18n";
import { cn } from "../cn";
import { useLocalState } from "../useLocalState";
import { BUILT_IN_PLAYLISTS, forgetPlaylist, loadPlaylist, savePlaylistFile, type Channel, type Playlist } from "../iptv";
import { countryDisplayName } from "../radioBrowser";
import { Flag } from "./Flag";
import { buttonPrimary, buttonSecondary, dialogBackdrop, dialogPopup } from "./AddStationDialog";
import { CheckIcon, FileImportIcon, HistoryIcon, LinkIcon, PlaylistAddIcon, ResetIcon, SearchIcon, SelectorIcon, SpeakerWaveIcon, StarIcon, TvIcon } from "./Icons";

interface Props {
  currentId: string | null;
  playing: boolean;
  onPlay: (ch: Channel, playlistName: string) => void;
  /** The channels on screen, in order (for next / previous). */
  onList: (list: { ch: Channel; playlist: string }[]) => void;
  favorites: Channel[];
  onToggleFavorite: (ch: Channel) => void;
  recent: Channel[];
}

type Source = "favorites" | "recent" | string;
type Load = { status: "loading" | "ready" | "error"; channels: Channel[] };

const PAGE = 60;

/** iptv-org's standard categories in Persian (other playlists keep their own names). */
const CATEGORY_FA: Record<string, string> = {"Animation": "انیمیشن", "Auto": "خودرو", "Business": "کسب‌وکار", "Classic": "کلاسیک", "Comedy": "کمدی", "Cooking": "آشپزی", "Culture": "فرهنگ", "Documentary": "مستند", "Education": "آموزش", "Entertainment": "سرگرمی", "Family": "خانواده", "General": "عمومی", "Interactive": "تعاملی", "Kids": "کودک", "Legislative": "مجلس", "Lifestyle": "سبک زندگی", "Movies": "فیلم", "Music": "موسیقی", "News": "خبر", "Outdoor": "طبیعت‌گردی", "Public": "عمومی دولتی", "Relax": "آرامش", "Religious": "مذهبی", "Science": "علم", "Series": "سریال", "Shop": "خرید", "Sports": "ورزش", "Travel": "سفر", "Weather": "هواشناسی"};
const categoryName = (g: string, lang: string) => (lang === "fa" ? (CATEGORY_FA[g] ?? g) : g);
const chip =
  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-accent";
const chipOff = "bg-stone-900/5 text-stone-600 hover:bg-stone-900/10 hover:text-stone-900 dark:bg-white/10 dark:text-stone-300 dark:hover:bg-white/15 dark:hover:text-white";
const chipOn = "bg-ink text-paper dark:bg-white dark:text-stone-900";
const menuPopup =
  "glass-thin max-h-(--available-height) min-w-56 origin-(--transform-origin) overflow-y-auto rounded-xl p-1 text-ink transition-[scale,opacity] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0";
const menuItem = "flex h-8 cursor-default items-center gap-2.5 rounded-lg px-2.5 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-white";

/** A dropdown for categories and countries. */
function Picker({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string; count?: number; flag?: string }[] }) {
  const { num } = useI18n();
  const current = options.find((o) => o.value === value) ?? options[0];
  return (
    <Select.Root value={value} onValueChange={(v) => onChange(v as string)}>
      <Select.Trigger
        aria-label={label}
        className="inline-flex h-8 max-w-56 min-w-0 items-center gap-2 rounded-lg bg-white/60 px-2.5 text-sm shadow-sm shadow-stone-900/5 hover:bg-white/80 focus-visible:outline-2 focus-visible:outline-accent dark:bg-white/10 dark:hover:bg-white/15"
      >
        {current?.flag && <Flag code={current.flag} className="w-[18px]" />}
        <span className="truncate">{current?.label}</span>
        <SelectorIcon width={14} height={14} className="ms-auto shrink-0 opacity-60" />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner className="z-50 outline-none" sideOffset={6} alignItemWithTrigger={false}>
          <Select.Popup className={menuPopup}>
            <Select.List>
              {options.map((o) => (
                <Select.Item key={o.value} value={o.value} className={menuItem}>
                  {o.flag && <Flag code={o.flag} className="w-[18px]" />}
                  <Select.ItemText className="flex-1 truncate">{o.label}</Select.ItemText>
                  {o.count !== undefined && <span className="text-xs tabular-nums opacity-60">{num(o.count)}</span>}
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

/** Channel logo on a neutral tile; the initials when there's no logo or it fails. */
function Logo({ ch }: { ch: Channel }) {
  const [failed, setFailed] = useState(false);
  // Initials from the words that start with a letter ("00s Replay" → "R"); otherwise the first characters.
  const words = ch.name.replace(/[^\p{L}\p{N} ]/gu, "").split(/\s+/).filter(Boolean);
  const lettered = words.filter((w) => /^\p{L}/u.test(w));
  const initials = (lettered.length ? lettered.slice(0, 2).map((w) => w[0]).join("") : (words[0] ?? "").slice(0, 3)).toUpperCase();
  return (
    <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl bg-white shadow-sm shadow-stone-900/10 ring-1 ring-stone-900/5 dark:bg-white/[0.08] dark:ring-white/10">
      {ch.logo && !failed ? (
        <img src={ch.logo} alt="" loading="lazy" draggable={false} referrerPolicy="no-referrer" onError={() => setFailed(true)} className="max-h-[62%] max-w-[72%] object-contain" />
      ) : (
        <span className="text-xl font-bold text-stone-400 dark:text-stone-500">{initials || <TvIcon width={26} height={26} />}</span>
      )}
    </div>
  );
}

/**
 * Live TV: channels from public playlists (and the user's own), with each
 * playlist's own categories, a country filter and search.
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
  const [adding, setAdding] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);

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

  // The source's own categories and its countries, with counts.
  const { categories, countries } = useMemo(() => {
    const cats = new Map<string, number>();
    const ctry = new Map<string, number>();
    for (const ch of base) {
      for (const g of ch.groups) cats.set(g, (cats.get(g) ?? 0) + 1);
      if (ch.country) ctry.set(ch.country, (ctry.get(ch.country) ?? 0) + 1);
    }
    return {
      categories: [...cats].sort((a, b) => a[0].localeCompare(b[0])),
      countries: [...ctry].map(([code, n]) => ({ code, n, name: countryDisplayName(code, lang) })).sort((a, b) => a.name.localeCompare(b.name, lang)),
    };
  }, [base, lang]);

  // Filters from another source may not exist here.
  useEffect(() => {
    setCategory("");
    setCountry("");
  }, [source]);
  const q = query.trim().toLowerCase();
  const list = useMemo(
    () =>
      base.filter(
        (ch) =>
          (!category || ch.groups.includes(category)) &&
          (!country || ch.country === country) &&
          (!q || ch.name.toLowerCase().includes(q) || ch.groups.some((g) => g.toLowerCase().includes(q))),
      ),
    [base, category, country, q],
  );
  useEffect(() => setShown(PAGE), [list]);
  useEffect(() => {
    p.onList(list.map((ch) => ({ ch, playlist: playlistName(ch.source) })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list]);

  // Show more as the list scrolls (thousands of channels).
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => e[0]?.isIntersecting && setShown((n) => n + PAGE), { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [list, shown]);

  const favIds = new Set(p.favorites.map((c) => c.id));

  const addFile = async (file: File) => {
    const text = await file.text();
    if (!text.includes("#EXTINF")) return;
    const id = `file-${Date.now().toString(36)}`;
    await savePlaylistFile(id, text);
    const pl: Playlist = { id, name: file.name.replace(/\.m3u8?$/i, ""), url: `local:${id}`, enabled: true };
    setPlaylists((all) => [...all, pl]);
    setSource(id);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Sources: favorites, recent, then each playlist, and the playlist menu. */}
      <div className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1">
        <button className={cn(chip, source === "favorites" ? chipOn : chipOff)} onClick={() => setSource("favorites")} aria-pressed={source === "favorites"}>
          <StarIcon width={14} height={14} filled={source === "favorites"} />
          {t("favorites")}
        </button>
        <button className={cn(chip, source === "recent" ? chipOn : chipOff)} onClick={() => setSource("recent")} aria-pressed={source === "recent"}>
          <HistoryIcon width={14} height={14} />
          {t("tvRecent")}
        </button>
        <span className="mx-1 h-5 w-px shrink-0 bg-stone-900/10 dark:bg-white/15" aria-hidden />
        {enabled.map((pl) => {
          const l = loads[pl.id];
          return (
            <button key={pl.id} className={cn(chip, source === pl.id ? chipOn : chipOff)} onClick={() => setSource(pl.id)} aria-pressed={source === pl.id}>
              {pl.name}
              {l?.status === "ready" && <span className="text-xs tabular-nums opacity-60">{num(l.channels.length)}</span>}
              {l?.status === "loading" && <span className="size-1.5 animate-pulse rounded-full bg-current opacity-60" aria-hidden />}
            </button>
          );
        })}
        <Menu.Root>
          <Menu.Trigger className={cn(chip, chipOff, "px-2.5")} aria-label={t("playlistsLabel")} title={t("playlistsLabel")}>
            <PlaylistAddIcon width={16} height={16} />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner className="z-50 outline-none" sideOffset={6} align="end">
              <Menu.Popup className={menuPopup}>
                <Menu.Item className={menuItem} onClick={() => setAdding(true)}>
                  <LinkIcon width={15} height={15} />
                  {t("addPlaylistLink")}
                </Menu.Item>
                <Menu.Item className={menuItem} onClick={() => fileRef.current?.click()}>
                  <FileImportIcon width={15} height={15} />
                  {t("openPlaylistFile")}
                </Menu.Item>
                <Menu.Item className={menuItem} onClick={() => enabled.forEach((pl) => load(pl, true))}>
                  <ResetIcon width={15} height={15} />
                  {t("refreshPlaylists")}
                </Menu.Item>
                <Menu.Separator className="mx-2 my-1 h-px bg-stone-200 dark:bg-stone-700" />
                <Menu.Group>
                  <Menu.GroupLabel className="px-2.5 pt-1 pb-1 text-xs text-stone-500 dark:text-stone-400">{t("playlistsLabel")}</Menu.GroupLabel>
                  {playlists.map((pl) => (
                    <Menu.CheckboxItem
                      key={pl.id}
                      checked={pl.enabled}
                      closeOnClick={false}
                      onCheckedChange={(on) => setPlaylists((all) => all.map((x) => (x.id === pl.id ? { ...x, enabled: on } : x)))}
                      className={menuItem}
                    >
                      <span className="flex w-4">
                        <Menu.CheckboxItemIndicator>
                          <CheckIcon width={14} height={14} />
                        </Menu.CheckboxItemIndicator>
                      </span>
                      <span className="flex-1 truncate">{pl.name}</span>
                      {!pl.builtIn && (
                        <span
                          role="button"
                          tabIndex={-1}
                          className="text-xs opacity-70 hover:opacity-100"
                          onClick={(e) => {
                            e.stopPropagation();
                            void forgetPlaylist(pl);
                            setPlaylists((all) => all.filter((x) => x.id !== pl.id));
                          }}
                        >
                          {t("remove")}
                        </span>
                      )}
                    </Menu.CheckboxItem>
                  ))}
                </Menu.Group>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
        <input
          ref={fileRef}
          type="file"
          accept=".m3u,.m3u8,audio/x-mpegurl,application/vnd.apple.mpegurl"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void addFile(f);
            e.target.value = "";
          }}
        />
      </div>

      {/* Search and the source's own categories / countries. */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex h-8 min-w-44 flex-1 items-center gap-2 rounded-lg bg-white/60 px-2.5 shadow-sm shadow-stone-900/5 focus-within:outline-2 focus-within:outline-accent dark:bg-white/10">
          <SearchIcon width={15} height={15} className="shrink-0 text-stone-500 dark:text-stone-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchChannels")}
            spellCheck={false}
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-stone-500 dark:placeholder:text-stone-400"
          />
        </label>
        {categories.length > 0 && (
          <Picker
            label={t("tvCategory")}
            value={category}
            onChange={setCategory}
            options={[{ value: "", label: t("allCategories"), count: base.length }, ...categories.map(([g, n]) => ({ value: g, label: categoryName(g, lang), count: n }))]}
          />
        )}
        {countries.length > 1 && (
          <Picker
            label={t("tvCountry")}
            value={country}
            onChange={setCountry}
            options={[{ value: "", label: t("allCountries") }, ...countries.map((c) => ({ value: c.code, label: c.name, count: c.n, flag: c.code }))]}
          />
        )}
      </div>

      {status === "loading" && base.length === 0 ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-x-4 gap-y-5 motion-safe:animate-pulse" aria-busy="true" aria-label={t("loadingChannels")}>
          {Array.from({ length: 12 }, (_, i) => (
            <li key={i} className="flex flex-col gap-2">
              <div className="aspect-video w-full rounded-xl bg-stone-900/[0.07] dark:bg-white/[0.07]" />
              <div className="h-3.5 w-3/4 rounded bg-stone-900/[0.07] dark:bg-white/[0.07]" />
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
        <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
          <span className="mb-1 flex size-12 items-center justify-center rounded-2xl bg-stone-900/5 text-stone-500 dark:bg-white/10 dark:text-stone-400">
            {source === "favorites" ? <StarIcon width={22} height={22} /> : source === "recent" ? <HistoryIcon width={22} height={22} /> : <TvIcon width={22} height={22} />}
          </span>
          <p className="text-[15px] font-semibold text-balance">{source === "favorites" ? t("tvFavEmptyTitle") : source === "recent" ? t("nothingYet") : t("noChannels")}</p>
          <p className="max-w-xs text-sm text-pretty text-stone-500 dark:text-stone-400">
            {source === "favorites" ? t("tvFavEmpty") : source === "recent" ? t("tvRecentEmpty") : t("noResultsBody")}
          </p>
        </div>
      ) : (
        <>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-x-4 gap-y-5">
            {list.slice(0, shown).map((ch) => {
              const current = ch.id === p.currentId;
              const fav = favIds.has(ch.id);
              return (
                <li key={ch.id} className="group relative">
                  <button
                    onClick={() => p.onPlay(ch, playlistName(ch.source))}
                    aria-current={current ? "true" : undefined}
                    className="flex w-full flex-col gap-2 text-start focus-visible:outline-none"
                  >
                    <div
                      className={cn(
                        "w-full rounded-xl transition-transform duration-200 ease-out group-hover:-translate-y-1 group-has-[:focus-visible]:outline-2 group-has-[:focus-visible]:outline-offset-2 group-has-[:focus-visible]:outline-accent",
                        current && "outline-2 outline-offset-2 outline-accent",
                      )}
                    >
                      <Logo ch={ch} />
                    </div>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="flex items-center gap-1.5 text-sm font-medium">
                        {current && p.playing && <SpeakerWaveIcon width={14} height={14} className="shrink-0 text-accent" />}
                        <span className="truncate" dir="auto">
                          {ch.name}
                        </span>
                      </span>
                      <span className="flex min-w-0 items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
                        {ch.country && <Flag code={ch.country} className="w-4" />}
                        <span className="truncate" dir="auto">
                          {ch.groups[0] ? categoryName(ch.groups[0], lang) : ch.country ? countryDisplayName(ch.country, lang) : ""}
                        </span>
                        {ch.quality && <span className="ms-auto shrink-0 rounded bg-stone-900/[0.06] px-1 text-[10px] font-semibold tabular-nums dark:bg-white/10">{ch.quality}</span>}
                        {ch.geoBlocked && (
                          <span className="shrink-0 rounded bg-amber-500/15 px-1 text-[10px] font-semibold text-amber-800 dark:text-amber-300" title={t("geoBlockedBody")}>
                            {t("geoBlocked")}
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                  <button
                    onClick={() => p.onToggleFavorite(ch)}
                    aria-label={fav ? t("unfavorite") : t("favorite")}
                    title={fav ? t("unfavorite") : t("favorite")}
                    aria-pressed={fav}
                    className={cn(
                      "absolute end-1.5 top-1.5 inline-flex size-7 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-white",
                      fav ? "opacity-100" : "opacity-0 group-hover:opacity-100",
                    )}
                  >
                    <StarIcon filled={fav} width={13} height={13} />
                  </button>
                </li>
              );
            })}
          </ul>
          {shown < list.length && <div ref={sentinel} className="h-8" aria-hidden />}
          <p className="pt-2 text-center text-xs text-pretty text-stone-500 dark:text-stone-400">{t("tvNotice")}</p>
        </>
      )}

      <AddPlaylistDialog
        open={adding}
        onClose={() => setAdding(false)}
        onAdd={(name, url) => {
          const id = `pl-${Date.now().toString(36)}`;
          setPlaylists((all) => [...all, { id, name, url, enabled: true }]);
          setSource(id);
          setAdding(false);
        }}
      />
    </div>
  );
}

function AddPlaylistDialog({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (name: string, url: string) => void }) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (open) {
      setName("");
      setUrl("");
    }
  }, [open]);
  const valid = /^https?:\/\/\S+$/i.test(url.trim());
  const field =
    "h-10 w-full rounded-lg bg-white/70 px-3 text-sm text-ink shadow-inner shadow-stone-900/5 outline-none placeholder:text-stone-500 focus:outline-2 focus:outline-accent dark:bg-white/10 dark:placeholder:text-stone-400";
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className={dialogBackdrop} />
        <Dialog.Popup className={dialogPopup}>
          <Dialog.Title className="font-display text-2xl font-medium">{t("addPlaylist")}</Dialog.Title>
          <Dialog.Description className="-mt-2 text-sm text-pretty text-stone-600 dark:text-stone-400">{t("addPlaylistBody")}</Dialog.Description>
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!valid) return;
              const u = url.trim();
              onAdd(name.trim() || new URL(u).hostname, u);
            }}
          >
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              {t("playlistUrl")}
              <input autoFocus value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…/playlist.m3u" dir="ltr" spellCheck={false} className={field} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              {t("playlistName")}
              <input value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} dir="auto" className={field} />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className={buttonSecondary} onClick={onClose}>
                {t("cancel")}
              </button>
              <button type="submit" className={buttonPrimary} disabled={!valid}>
                {t("add")}
              </button>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
