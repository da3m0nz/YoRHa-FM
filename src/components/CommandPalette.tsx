import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { useI18n } from "../i18n";
import type { Station } from "../stations";
import { cn } from "../cn";
import { dialogBackdrop } from "./AddStationDialog";
import { SearchIcon } from "./Icons";
import { StationArt } from "./StationArt";

export interface PaletteItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  /** Extra words to match (network, tags, English names…). */
  keywords?: string;
  icon?: ReactNode;
  station?: Station;
  run: () => void;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  items: PaletteItem[];
}

const MAX = 40;

/** ⌘K / Ctrl+K: type to find a station, mood, country or action; Enter runs it. */
export function CommandPalette({ open, onOpenChange, items }: Props) {
  const { t } = useI18n();
  const [q, setQ] = useState("");
  const [index, setIndex] = useState(0);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (open) {
      setQ("");
      setIndex(0);
    }
  }, [open]);

  const results = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const match = (it: PaletteItem) => {
      const hay = `${it.label} ${it.hint ?? ""} ${it.keywords ?? ""}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    };
    const found = words.length ? items.filter(match) : items.filter((it) => it.group !== "station").concat(items.filter((it) => it.group === "station").slice(0, 8));
    // Labels that start with the query come first.
    if (words.length) found.sort((a, b) => Number(!a.label.toLowerCase().startsWith(words[0])) - Number(!b.label.toLowerCase().startsWith(words[0])));
    return found.slice(0, MAX);
  }, [items, q]);

  useEffect(() => setIndex(0), [q]);
  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-index="${index}"]`)?.scrollIntoView({ block: "nearest" });
  }, [index]);

  const run = (it: PaletteItem | undefined) => {
    if (!it) return;
    onOpenChange(false);
    // Let the dialog close first, so focus returns before the action runs.
    window.setTimeout(it.run, 0);
  };

  let lastGroup = "";
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className={dialogBackdrop} />
        <Dialog.Popup
          aria-label={t("scPalette")}
          className="glass-thin fixed top-[14vh] left-1/2 z-50 flex max-h-[min(30rem,72vh)] w-[36rem] max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-col overflow-hidden rounded-2xl text-ink shadow-2xl transition-[scale,opacity] duration-150 ease-out data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0"
        >
          <label className="flex h-14 shrink-0 items-center gap-3 border-b border-stone-900/10 px-5 dark:border-white/10">
            <SearchIcon width={18} height={18} className="text-stone-500" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setIndex((i) => Math.min(results.length - 1, i + 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setIndex((i) => Math.max(0, i - 1));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  run(results[index]);
                }
              }}
              placeholder={t("paletteHint")}
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-stone-500"
            />
          </label>
          <ul ref={list} role="listbox" className="min-h-0 flex-1 overflow-y-auto p-2">
            {results.length === 0 && <li className="px-3 py-8 text-center text-sm text-stone-500 dark:text-stone-400">{t("paletteNoMatch")}</li>}
            {results.map((it, i) => {
              const header = it.group !== lastGroup ? it.group : null;
              lastGroup = it.group;
              return (
                <li key={it.id} role="presentation">
                  {header && (
                    <div className="px-3 pt-2 pb-1 text-xs font-semibold text-stone-500 dark:text-stone-400">
                      {header === "station" ? t("paletteStations") : header === "action" ? t("paletteActions") : header === "mood" ? t("moods") : t("countries")}
                    </div>
                  )}
                  <button
                    role="option"
                    aria-selected={i === index}
                    data-index={i}
                    onMouseMove={() => setIndex(i)}
                    onClick={() => run(it)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-start text-sm outline-none",
                      i === index && "bg-accent text-on-accent",
                    )}
                  >
                    <span className={cn("flex size-7 shrink-0 items-center justify-center", i === index ? "text-white" : "text-stone-500 dark:text-stone-400")}>
                      {it.station ? <StationArt station={it.station} size="sm" className="size-7 rounded-md" /> : it.icon}
                    </span>
                    <span className="min-w-0 flex-1 truncate" dir="auto">
                      {it.label}
                    </span>
                    {it.hint && (
                      <span className={cn("shrink-0 truncate text-xs", i === index ? "text-white/80" : "text-stone-500 dark:text-stone-400")} dir="auto">
                        {it.hint}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
