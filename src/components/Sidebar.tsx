import type { ReactNode } from "react";
import { MOODS, type Mood } from "../stations";
import { moodKey, useI18n } from "../i18n";
import { cn } from "../cn";
import { isMac } from "../platform";
import { CloudIcon, CoffeeIcon, FocusIcon, RadioIcon, SearchIcon, ShuffleIcon, StarIcon, SunsetIcon } from "./Icons";

export type Filter = "all" | "favorites" | Mood;

const MOOD_ICONS: Record<Mood, ReactNode> = {
  focus: <FocusIcon />,
  lofi: <CoffeeIcon />,
  synthwave: <SunsetIcon />,
  ambient: <CloudIcon />,
  eclectic: <ShuffleIcon />,
};

interface Props {
  filter: Filter;
  query: string;
  onFilter: (f: Filter) => void;
  onQuery: (q: string) => void;
}

function Item({ active, icon, label, onClick }: { active: boolean; icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <li>
      <button
        onClick={onClick}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex h-9 w-full items-center gap-3 rounded-md px-3 text-start text-sm focus-visible:outline-2 focus-visible:outline-accent",
          active
            ? "bg-neutral-900/[0.07] font-medium text-neutral-900 dark:bg-white/10 dark:text-white"
            : "text-neutral-700 hover:bg-neutral-900/[0.04] dark:text-neutral-300 dark:hover:bg-white/5",
        )}
      >
        <span className={cn("shrink-0", active ? "text-accent" : "text-neutral-500 dark:text-neutral-400")}>{icon}</span>
        <span className="truncate">{label}</span>
      </button>
    </li>
  );
}

export function Sidebar({ filter, query, onFilter, onQuery }: Props) {
  const { t } = useI18n();
  return (
    <aside className="flex w-60 shrink-0 flex-col border-e border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950">
      <div className={cn("flex h-13 shrink-0 items-center px-5", isMac && "justify-end")} data-tauri-drag-region>
        {!isMac && (
          <span className="text-sm font-semibold" dir="ltr" data-tauri-drag-region>
            YoRHa FM
          </span>
        )}
      </div>
      <div className="px-3 pb-3">
        <label className="flex h-9 items-center gap-2 rounded-md bg-neutral-900/[0.06] px-3 text-neutral-500 focus-within:outline-2 focus-within:outline-accent dark:bg-white/10 dark:text-neutral-400">
          <SearchIcon width={15} height={15} />
          <input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder={t("search")}
            spellCheck={false}
            className="min-w-0 flex-1 bg-transparent text-sm text-neutral-900 outline-none placeholder:text-neutral-500 dark:text-white dark:placeholder:text-neutral-400"
          />
        </label>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        <h2 className="px-3 pt-2 pb-1 text-xs font-semibold text-neutral-500 dark:text-neutral-400">{t("library")}</h2>
        <ul className="flex flex-col gap-0.5">
          <Item active={filter === "all"} icon={<RadioIcon />} label={t("allStations")} onClick={() => onFilter("all")} />
          <Item active={filter === "favorites"} icon={<StarIcon />} label={t("favorites")} onClick={() => onFilter("favorites")} />
        </ul>
        <h2 className="px-3 pt-6 pb-1 text-xs font-semibold text-neutral-500 dark:text-neutral-400">{t("moods")}</h2>
        <ul className="flex flex-col gap-0.5">
          {MOODS.map((m) => (
            <Item key={m} active={filter === m} icon={MOOD_ICONS[m]} label={t(moodKey(m))} onClick={() => onFilter(m)} />
          ))}
        </ul>
      </nav>
    </aside>
  );
}
