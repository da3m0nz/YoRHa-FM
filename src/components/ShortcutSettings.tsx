import { useEffect, useState } from "react";
import { useI18n } from "../i18n";
import { cn } from "../cn";
import { isTauri } from "../platform";
import { SHORTCUTS, comboFromEvent, defaultShortcuts, formatCombo, normalize, validGlobal, type ShortcutAction, type ShortcutMap, type ShortcutScope } from "../shortcuts";
import { buttonSecondary } from "./AddStationDialog";

interface Props {
  map: ShortcutMap;
  onChange: (m: Partial<ShortcutMap>) => void;
}

/** Every shortcut with what it does; click one, press the new keys. */
export function ShortcutSettings({ map, onChange }: Props) {
  const { t } = useI18n();
  const [recording, setRecording] = useState<ShortcutAction | null>(null);
  const [note, setNote] = useState<{ id: ShortcutAction; text: string; error?: boolean } | null>(null);

  useEffect(() => {
    if (!recording) return;
    const def = SHORTCUTS.find((s) => s.id === recording)!;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") return setRecording(null);
      if (e.key === "Backspace" || e.key === "Delete") {
        onChange({ ...map, [recording]: "" });
        setNote(null);
        return setRecording(null);
      }
      const combo = comboFromEvent(e);
      if (!combo) return; // a modifier on its own: keep listening
      if (def.scope === "global" && !validGlobal(combo)) {
        setNote({ id: recording, text: t("globalNeedsModifier"), error: true });
        return;
      }
      // One combo, one action: take it away from whatever had it.
      const next: ShortcutMap = { ...map, [recording]: combo };
      const clash = SHORTCUTS.find((s) => s.id !== recording && map[s.id] && normalize(map[s.id]) === normalize(combo));
      if (clash) next[clash.id] = "";
      onChange(next);
      setNote(clash ? { id: recording, text: t("shortcutMoved").replace("{a}", t(clash.label)) } : null);
      setRecording(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [recording, map, onChange, t]);

  const group = (scope: ShortcutScope, title: string) => (
    <>
      <h2 className="pt-2 text-xs font-semibold text-stone-500 dark:text-stone-400">{title}</h2>
      <ul className="flex flex-col rounded-xl bg-white/50 px-4 py-1 dark:bg-white/5">
        {SHORTCUTS.filter((s) => s.scope === scope).map((s) => {
          const rec = recording === s.id;
          return (
            <li key={s.id} className="flex items-center justify-between gap-4 border-b border-stone-900/5 py-2.5 last:border-0 dark:border-white/5">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm">{t(s.label)}</span>
                <span className="text-xs text-pretty text-stone-500 dark:text-stone-400">{t(s.desc)}</span>
                {note?.id === s.id && <span className={cn("text-xs", note.error ? "text-red-600 dark:text-red-400" : "text-accent")}>{note.text}</span>}
              </div>
              <button
                data-recording={rec || undefined}
                disabled={scope === "global" && !isTauri}
                onClick={() => {
                  setNote(null);
                  setRecording(rec ? null : s.id);
                }}
                className={cn(
                  "h-8 min-w-24 shrink-0 rounded-md px-2.5 font-sans text-xs tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-accent",
                  rec ? "bg-accent text-on-accent ring-4 ring-accent/20" : "bg-stone-900/5 hover:bg-stone-900/10 dark:bg-white/10 dark:hover:bg-white/15",
                  !map[s.id] && !rec && "text-stone-500 dark:text-stone-400",
                )}
                dir="ltr"
                aria-label={`${t(s.label)}: ${map[s.id] ? formatCombo(map[s.id]) : t("shortcutNone")}`}
              >
                {rec ? t("pressKeys") : map[s.id] ? formatCombo(map[s.id]) : t("shortcutNone")}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );

  return (
    <>
      {group("global", t("shortcutsTitle"))}
      {group("app", t("appShortcutsTitle"))}
      <div className="flex items-center justify-between gap-4">
        <p className="text-xs text-stone-500 dark:text-stone-400">{t("shortcutsHint")}</p>
        <button
          className={buttonSecondary + " shrink-0"}
          onClick={() => {
            onChange(defaultShortcuts());
            setNote(null);
            setRecording(null);
          }}
        >
          {t("resetShortcuts")}
        </button>
      </div>
    </>
  );
}
