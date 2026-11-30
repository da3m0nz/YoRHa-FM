import { useEffect, useRef } from "react";
import { useI18n } from "../i18n";
import type { Lyrics } from "../useLyrics";
import { cn } from "../cn";

interface Props {
  status: "idle" | "loading" | "ready" | "error";
  lyrics: Lyrics | null;
  /** Seconds into the track, when the station reports it: highlights the current line. */
  elapsed?: number;
}

/** Lyrics for the playing track; time-coded lines follow the music when the position is known. */
export function LyricsPanel({ status, lyrics, elapsed }: Props) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const lines = lyrics?.synced;
  const follow = !!lines && elapsed !== undefined;
  let current = -1;
  if (follow) for (let i = 0; i < lines!.length; i++) if (lines![i].t <= elapsed! + 0.3) current = i;

  useEffect(() => {
    if (current < 0) return;
    box.current?.querySelector<HTMLElement>(`[data-line="${current}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [current]);

  const note = (text: string) => <p className="px-2 py-12 text-center text-sm text-stone-500 dark:text-stone-400">{text}</p>;
  if (status === "idle") return note(t("lyricsNoTrack"));
  if (status === "loading") return note(t("lyricsLoading"));
  if (!lyrics || status === "error") return note(t("lyricsNone"));
  if (lyrics.instrumental) return note(t("lyricsInstrumental"));

  return (
    // Always left-aligned (also in the Persian interface); each line keeps its own text direction.
    <div ref={box} className="flex flex-col items-start gap-1 py-6 text-left" dir="ltr">
      {follow
        ? lines!.map((l, i) => (
            <p
              key={i}
              data-line={i}
              className={cn(
                "max-w-2xl origin-left text-left font-display text-xl leading-snug [unicode-bidi:plaintext] transition-[color,opacity,transform] duration-300",
                i === current ? "scale-[1.03] text-ink" : "text-stone-500/70 dark:text-stone-400/60",
                !l.text && "h-4",
              )}
            >
              {l.text}
            </p>
          ))
        : (lyrics.plain ?? lines?.map((l) => l.text).join("\n") ?? "").split("\n").map((line, i) => (
            <p key={i} className={cn("max-w-2xl text-left font-display text-lg leading-relaxed [unicode-bidi:plaintext]", !line && "h-4")}>
              {line}
            </p>
          ))}
      <p className="pt-6 text-xs text-stone-500 dark:text-stone-400">{t("lyricsSource")}</p>
    </div>
  );
}
