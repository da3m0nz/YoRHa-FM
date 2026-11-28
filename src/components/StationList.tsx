import { useMemo, useState } from "react";
import { MOODS, type Mood, type Station } from "../stations";
import { moodKey, useI18n } from "../i18n";
import { StationArt } from "./StationArt";
import { SearchIcon, StarIcon } from "./Icons";

type Filter = "all" | "favorites" | Mood;

interface Props {
  stations: Station[];
  currentId: string | null;
  playing: boolean;
  favorites: string[];
  onSelect: (s: Station) => void;
  onToggleFavorite: (id: string) => void;
}

export function StationList({ stations, currentId, playing, favorites, onSelect, onToggleFavorite }: Props) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stations.filter((s) => {
      if (filter === "favorites" && !favorites.includes(s.id)) return false;
      if (filter !== "all" && filter !== "favorites" && !s.moods.includes(filter)) return false;
      if (!q) return true;
      return [s.name, s.network, s.tagline, ...s.moods].some((x) => x.toLowerCase().includes(q));
    });
  }, [stations, query, filter, favorites]);

  const filters: Filter[] = ["all", "favorites", ...MOODS];

  return (
    <aside className="sidebar glass">
      <label className="search">
        <SearchIcon width={16} height={16} />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("search")} spellCheck={false} />
      </label>
      <div className="filters" role="tablist">
        {filters.map((f) => (
          <button
            key={f}
            role="tab"
            aria-selected={filter === f}
            className={`filter ${filter === f ? "is-active" : ""}`}
            onClick={() => setFilter(f)}
          >
            {f === "all" ? t("all") : f === "favorites" ? t("favorites") : t(moodKey(f))}
          </button>
        ))}
      </div>
      <ul className="stations">
        {visible.map((s) => {
          const isCurrent = s.id === currentId;
          const fav = favorites.includes(s.id);
          return (
            <li key={s.id}>
              <div
                role="button"
                tabIndex={0}
                className={`station ${isCurrent ? "is-current" : ""}`}
                style={{ "--c1": s.colors[0], "--c2": s.colors[1] } as React.CSSProperties}
                onClick={() => onSelect(s)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") onSelect(s);
                }}
              >
                <StationArt station={s} size="sm" />
                <div className="station-text">
                  <div className="station-name">
                    {s.name}
                    {isCurrent && playing && <span className="eq" aria-hidden><i /><i /><i /></span>}
                  </div>
                  <div className="station-meta">
                    <span className="station-network">{s.network}</span>
                    <span className="dot">·</span>
                    <span className="station-tagline" dir="auto">{s.tagline}</span>
                  </div>
                </div>
                <button
                  className={`star ${fav ? "is-on" : ""}`}
                  aria-label={fav ? t("unfavorite") : t("favorite")}
                  title={fav ? t("unfavorite") : t("favorite")}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite(s.id);
                  }}
                >
                  <StarIcon filled={fav} width={16} height={16} />
                </button>
              </div>
            </li>
          );
        })}
        {visible.length === 0 && <li className="empty">{t("noResults")}</li>}
      </ul>
    </aside>
  );
}
