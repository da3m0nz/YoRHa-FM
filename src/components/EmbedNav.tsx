import { Menu } from "@base-ui/react/menu";
import type { ReactNode } from "react";
import { MOODS } from "../stations";
import { countryLabel } from "../radioBrowser";
import { moodKey, useI18n } from "../i18n";
import { cn } from "../cn";
import { Flag } from "./Flag";
import { MOOD_ICONS, type Filter } from "./Sidebar";
import { ChevronDownIcon, GlobeIcon, PlusIcon, SearchIcon } from "./Icons";

interface Props {
  filter: Filter;
  query: string;
  onFilter: (f: Filter) => void;
  onQuery: (q: string) => void;
  onAddStation: () => void;
  onAllCountries: () => void;
  countries: string[];
}

const pill =
  "inline-flex h-8 shrink-0 cursor-default items-center gap-1 rounded-full px-3 text-[13px] whitespace-nowrap transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-accent";
const idle = "bg-stone-900/5 text-stone-700 hover:bg-stone-900/10 dark:bg-white/8 dark:text-stone-300 dark:hover:bg-white/14";
const on = "bg-accent font-medium text-on-accent shadow-sm";
const itemClass =
  "flex h-8 cursor-default items-center gap-2.5 rounded-lg px-3 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-on-accent";
const popup =
  "glass-thin max-h-(--available-height) min-w-52 origin-(--transform-origin) overflow-y-auto rounded-xl p-1 text-ink transition-[scale,opacity] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0";

function Pick({ label, active, children }: { label: string; active: boolean; children: ReactNode }) {
  return (
    <Menu.Root>
      <Menu.Trigger className={cn(pill, active ? on : idle)}>
        {label}
        <ChevronDownIcon width={13} height={13} className="opacity-70" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="z-50 outline-none" sideOffset={6} align="start">
          <Menu.Popup className={popup}>{children}</Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

/**
 * Plugin mode: the sidebar's places as one row at the top, so YoRHa FM fits
 * inside the host app's own window next to its sidebar.
 */
export function EmbedNav({ filter, query, onFilter, onQuery, onAddStation, onAllCountries, countries }: Props) {
  const { t, lang } = useI18n();
  const places: [Filter, string][] = [
    ["all", t("allStations")],
    ["radio", t("radioOnly")],
    ["video", t("videoOnly")],
    ["tv", t("liveTV")],
    ["podcasts", t("podcasts")],
    ["favorites", t("favorites")],
  ];
  const country = filter.startsWith("country:") ? filter.slice(8) : null;
  const mood = (MOODS as readonly string[]).includes(filter) ? (filter as (typeof MOODS)[number]) : null;
  return (
    <nav className="flex min-w-0 flex-1 items-center gap-2" aria-label={t("library")}>
      {/* Scrolls sideways when the window is narrow; the edges fade to show there's more. */}
      <div className="flex min-w-0 items-center gap-1 overflow-x-auto py-1 [scrollbar-width:none] [mask-image:linear-gradient(to_right,transparent,black_8px,black_calc(100%-16px),transparent)] rtl:[mask-image:linear-gradient(to_left,transparent,black_8px,black_calc(100%-16px),transparent)] px-1">
        {places.map(([f, label]) => (
          <button key={f} className={cn(pill, filter === f ? on : idle)} aria-current={filter === f ? "page" : undefined} onClick={() => onFilter(f)}>
            {label}
          </button>
        ))}
        <Pick label={country ? countryLabel(country, lang, t) : t("countries")} active={!!country}>
          {countries.map((c) => (
            <Menu.Item key={c} className={itemClass} onClick={() => onFilter(`country:${c}`)}>
              <Flag code={c} className="w-[17px]" />
              {countryLabel(c, lang, t)}
            </Menu.Item>
          ))}
          {countries.length > 0 && <Menu.Separator className="mx-2 my-1 h-px bg-stone-200 dark:bg-stone-700" />}
          <Menu.Item className={itemClass} onClick={onAllCountries}>
            <GlobeIcon width={16} height={16} className="opacity-70" />
            {t("allCountries")}
          </Menu.Item>
        </Pick>
        <Pick label={mood ? t(moodKey(mood)) : t("moods")} active={!!mood}>
          {MOODS.map((m) => (
            <Menu.Item key={m} className={itemClass} onClick={() => onFilter(m)}>
              <span className="opacity-70 [&_svg]:size-4">{MOOD_ICONS[m]}</span>
              {t(moodKey(m))}
            </Menu.Item>
          ))}
        </Pick>
      </div>
      <button className={cn(pill, idle, "ms-auto w-8 justify-center px-0")} onClick={onAddStation} aria-label={t("addStation")} title={t("addStation")}>
        <PlusIcon width={15} height={15} />
      </button>
      <label className="flex h-8 w-36 shrink-0 items-center gap-2 rounded-full transition-[width] duration-200 ease-out focus-within:w-52 bg-stone-900/5 px-3 text-stone-500 focus-within:outline-2 focus-within:outline-accent dark:bg-white/8 dark:text-stone-400">
        <SearchIcon width={14} height={14} />
        <input
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder={t("searchShort")}
          aria-label={t("search")}
          spellCheck={false}
          className="min-w-0 flex-1 bg-transparent text-sm text-stone-900 outline-none placeholder:text-stone-500 dark:text-white dark:placeholder:text-stone-400"
        />
      </label>
    </nav>
  );
}
