import type { Station } from "../stations";
import { useI18n } from "../i18n";
import { cn } from "../cn";
import { StationArt } from "./StationArt";
import { StarIcon } from "./Icons";

const MAX_FAVORITES = 3;

interface Props {
  favorites: Station[];
  currentId: string | null;
  onSelect: (s: Station) => void;
  onShowFavorites: () => void;
}

function Divider({ className }: { className?: string }) {
  return <span className={cn("h-6 w-px shrink-0 bg-stone-900/10 dark:bg-white/15", className)} aria-hidden />;
}

/**
 * Fills the space beside the controls with favourite stations for one-click
 * switching. The parent is a size container; it hides when space runs out.
 */
export function QuickStrip({ favorites, currentId, onSelect, onShowFavorites }: Props) {
  const { t } = useI18n();
  const shown = favorites.slice(0, MAX_FAVORITES);
  return (
    <div className="flex items-center gap-3">
      <Divider className="@max-[740px]:hidden" />

      <div className="flex items-center gap-1.5 @max-[740px]:hidden" role="group" aria-label={t("quickFavorites")}>
        {shown.length > 0 ? (
          shown.map((s) => {
            const current = s.id === currentId;
            return (
              <button
                key={s.id}
                onClick={() => onSelect(s)}
                title={s.name}
                aria-label={s.name}
                aria-current={current ? "true" : undefined}
                className="group rounded-lg transition-transform duration-150 ease-out hover:scale-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <StationArt
                  station={s}
                  src={s.youtube ? `https://i.ytimg.com/vi/${s.youtube}/default.jpg` : undefined}
                  size="sm"
                  className={cn(
                    "size-8 rounded-lg shadow-sm [&_span]:text-[10px]",
                    current && "outline-2 outline-offset-2 outline-accent",
                  )}
                />
              </button>
            );
          })
        ) : (
          <button
            onClick={onShowFavorites}
            title={t("pinFavoritesHint")}
            aria-label={t("pinFavoritesHint")}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-dashed border-stone-900/20 px-2.5 text-xs text-stone-500 transition-colors hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-accent dark:border-white/20 dark:text-stone-400"
          >
            <StarIcon width={13} height={13} />
            {t("favorites")}
          </button>
        )}
      </div>

    </div>
  );
}
