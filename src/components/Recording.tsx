import { useEffect, useState } from "react";
import { useI18n } from "../i18n";
import { cn } from "../cn";
import { iconButton } from "./Controls";
import { CloseIcon, FolderIcon, RecordIcon, StopIcon } from "./Icons";
import { clock, fileName, reveal, type RecordInfo, type Recording } from "../recorder";

/** Coral is the recording colour; as text on paper it uses coral-deep. */
const coralText = "text-[#B04028] dark:text-[#E2664C]";

/** Seconds since a recording started, ticking once a second. */
function useElapsed(started: number) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return (now - started) / 1000;
}

/** The record button in the player's action row. */
export function RecordButton({ recording, onToggle }: { recording: boolean; onToggle: () => void }) {
  const { t } = useI18n();
  const label = recording ? t("stopRecording") : t("record");
  return (
    <button
      className={cn(iconButton, recording && cn(coralText, "hover:text-[#B04028] dark:hover:text-[#E2664C]"))}
      onClick={onToggle}
      aria-pressed={recording}
      aria-label={label}
      title={label}
    >
      {recording ? <StopIcon width={16} height={16} /> : <RecordIcon />}
    </button>
  );
}

/** "● Recording · Station 1:23 ■" in the top bar, whatever is playing now. */
export function RecordingPill({ rec, onStop }: { rec: Recording; onStop: () => void }) {
  const { t, num } = useI18n();
  const elapsed = useElapsed(rec.started);
  return (
    <div
      className="me-1 flex h-8 items-center gap-2 rounded-full border border-[#E2664C]/30 bg-[#E2664C]/10 ps-3 pe-1 text-xs"
      role="status"
      aria-live="off"
    >
      <span className="size-2 shrink-0 rounded-full bg-[#E2664C] motion-safe:animate-pulse" aria-hidden />
      <span className={cn("font-medium whitespace-nowrap", coralText)}>{t("recording")}</span>
      <span className="max-w-40 truncate text-stone-600 dark:text-stone-300" dir="auto">
        {rec.station}
      </span>
      <span className="text-stone-600 tabular-nums dark:text-stone-300" dir="ltr">
        {num(clock(elapsed))}
      </span>
      <button
        className={cn("inline-flex size-6 items-center justify-center rounded-full hover:bg-[#E2664C]/15 focus-visible:outline-2 focus-visible:outline-accent", coralText)}
        onClick={onStop}
        aria-label={t("stopRecording")}
        title={t("stopRecording")}
      >
        <StopIcon width={12} height={12} />
      </button>
    </div>
  );
}

const size = (bytes: number) => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.max(0.1, bytes / 1e6).toFixed(1)} MB`);

/** "Recording saved" with the file and a button to show it; closes by itself. */
export function SavedNotice({ info, onClose }: { info: RecordInfo; onClose: () => void }) {
  const { t, num } = useI18n();
  useEffect(() => {
    const id = window.setTimeout(onClose, 12_000);
    return () => window.clearTimeout(id);
  }, [info, onClose]);
  return (
    <div
      role="status"
      className="fixed bottom-6 left-1/2 z-50 flex w-[min(30rem,calc(100vw-2rem))] -translate-x-1/2 items-center gap-3 rounded-2xl border border-stone-900/10 bg-white/80 p-3 ps-4 shadow-lg backdrop-blur-xl motion-safe:animate-[onboard-in_300ms_ease-out] dark:border-white/10 dark:bg-stone-900/80"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#4F8A5B]/15 text-[#4F8A5B]">
        <RecordIcon width={16} height={16} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-stone-900 dark:text-white">{t("recordingSaved")}</p>
        <p className="truncate text-xs text-stone-500 dark:text-stone-400" dir="auto" title={info.path}>
          {fileName(info.path)}
        </p>
        <p className="text-xs text-stone-500 tabular-nums dark:text-stone-400">
          <span dir="ltr">{num(clock(info.seconds))} · {num(size(info.bytes))}</span>
        </p>
      </div>
      <button
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-stone-900/5 px-3 text-xs font-medium text-stone-800 hover:bg-stone-900/10 focus-visible:outline-2 focus-visible:outline-accent dark:bg-white/10 dark:text-stone-100 dark:hover:bg-white/15"
        onClick={() => void reveal(info.path)}
      >
        <FolderIcon width={14} height={14} />
        {t("showInFolder")}
      </button>
      <button className={cn(iconButton, "size-8")} onClick={onClose} aria-label={t("close")}>
        <CloseIcon width={14} height={14} />
      </button>
    </div>
  );
}
