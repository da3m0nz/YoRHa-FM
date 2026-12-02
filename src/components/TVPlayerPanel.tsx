import type { ReactNode } from "react";
import type { Station } from "../stations";
import type { PlayerStatus } from "../usePlayer";
import type { Programme } from "../useEpg";
import { useI18n } from "../i18n";
import { cn } from "../cn";
import { countryDisplayName } from "../radioBrowser";
import { Transport, Volume, iconButton } from "./Controls";
import { EpgNow, clock } from "./NowPlaying";
import { Flag } from "./Flag";
import { CloseIcon, FullscreenIcon, StarIcon, TheaterIcon, TvIcon } from "./Icons";

interface Props {
  /** The TV channel that's on (or null: pick one from the list). */
  station: Station | null;
  showVideo: boolean;
  status: PlayerStatus;
  active: boolean;
  volume: number;
  muted: boolean;
  onToggle: () => void;
  onPrev: () => void;
  onNext: () => void;
  onVolume: (v: number) => void;
  onMute: () => void;
  onClose: () => void;
  onTheater: () => void;
  onFullscreen: () => void;
  favorite: boolean;
  onFavorite: () => void;
  epg?: { now: number; current: Programme | null; next: Programme | null; upcoming: Programme[] };
  /** Subtitles and cast buttons (they bring their own menus). */
  extras?: ReactNode;
  /** Something else is playing (radio or a podcast) while you browse TV. */
  elsewhere?: string;
}

/**
 * The Live TV player, beside the channel list: the picture large, the channel
 * and what's on, the controls, and the rest of today's guide.
 */
export function TVPlayerPanel(p: Props) {
  const { t, lang } = useI18n();
  const s = p.station?.tv ? p.station : null;

  if (!s?.tv)
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
        <span className="flex size-16 items-center justify-center rounded-2xl bg-stone-900/5 text-stone-500 dark:bg-white/10 dark:text-stone-400">
          <TvIcon width={30} height={30} />
        </span>
        <h2 className="font-display text-3xl font-medium text-balance">{t("tvPickTitle")}</h2>
        <p className="max-w-sm text-sm text-pretty text-stone-500 dark:text-stone-400">{t("tvPickBody")}</p>
        {p.elsewhere && <p className="text-xs text-stone-500 dark:text-stone-400">{t("tvStillPlaying").replace("{s}", p.elsewhere)}</p>}
      </div>
    );

  const playing = p.status === "playing";
  const where = [s.tv.groups?.join(" · "), s.tv.country ? countryDisplayName(s.tv.country, lang) : ""].filter(Boolean).join(" — ");
  const later = (p.epg?.upcoming ?? []).filter((pr) => pr !== p.epg?.current).slice(0, 8);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
      {/* The picture: as large as the panel allows, 16:9. */}
      <div className="relative w-full shrink-0">
        {p.showVideo ? (
          <div data-yt-slot className="aspect-video max-h-[62vh] w-full rounded-2xl bg-black shadow-2xl shadow-stone-900/25" />
        ) : (
          <div className="flex aspect-video max-h-[62vh] w-full items-center justify-center rounded-2xl bg-black/80 text-white/60">
            {p.status === "error" ? <span className="px-6 text-center text-sm">{t("tvError")}</span> : <TvIcon width={36} height={36} />}
          </div>
        )}
      </div>

      <div className="flex items-start gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-center gap-2 text-sm text-stone-600 dark:text-stone-400">
            <span className={cn("inline-flex h-5 items-center rounded px-1.5 text-xs font-semibold", playing ? "bg-red-600 text-white" : "bg-stone-900/10 dark:bg-white/15")}>{t("live")}</span>
            {s.tv.country && <Flag code={s.tv.country} className="w-[18px]" />}
            <span className="truncate" dir="auto">
              {where || s.network}
            </span>
            {s.tv.quality && <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-stone-900/10 dark:ring-white/15">{s.tv.quality}</span>}
          </div>
          <h1 className="truncate font-display text-3xl leading-tight font-medium" dir="auto" title={s.name}>
            {s.name}
          </h1>
          {p.epg?.current && <EpgNow epg={p.epg} />}
        </div>
        <button className={cn(iconButton, "size-8 shrink-0 text-stone-500 dark:text-stone-400")} onClick={p.onClose} aria-label={t("closeStation")} title={t("closeStation")}>
          <CloseIcon width={15} height={15} />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Transport status={p.status} active={p.active} onToggle={p.onToggle} onPrev={p.onPrev} onNext={p.onNext} />
        <Volume volume={p.volume} muted={p.muted} onVolume={p.onVolume} onMute={p.onMute} />
        <div className="ms-auto flex items-center gap-1">
          <button
            className={cn(iconButton, p.favorite && "text-amber-500 hover:text-amber-500 dark:text-amber-400")}
            onClick={p.onFavorite}
            aria-pressed={p.favorite}
            aria-label={p.favorite ? t("unfavorite") : t("favorite")}
            title={p.favorite ? t("unfavorite") : t("favorite")}
          >
            <StarIcon filled={p.favorite} />
          </button>
          {p.extras}
          <button className={iconButton} onClick={p.onTheater} aria-label={t("theaterMode")} title={t("theaterMode")} disabled={!p.showVideo}>
            <TheaterIcon />
          </button>
          <button className={iconButton} onClick={p.onFullscreen} aria-label={t("fullScreen")} title={t("fullScreen")} disabled={!p.showVideo}>
            <FullscreenIcon />
          </button>
        </div>
      </div>

      {/* Later today, from the guide. */}
      {later.length > 0 && (
        <section className="rounded-2xl bg-white/40 p-3 dark:bg-white/[0.04]">
          <h3 className="px-1.5 pb-2 text-xs font-semibold text-stone-500 dark:text-stone-400">{t("epgLater")}</h3>
          <ul className="flex flex-col">
            {later.map((pr) => (
              <li key={pr.start} className="flex gap-3 rounded-lg px-1.5 py-1.5">
                <span className="w-12 shrink-0 pt-0.5 text-xs text-stone-500 tabular-nums dark:text-stone-400" dir="ltr">
                  {clock(pr.start, lang)}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium" dir="auto">
                    {pr.title}
                  </span>
                  {pr.desc && (
                    <span className="truncate text-xs text-stone-500 dark:text-stone-400" dir="auto">
                      {pr.desc}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
