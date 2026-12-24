import { useState } from "react";
import type { ReactNode } from "react";
import { MOODS, type Mood } from "../stations";
import { countryLabel } from "../radioBrowser";
import { Flag } from "./Flag";
import { AppName } from "./AppName";
import { moodKey, useI18n } from "../i18n";
import { cn } from "../cn";
import { isMac } from "../platform";
import { BoltIcon, DiscIcon, GamepadIcon, MountainIcon, PickIcon, PlanetIcon, RadioactiveIcon, SetarIcon, WindowIcon, CastleIcon, CloseIcon, CodeIcon, GlobeIcon, GuitarIcon, ViolinIcon, HeadphonesIcon, LeafIcon, SaxIcon, CloudIcon, CoffeeIcon, VideoIcon, TvIcon, PodcastIcon, AntennaIcon, FocusIcon, PlusIcon, RadioIcon, SearchIcon, ShuffleIcon, StarIcon, SunsetIcon } from "./Icons";

export type Filter = "all" | "radio" | "video" | "tv" | "podcasts" | "favorites" | Mood | `country:${string}`;

export const MOOD_ICONS: Record<Mood, ReactNode> = {
  coding: <CodeIcon />,
  focus: <FocusIcon />,
  classical: <ViolinIcon />,
  instrumental: <GuitarIcon />,
  medieval: <CastleIcon />,
  hiphop: <HeadphonesIcon />,
  noise: <LeafIcon />,
  lofi: <CoffeeIcon />,
  jazz: <SaxIcon />,
  synthwave: <SunsetIcon />,
  ambient: <CloudIcon />,
  eclectic: <ShuffleIcon />,
  electronic: <BoltIcon />,
  game: <GamepadIcon />,
  postrock: <MountainIcon />,
  soul: <DiscIcon />,
  rock: <PickIcon />,
  world: <GlobeIcon />,
  persian: <SetarIcon />,
  fallout: <RadioactiveIcon />,
  interstellar: <PlanetIcon />,
  scenes: <WindowIcon />,
};

interface Props {
  filter: Filter;
  query: string;
  onFilter: (f: Filter) => void;
  onQuery: (q: string) => void;
  onAddStation: () => void;
  onAllCountries: () => void;
  /** Countries pinned in the sidebar, in the user's order. */
  countries: string[];
  onCountries: (codes: string[]) => void;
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

export function Sidebar({ filter, query, onFilter, onQuery, onAddStation, onAllCountries, countries, onCountries }: Props) {
  const { t, lang } = useI18n();
  // Drag to reorder the pinned countries.
  const [dragging, setDragging] = useState<string | null>(null);
  const moveTo = (code: string, target: string) => {
    if (code === target) return;
    const list = countries.filter((c) => c !== code);
    list.splice(list.indexOf(target) + (countries.indexOf(code) < countries.indexOf(target) ? 1 : 0), 0, code);
    onCountries(list);
  };
  return (
    <aside className="glass m-2 me-0 flex w-60 shrink-0 flex-col rounded-2xl">
      <div className={cn("flex h-13 shrink-0 items-center px-5", isMac && "justify-end")} data-tauri-drag-region>
        {!isMac && (
          <AppName className="text-2xl" />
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
          <Item active={filter === "tv"} icon={<TvIcon />} label={t("liveTV")} onClick={() => onFilter("tv")} />
          <Item active={filter === "podcasts"} icon={<PodcastIcon />} label={t("podcasts")} onClick={() => onFilter("podcasts")} />
          <Item active={filter === "favorites"} icon={<StarIcon />} label={t("favorites")} onClick={() => onFilter("favorites")} />
          <Item active={false} icon={<PlusIcon />} label={t("addStation")} onClick={onAddStation} />
        </ul>
        <h2 className="px-3 pt-6 pb-1 text-xs font-semibold text-stone-500 dark:text-stone-400">{t("countries")}</h2>
        <ul className="flex flex-col gap-0.5">
          {countries.map((c) => (
            <li
              key={c}
              draggable
              onDragStart={(e) => {
                setDragging(c);
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", c);
              }}
              onDragEnd={() => setDragging(null)}
              onDragOver={(e) => {
                if (!dragging) return;
                e.preventDefault();
                moveTo(dragging, c);
              }}
              onDrop={(e) => e.preventDefault()}
              className={cn("group/country relative", dragging === c && "opacity-50")}
              title={t("dragToReorder")}
            >
              <button
                onClick={() => onFilter(`country:${c}`)}
                aria-current={filter === `country:${c}` ? "page" : undefined}
                className={cn(
                  "flex h-9 w-full cursor-default items-center gap-3 rounded-lg ps-3 pe-9 text-start text-sm transition-[translate] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-accent",
                  filter === `country:${c}`
                    ? "bg-white/70 font-medium text-stone-900 shadow-sm dark:bg-white/10 dark:text-white"
                    : "text-stone-700 hover:bg-white/45 dark:text-stone-300 dark:hover:bg-white/5",
                )}
              >
                <Flag code={c} />
                <span className="truncate">{countryLabel(c, lang, t)}</span>
              </button>
              <button
                onClick={() => {
                  onCountries(countries.filter((x) => x !== c));
                  if (filter === `country:${c}`) onFilter("radio");
                }}
                className="absolute end-1.5 top-1/2 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-stone-500 opacity-0 transition-opacity group-hover/country:opacity-100 hover:bg-stone-900/10 hover:text-stone-900 focus-visible:opacity-100 dark:text-stone-400 dark:hover:bg-white/15 dark:hover:text-white"
                aria-label={`${t("removeCountry")}: ${countryLabel(c, lang, t)}`}
                title={t("removeCountry")}
              >
                <CloseIcon width={12} height={12} />
              </button>
            </li>
          ))}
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
