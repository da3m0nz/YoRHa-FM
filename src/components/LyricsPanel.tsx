import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "../i18n";
import type { Lyrics } from "../useLyrics";
import { cn } from "../cn";
import { CheckIcon, CopyIcon, ShareIcon } from "./Icons";

interface Props {
  status: "idle" | "loading" | "ready" | "error";
  lyrics: Lyrics | null;
  /** Seconds into the track, when the station reports it: highlights the current line. */
  elapsed?: number;
  /** Share the selected lines, or the whole track when called with none. */
  onShare: (lines: string[]) => void;
}

/** Lyrics are mostly English: the body font, left-aligned, in either interface language. */
const LYRICS_FONT = { fontFamily: '"Inter Variable", "Vazirmatn Variable", sans-serif' };

/**
 * Lyrics for the playing track; time-coded lines follow the music when the
 * position is known. Select any part to copy it or make a share card.
 */
export function LyricsPanel({ status, lyrics, elapsed, onShare }: Props) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const [pick, setPick] = useState<{ text: string; x: number; y: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const lines = lyrics?.synced;
  const follow = !!lines && elapsed !== undefined;
  let current = -1;
  if (follow) for (let i = 0; i < lines!.length; i++) if (lines![i].t <= elapsed! + 0.3) current = i;

  useEffect(() => {
    // Don't scroll away from a selection the user is working with.
    if (current < 0 || pick) return;
    box.current?.querySelector<HTMLElement>(`[data-line="${current}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [current, pick]);

  // Selecting text shows a small Copy / Share bar above it.
  useEffect(() => {
    const onUp = () =>
      window.setTimeout(() => {
        const sel = window.getSelection();
        const text = sel?.toString().trim() ?? "";
        if (!sel || !text || !box.current?.contains(sel.anchorNode)) return setPick(null);
        const r = sel.getRangeAt(0).getBoundingClientRect();
        setCopied(false);
        setPick({ text, x: r.left + r.width / 2, y: r.top });
      }, 0);
    const onDown = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest("[data-lyrics-pick]")) setPick(null);
    };
    document.addEventListener("mouseup", onUp);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("mouseup", onUp);
      document.removeEventListener("mousedown", onDown);
    };
  }, []);

  const note = (text: string) => <p className="px-2 py-12 text-center text-sm text-stone-500 dark:text-stone-400">{text}</p>;
  if (status === "idle") return note(t("lyricsNoTrack"));
  if (status === "loading")
    return (
      // Skeleton in the shape of lyric lines (motion-safe pulse).
      <div className="flex max-w-2xl flex-col gap-4 px-1 py-6 motion-safe:animate-pulse" role="status" aria-label={t("lyricsLoading")}>
        {[78, 64, 86, 52, 70, 60, 82, 48].map((w, i) => (
          <span key={i} className="h-5 rounded-md bg-stone-900/8 dark:bg-white/10" style={{ width: `${w}%` }} />
        ))}
      </div>
    );
  if (!lyrics || status === "error") return note(t("lyricsNone"));
  if (lyrics.instrumental) return note(t("lyricsInstrumental"));

  const all = follow ? lines!.map((l) => l.text) : (lyrics.plain ?? lines?.map((l) => l.text).join("\n") ?? "").split("\n");
  const lineClass = "max-w-2xl text-left leading-snug [unicode-bidi:plaintext]";

  return (
    <>
      <div className="pointer-events-none sticky top-0 z-10 -mx-1 -mb-10 flex justify-end pt-2">
        <button
          onClick={() => onShare([])}
          className="pointer-events-auto inline-flex h-8 items-center gap-1.5 rounded-full bg-white/70 px-3 text-xs font-medium text-stone-700 shadow-sm backdrop-blur hover:bg-white dark:bg-white/10 dark:text-stone-200 dark:hover:bg-white/15"
        >
          <ShareIcon width={14} height={14} />
          {t("shareTrack")}
        </button>
      </div>
      <div ref={box} className="flex cursor-text flex-col items-start gap-1.5 pt-4 pb-6 text-left select-text" dir="ltr" style={LYRICS_FONT}>
        {all.map((text, i) => (
          <p
            key={i}
            data-line={i}
            className={cn(
              lineClass,
              follow ? "text-xl font-medium transition-colors duration-300" : "text-lg",
              follow && (i === current ? "text-ink" : "text-stone-500/70 dark:text-stone-400/60"),
              !text && "h-4",
            )}
          >
            {text}
          </p>
        ))}
        <p className="pt-6 text-xs text-stone-500 select-none dark:text-stone-400">{t("lyricsSource")}</p>
      </div>

      {pick &&
        createPortal(
        <div
          data-lyrics-pick
          className="glass-thin fixed z-50 flex -translate-x-1/2 -translate-y-full items-center gap-0.5 rounded-full p-1 text-ink shadow-xl"
          style={{ left: pick.x, top: pick.y - 10 }}
        >
          <button
            onClick={() => navigator.clipboard?.writeText(pick.text).then(() => setCopied(true))}
            className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm hover:bg-stone-900/5 dark:hover:bg-white/10"
          >
            {copied ? <CheckIcon width={14} height={14} /> : <CopyIcon width={14} height={14} />}
            {t("copy")}
          </button>
          <button
            onClick={() => {
              const chosen = pick.text.split("\n").map((l) => l.trim()).filter(Boolean);
              setPick(null);
              window.getSelection()?.removeAllRanges();
              onShare(chosen);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-accent px-3 text-sm font-medium text-on-accent hover:bg-accent/90"
          >
            <ShareIcon width={14} height={14} />
            {t("share")}
          </button>
        </div>,
          // Outside the glass panel: its backdrop filter would make "fixed" relative to the panel.
          document.body,
        )}
    </>
  );
}
