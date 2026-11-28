import type { ReactNode } from "react";
import { MOODS, type Mood } from "../stations";
import { COUNTRY_LISTS, countryDisplayName } from "../radioBrowser";
import { flagOf } from "./CountriesDialog";
import { moodKey, useI18n, type TKey } from "../i18n";
import { cn } from "../cn";
import { isMac } from "../platform";
import { CodeIcon, GlobeIcon, PersianIcon, UsaIcon, ViolinIcon, HeadphonesIcon, LeafIcon, SaxIcon, CloudIcon, CoffeeIcon, VideoIcon, AntennaIcon, FocusIcon, PlusIcon, RadioIcon, SearchIcon, ShuffleIcon, StarIcon, SunsetIcon } from "./Icons";

export type Filter = "all" | "radio" | "video" | "favorites" | Mood | `country:${string}`;

const MOOD_ICONS: Record<Mood, ReactNode> = {
  coding: <CodeIcon />,
  focus: <FocusIcon />,
  classical: <ViolinIcon />,
  hiphop: <HeadphonesIcon />,
  noise: <LeafIcon />,
  lofi: <CoffeeIcon />,
  jazz: <SaxIcon />,
  synthwave: <SunsetIcon />,
  ambient: <CloudIcon />,
  eclectic: <ShuffleIcon />,
};

interface Props {
  filter: Filter;
  query: string;
  onFilter: (f: Filter) => void;
  onQuery: (q: string) => void;
  onAddStation: () => void;
  onAllCountries: () => void;
}

function Item({ active, icon, label, onClick }: { active: boolean; icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <li>
      <button
        onClick={onClick}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex h-9 w-full items-center gap-3 rounded-lg px-3 text-start text-sm transition-[translate] duration-150 ease-out hover:translate-x-0.5 rtl:hover:-translate-x-0.5 focus-visible:outline-2 focus-visible:outline-accent",
          active
            ? "bg-white/70 font-medium text-stone-900 shadow-sm dark:bg-white/10 dark:text-white"
            : "text-stone-700 hover:bg-white/45 dark:text-stone-300 dark:hover:bg-white/5",
        )}
      >
        <span className={cn("shrink-0", active ? "text-accent" : "text-stone-500 dark:text-stone-400")}>{icon}</span>
        <span className="truncate">{label}</span>
      </button>
    </li>
  );
}

export function Sidebar({ filter, query, onFilter, onQuery, onAddStation, onAllCountries }: Props) {
  const { t, lang } = useI18n();
  // A country opened from "All countries" shows up under the pinned ones while it's open.
  const openCountry = filter.startsWith("country:") ? filter.slice("country:".length) : null;
  const extraCountry = openCountry && !COUNTRY_LISTS.some((c) => c.id === openCountry) ? openCountry : null;
  return (
    <aside className="glass m-2 me-0 flex w-60 shrink-0 flex-col rounded-2xl">
      <div className={cn("flex h-13 shrink-0 items-center px-5", isMac && "justify-end")} data-tauri-drag-region>
        {!isMac && (
          <span className="font-display text-2xl font-medium" dir="ltr" data-tauri-drag-region>
            YoRHa <span className="text-accent italic">FM</span>
          </span>
        )}
      </div>
      <div className="px-3 pb-3">
        <label className="flex h-9 items-center gap-2 rounded-lg bg-white/55 px-3 shadow-inner shadow-stone-900/5 text-stone-500 focus-within:outline-2 focus-within:outline-accent dark:bg-white/10 dark:text-stone-400">
          <SearchIcon width={15} height={15} />
          <input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder={t("search")}
            spellCheck={false}
            className="min-w-0 flex-1 bg-transparent text-sm text-stone-900 outline-none placeholder:text-stone-500 dark:text-white dark:placeholder:text-stone-400"
          />
        </label>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        <h2 className="px-3 pt-2 pb-1 text-xs font-semibold text-stone-500 dark:text-stone-400">{t("library")}</h2>
        <ul className="flex flex-col gap-0.5">
          <Item active={filter === "all"} icon={<RadioIcon />} label={t("allStations")} onClick={() => onFilter("all")} />
          <Item active={filter === "radio"} icon={<AntennaIcon />} label={t("radioOnly")} onClick={() => onFilter("radio")} />
          <Item active={filter === "video"} icon={<VideoIcon />} label={t("videoOnly")} onClick={() => onFilter("video")} />
          <Item active={filter === "favorites"} icon={<StarIcon />} label={t("favorites")} onClick={() => onFilter("favorites")} />
          <Item active={false} icon={<PlusIcon />} label={t("addStation")} onClick={onAddStation} />
        </ul>
        <h2 className="px-3 pt-6 pb-1 text-xs font-semibold text-stone-500 dark:text-stone-400">{t("countries")}</h2>
        <ul className="flex flex-col gap-0.5">
          {COUNTRY_LISTS.map((c) => (
            <Item
              key={c.id}
              active={filter === `country:${c.id}`}
              icon={c.id === "US" ? <UsaIcon width={21} height={21} /> : <PersianIcon width={21} height={21} />}
              label={t(`country_${c.id}` as TKey)}
              onClick={() => onFilter(`country:${c.id}`)}
            />
          ))}
          {extraCountry && (
            <Item
              active
              icon={<span className="inline-flex w-[21px] justify-center text-base leading-none">{flagOf(extraCountry)}</span>}
              label={countryDisplayName(extraCountry, lang)}
              onClick={() => onFilter(`country:${extraCountry}`)}
            />
          )}
          <Item active={false} icon={<GlobeIcon width={19} height={19} />} label={t("allCountries")} onClick={onAllCountries} />
        </ul>
        <h2 className="px-3 pt-6 pb-1 text-xs font-semibold text-stone-500 dark:text-stone-400">{t("moods")}</h2>
        <ul className="flex flex-col gap-0.5">
          {MOODS.map((m) => (
            <Item key={m} active={filter === m} icon={MOOD_ICONS[m]} label={t(moodKey(m))} onClick={() => onFilter(m)} />
          ))}
        </ul>
      </nav>
    </aside>
  );
}
