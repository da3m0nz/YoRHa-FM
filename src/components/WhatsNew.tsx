import type { ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { useI18n, type TKey } from "../i18n";
import { openExternal } from "../platform";
import { buttonPrimary, dialogBackdrop } from "./AddStationDialog";
import { AmbientIcon, GridIcon, HeadphonesIcon, SpotifyIcon, StarIcon, TimerIcon, TvIcon, WavesIcon, RecordIcon, DownloadIcon, PulseIcon, SparklesIcon, RadioactiveIcon, PlanetIcon, WindowIcon, ViolinIcon, GamepadIcon } from "./Icons";

/** The headline features of each version, shown once after updating to it. */
const NEWS: Record<string, { icon: ReactNode; title: TKey; body: TKey }[]> = {
  "1.9": [
    { icon: <SparklesIcon width={22} height={22} />, title: "new19_themes", body: "new19_themesBody" },
    { icon: <PulseIcon width={22} height={22} />, title: "new19_fast", body: "new19_fastBody" },
    { icon: <RadioactiveIcon width={22} height={22} />, title: "new19_fallout", body: "new19_falloutBody" },
    { icon: <ViolinIcon width={22} height={22} />, title: "new19_classical", body: "new19_classicalBody" },
    { icon: <GamepadIcon width={22} height={22} />, title: "new19_scenes", body: "new19_scenesBody" },
  ],
  "1.7": [
    { icon: <SparklesIcon width={22} height={22} />, title: "new17_moods", body: "new17_moodsBody" },
    { icon: <RadioactiveIcon width={22} height={22} />, title: "new17_fallout", body: "new17_falloutBody" },
    { icon: <PlanetIcon width={22} height={22} />, title: "new17_interstellar", body: "new17_interstellarBody" },
    { icon: <WindowIcon width={22} height={22} />, title: "new17_scenes", body: "new17_scenesBody" },
  ],
  "1.6": [
    { icon: <RecordIcon width={22} height={22} />, title: "new16_record", body: "new16_recordBody" },
    { icon: <DownloadIcon width={22} height={22} />, title: "new16_download", body: "new16_downloadBody" },
    { icon: <PulseIcon width={22} height={22} />, title: "new16_fast", body: "new16_fastBody" },
    { icon: <SparklesIcon width={22} height={22} />, title: "new16_icon", body: "new16_iconBody" },
  ],
  "1.5": [
    { icon: <TvIcon width={22} height={22} />, title: "new15_tv", body: "new15_tvBody" },
    { icon: <HeadphonesIcon width={22} height={22} />, title: "new15_podcasts", body: "new15_podcastsBody" },
    { icon: <GridIcon width={22} height={22} />, title: "new15_browse", body: "new15_browseBody" },
    { icon: <SpotifyIcon width={22} height={22} />, title: "new15_spotify", body: "new15_spotifyBody" },
  ],
  "1.4": [
    { icon: <TvIcon width={22} height={22} />, title: "new14_tv", body: "new14_tvBody" },
    { icon: <AmbientIcon width={22} height={22} />, title: "new14_theater", body: "new14_theaterBody" },
    { icon: <HeadphonesIcon width={22} height={22} />, title: "new14_podcasts", body: "new14_podcastsBody" },
    { icon: <WavesIcon width={22} height={22} />, title: "new14_sound", body: "new14_soundBody" },
    { icon: <TimerIcon width={22} height={22} />, title: "new14_alarm", body: "new14_alarmBody" },
    { icon: <StarIcon width={22} height={22} />, title: "new14_forYou", body: "new14_forYouBody" },
  ],
};

/** "1.4.2" → "1.4": fixes don't bring a new What's New. */
export const releaseLine = (v: string) => v.split(".").slice(0, 2).join(".");
export const hasNews = (v: string) => !!NEWS[releaseLine(v)];

/**
 * What's New: after an update, the version's new features, once (Apple style:
 * an icon, a title and a line each, and one button).
 */
export function WhatsNew({ open, version, onClose }: { open: boolean; version: string; onClose: () => void }) {
  const { t, num } = useI18n();
  const items = NEWS[releaseLine(version)] ?? [];
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className={dialogBackdrop} />
        <Dialog.Popup className="glass-thin fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-3rem)] w-[34rem] max-w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-3xl text-ink shadow-2xl transition-[scale,opacity] duration-200 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
          <div className="overflow-y-auto px-9 pt-9 pb-4">
            <div className="flex flex-col items-center text-center">
              <img src={import.meta.env.BASE_URL + "icon.svg"} alt="" className="size-16 drop-shadow-lg" draggable={false} />
              <Dialog.Title className="mt-4 font-display text-3xl font-medium text-balance">{t("whatsNewTitle")}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-stone-600 tabular-nums dark:text-stone-400">
                {t("whatsNewVersion").replace("{v}", num(version))}
              </Dialog.Description>
            </div>
            <ul className="mt-7 flex flex-col gap-5">
              {items.map((it) => (
                <li key={it.title} className="flex items-start gap-4">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">{it.icon}</span>
                  <span className="flex flex-col gap-0.5">
                    <span className="text-[15px] font-semibold">{t(it.title)}</span>
                    <span className="text-sm text-pretty text-stone-600 dark:text-stone-400">{t(it.body)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <footer className="flex items-center justify-between gap-3 border-t border-stone-900/10 px-9 py-5 dark:border-white/10">
            <button
              className="text-sm text-accent underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-accent"
              onClick={() => openExternal(`https://github.com/da3m0nz/YoRHa-FM/releases/tag/v${version}`)}
            >
              {t("whatsNewAll")}
            </button>
            <button className={buttonPrimary + " min-w-28"} onClick={onClose} autoFocus>
              {t("continue")}
            </button>
          </footer>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
