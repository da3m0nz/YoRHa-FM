import { useEffect } from "react";
import { useI18n } from "../i18n";
import { cn } from "../cn";
import { CloseIcon, FullscreenExitIcon, FullscreenIcon, PauseIcon, PlayIcon } from "./Icons";

interface Props {
  /** Station name and the video's title. */
  station: string;
  title?: string;
  /** The video's thumbnail: blurred behind the video for the ambient glow. */
  art?: string;
  playing: boolean;
  onToggle: () => void;
  fullscreen: boolean;
  onFullscreen: (v: boolean) => void;
  onClose: () => void;
}

/**
 * Theater mode for live video: the video large in the middle of the window,
 * with an ambient glow in its colors around it (like YouTube's ambient mode).
 * The YouTube player itself moves here by following this `data-yt-slot`.
 */
export function VideoStage(p: Props) {
  const { t } = useI18n();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        // First leave full screen, then theater mode.
        if (p.fullscreen) p.onFullscreen(false);
        else p.onClose();
      } else if (e.key.toLowerCase() === "f" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        p.onFullscreen(!p.fullscreen);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [p]);

  const button =
    "inline-flex size-10 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition-[background-color,scale] duration-150 ease-out hover:bg-white/20 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("theaterMode")}
      className="fixed inset-0 z-30 flex animate-[onboard-in_300ms_ease-out] flex-col overflow-hidden bg-[#0b0b09] text-white"
      data-tauri-drag-region
    >
      {/* Ambient glow: the thumbnail, blurred and soft, filling the room around the video. */}
      {p.art && (
        <img
          src={p.art}
          alt=""
          aria-hidden
          draggable={false}
          className="pointer-events-none absolute inset-0 size-full scale-125 object-cover opacity-70 blur-[100px] saturate-150 motion-safe:animate-[ambient-breathe_12s_ease-in-out_infinite]"
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(0,0,0,0.55))]" aria-hidden />

      <header className={cn("relative z-50 flex items-center justify-end gap-2 p-4", p.fullscreen ? "pt-4" : "pt-12")} data-tauri-drag-region>
        <button className={button} onClick={() => p.onFullscreen(!p.fullscreen)} aria-label={p.fullscreen ? t("exitFullScreen") : t("fullScreen")} title={p.fullscreen ? t("exitFullScreen") : t("fullScreen")}>
          {p.fullscreen ? <FullscreenExitIcon /> : <FullscreenIcon />}
        </button>
        <button className={button} onClick={p.onClose} aria-label={t("exitTheater")} title={t("exitTheater")}>
          <CloseIcon />
        </button>
      </header>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-6 sm:px-10">
        {/* 16:9, as large as the window allows, with its glow right behind it. */}
        <div className="relative aspect-video max-h-full w-full max-w-[min(100%,calc((100dvh-11rem)*16/9))]">
          {p.art && (
            <img
              src={p.art}
              alt=""
              aria-hidden
              draggable={false}
              className="pointer-events-none absolute inset-0 size-full scale-110 rounded-2xl object-cover opacity-90 blur-[60px] saturate-[1.8]"
            />
          )}
          <div data-yt-slot="stage" className="relative size-full rounded-2xl bg-black" />
        </div>
      </div>

      <footer className="relative z-50 flex items-center gap-4 px-6 py-5 sm:px-10">
        <button className={cn(button, "size-12 bg-white text-stone-900 hover:bg-white/90")} onClick={p.onToggle} aria-label={p.playing ? t("pause") : t("play")}>
          {p.playing ? <PauseIcon width={20} height={20} /> : <PlayIcon width={20} height={20} />}
        </button>
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-[15px] font-semibold" dir="auto">
            {p.title || p.station}
          </span>
          {p.title && (
            <span className="truncate text-sm text-white/65" dir="auto">
              {p.station}
            </span>
          )}
        </div>
      </footer>
    </div>
  );
}
