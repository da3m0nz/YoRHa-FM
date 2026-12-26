import { useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n";
import { cn } from "../cn";
import { tvEngine } from "../tv";
import { AmbientGlow } from "./AmbientGlow";
import { SubtitlesMenu, type SubtitleStyle } from "./Subtitles";
import { AmbientIcon, CloseIcon, FullscreenExitIcon, FullscreenIcon, PauseIcon, PlayIcon } from "./Icons";

interface Props {
  /** Station name and the video's title. */
  station: string;
  title?: string;
  /** The video's thumbnail: stands in for the ambient light when the frames can't be drawn (YouTube). */
  art?: string;
  /** Live TV (its frames feed the ambient light, and it can have subtitles). */
  tv: boolean;
  playing: boolean;
  onToggle: () => void;
  fullscreen: boolean;
  onFullscreen: (v: boolean) => void;
  ambient: boolean;
  onAmbient: (v: boolean) => void;
  subtitleStyle: SubtitleStyle;
  onSubtitleStyle: (s: SubtitleStyle) => void;
  onClose: () => void;
}

const IDLE_MS = 2500;

/**
 * Theater mode for live video and TV: the video large in the middle of the
 * window, with ambient light in its colors around it (like YouTube's ambient
 * mode). In full screen the picture fills the screen edge to edge and the
 * controls fade away until the mouse moves.
 * The player itself moves here by following this `data-yt-slot`.
 */
export function VideoStage(p: Props) {
  const { t } = useI18n();
  const [idle, setIdle] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const menuOpen = useRef(false);

  // Controls hide after a moment without the mouse (always in full screen, never while a menu is open).
  const wake = () => {
    setIdle(false);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => !menuOpen.current && setIdle(true), IDLE_MS);
  };
  useEffect(() => {
    wake();
    return () => window.clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.fullscreen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        // First leave full screen, then theater mode.
        if (p.fullscreen) p.onFullscreen(false);
        else p.onClose();
      } else if (k === "f" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        p.onFullscreen(!p.fullscreen);
      } else if (k === "a" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        p.onAmbient(!p.ambient);
      } else if (e.key === " ") {
        e.preventDefault();
        e.stopPropagation();
        p.onToggle();
      } else return;
      wake();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p]);

  const hidden = idle && p.fullscreen;
  const button =
    "inline-flex size-10 items-center justify-center rounded-full bg-black/45 text-white ring-1 ring-white/10 transition-[background-color,scale,color] duration-150 ease-out hover:bg-black/65 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
  const bars = cn("z-50 flex items-center gap-2 transition-opacity duration-300 ease-out", hidden && "pointer-events-none opacity-0");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("theaterMode")}
      className={cn("fixed inset-0 z-30 flex animate-[onboard-in_300ms_ease-out] flex-col overflow-hidden bg-[#0b0b09] text-white", hidden && "cursor-none")}
      onPointerMove={wake}
      onPointerDown={wake}
      data-tauri-drag-region={p.fullscreen ? undefined : true}
    >
      {/* Ambient light: the whole room, then a brighter halo right around the picture. */}
      {p.ambient && !p.fullscreen && (
        <>
          <AmbientGlow
            video={p.tv ? tvEngine.videoElement : null}
            art={p.art}
            className="inset-0 size-full scale-125 opacity-55 blur-[100px] saturate-150"
          />
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(0,0,0,0.6))]" aria-hidden />
        </>
      )}

      <header className={cn(bars, "relative justify-end p-4", p.fullscreen ? "absolute inset-x-0 top-0 bg-gradient-to-b from-black/60 to-transparent pb-10" : "pt-12")} data-tauri-drag-region>
        <button className={cn(button, p.ambient && "text-amber-200")} onClick={() => p.onAmbient(!p.ambient)} aria-pressed={p.ambient} aria-label={t("ambientMode")} title={`${t("ambientMode")} (A)`}>
          <AmbientIcon />
        </button>
        <button className={button} onClick={() => p.onFullscreen(!p.fullscreen)} aria-label={p.fullscreen ? t("exitFullScreen") : t("fullScreen")} title={`${p.fullscreen ? t("exitFullScreen") : t("fullScreen")} (F)`}>
          {p.fullscreen ? <FullscreenExitIcon /> : <FullscreenIcon />}
        </button>
        <button className={button} onClick={p.onClose} aria-label={t("exitTheater")} title={`${t("exitTheater")} (Esc)`}>
          <CloseIcon />
        </button>
      </header>

      <div className={cn("relative flex min-h-0 flex-1 items-center justify-center", !p.fullscreen && "px-6 sm:px-10")} onDoubleClick={() => p.onFullscreen(!p.fullscreen)}>
        {p.fullscreen ? (
          // Full screen: the picture edge to edge.
          <div data-yt-slot="stage" className="absolute inset-0 bg-black" />
        ) : (
          // 16:9, as large as the window allows, with a brighter halo right behind it.
          <div className="relative aspect-video max-h-full w-full max-w-[min(100%,calc((100dvh-11rem)*16/9))]">
            {p.ambient && (
              <AmbientGlow
                video={p.tv ? tvEngine.videoElement : null}
                art={p.art}
                className="inset-0 size-full scale-110 rounded-2xl opacity-90 blur-[60px] saturate-[1.8]"
              />
            )}
            <div data-yt-slot="stage" className="relative size-full rounded-2xl bg-black" />
          </div>
        )}
      </div>

      <footer className={cn(bars, "relative gap-4 px-6 py-5 sm:px-10", p.fullscreen && "absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent pt-12")}>
        <button className={cn(button, "size-12 bg-white text-stone-900 hover:bg-white/90")} onClick={p.onToggle} aria-label={p.playing ? t("pause") : t("play")}>
          {p.playing ? <PauseIcon width={20} height={20} /> : <PlayIcon width={20} height={20} />}
        </button>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[15px] font-semibold" dir="auto">
            {p.title || p.station}
          </span>
          {p.title && p.title !== p.station && (
            <span className="truncate text-sm text-white/65" dir="auto">
              {p.station}
            </span>
          )}
        </div>
        {p.tv && (
          <span
            onPointerDown={() => (menuOpen.current = true)}
            onBlur={() => {
              menuOpen.current = false;
              wake();
            }}
          >
            <SubtitlesMenu style={p.subtitleStyle} onStyle={p.onSubtitleStyle} className={button} />
          </span>
        )}
      </footer>
    </div>
  );
}
