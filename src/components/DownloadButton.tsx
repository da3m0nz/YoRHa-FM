import { Menu } from "@base-ui/react/menu";
import { useI18n } from "../i18n";
import { cn } from "../cn";
import { useEffect } from "react";
import { cancelDownload, download, downloadState, rememberEpisode, removeDownload, useDownloads } from "../downloads";
import { reveal } from "../recorder";
import type { Episode, Podcast } from "../podcasts";
import { DownloadIcon, FolderIcon, TrashIcon } from "./Icons";

const button =
  "mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full text-stone-500 transition-colors hover:bg-stone-900/5 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-accent dark:text-stone-400 dark:hover:bg-white/10 dark:hover:text-white";
const itemClass =
  "flex w-full cursor-default items-center gap-2.5 rounded-lg px-3 py-2 text-sm outline-none select-none data-highlighted:bg-stone-900/5 dark:data-highlighted:bg-white/10";

/** A ring that fills as the download goes (spins while the size is unknown). */
function Ring({ pct }: { pct: number | null }) {
  const r = 9;
  const c = 2 * Math.PI * r;
  return (
    <svg width={22} height={22} viewBox="0 0 22 22" className={cn("-rotate-90", pct === null && "motion-safe:animate-spin")} aria-hidden>
      <circle cx={11} cy={11} r={r} fill="none" stroke="currentColor" strokeOpacity={0.2} strokeWidth={2} />
      <circle cx={11} cy={11} r={r} fill="none" stroke="var(--color-accent)" strokeWidth={2} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - (pct ?? 0.25))} className="transition-[stroke-dashoffset] duration-200" />
      <rect x={8} y={8} width={6} height={6} rx={1} fill="currentColor" />
    </svg>
  );
}

/** Download an episode; while it downloads, cancel; once saved, show or remove it. */
export function DownloadButton({ pod, episode }: { pod: Podcast; episode: Episode }) {
  const { t, num } = useI18n();
  useDownloads();
  const state = downloadState(episode.guid);
  const done = state.kind === "done";
  useEffect(() => {
    if (done) rememberEpisode(pod, episode);
  }, [done, pod, episode]);

  if (state.kind === "active") {
    const { received, total } = state.progress;
    const pct = total ? Math.min(1, received / total) : null;
    const label = `${t("cancelDownload")}${pct !== null ? ` (${num(Math.round(pct * 100))}%)` : ""}`;
    return (
      <button className={button} onClick={() => void cancelDownload(episode.guid)} aria-label={label} title={label}>
        <Ring pct={pct} />
      </button>
    );
  }
  if (state.kind === "done") {
    return (
      <Menu.Root>
        <Menu.Trigger className={cn(button, "text-[#4F8A5B] hover:text-[#4F8A5B] dark:text-[#6FAF7C] dark:hover:text-[#6FAF7C]")} aria-label={t("downloaded")} title={t("downloaded")}>
          <svg width={18} height={18} viewBox="0 0 24 24" aria-hidden>
            <circle cx={12} cy={12} r={10} fill="currentColor" />
            <path d="M12 7v8m-3.5 -3.5l3.5 3.5l3.5 -3.5" fill="none" stroke="white" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner className="z-50 outline-none" sideOffset={6} align="end">
            <Menu.Popup className="glass-thin min-w-48 origin-(--transform-origin) rounded-xl p-1 text-ink transition-[scale,opacity] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
              <Menu.Item className={itemClass} onClick={() => void reveal(state.download.path)}>
                <FolderIcon width={15} height={15} className="opacity-60" />
                {t("showInFolder")}
              </Menu.Item>
              <Menu.Item className={cn(itemClass, "text-[#B04028] dark:text-[#E2664C]")} onClick={() => void removeDownload(episode.guid)}>
                <TrashIcon width={15} height={15} className="opacity-80" />
                {t("removeDownload")}
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    );
  }
  const label = state.kind === "failed" ? `${t("downloadFailed")} ${t("download")}` : t("download");
  return (
    <button
      className={cn(button, state.kind === "failed" && "text-[#B04028] dark:text-[#E2664C]")}
      onClick={() => void download(pod, episode)}
      aria-label={`${label}: ${episode.title}`}
      title={label}
    >
      <DownloadIcon width={17} height={17} />
    </button>
  );
}
