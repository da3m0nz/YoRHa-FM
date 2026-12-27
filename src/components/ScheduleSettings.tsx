import { Select } from "@base-ui/react/select";
import { Switch } from "@base-ui/react/switch";
import { useI18n } from "../i18n";
import { cn } from "../cn";
import { isTauri } from "../platform";
import type { Station } from "../stations";
import { newSchedule, type Schedule } from "../useSchedules";
import { buttonSecondary } from "./AddStationDialog";
import { CheckIcon, PlusIcon, SelectorIcon, TrashIcon } from "./Icons";

const DAY_LETTERS = { en: ["S", "M", "T", "W", "T", "F", "S"], fa: ["ی", "د", "س", "چ", "پ", "ج", "ش"] };
/** The week as people read it: Monday first in English, Saturday first in Persian. */
const DAY_ORDER = { en: [1, 2, 3, 4, 5, 6, 0], fa: [6, 0, 1, 2, 3, 4, 5] };

const switchRoot =
  "relative inline-flex h-6 w-10 shrink-0 cursor-default rounded-full bg-stone-900/15 p-0.5 transition-colors duration-150 data-checked:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent data-disabled:opacity-50 dark:bg-white/20";
const switchThumb = "size-5 rounded-full bg-white shadow-sm transition-transform duration-150 ease-out data-checked:translate-x-4 rtl:data-checked:-translate-x-4";
const itemClass = "flex h-8 cursor-default items-center gap-2.5 rounded-lg px-2.5 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-on-accent";

/** Settings → Alarm and schedules. */
export function ScheduleSettings({ value, onChange, stations }: { value: Schedule[]; onChange: (s: Schedule[]) => void; stations: Station[] }) {
  const { t, lang, num } = useI18n();
  const update = (id: string, patch: Partial<Schedule>) => onChange(value.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const letters = DAY_LETTERS[lang];
  return (
    <section className="flex flex-col gap-3 rounded-xl bg-white/50 p-4 dark:bg-white/5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-sm font-semibold">{t("schedules")}</span>
          <p className="text-sm text-pretty text-stone-600 dark:text-stone-400">{isTauri ? t("schedulesBody") : t("desktopOnly")}</p>
        </div>
        <button className={cn(buttonSecondary, "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap")} onClick={() => onChange([...value, newSchedule(stations[0] ?? null)])}>
          <PlusIcon width={15} height={15} />
          {t("addSchedule")}
        </button>
      </div>
      {value.map((s) => (
        <div key={s.id} className={cn("flex flex-col gap-3 rounded-lg bg-white/60 p-3 dark:bg-white/5", !s.on && "opacity-60")}>
          <div className="flex items-center gap-3">
            <Switch.Root checked={s.on} onCheckedChange={(on) => update(s.id, { on })} className={switchRoot} aria-label={t("schedules")}>
              <Switch.Thumb className={switchThumb} />
            </Switch.Root>
            <input
              type="time"
              value={s.time}
              onChange={(e) => e.target.value && update(s.id, { time: e.target.value })}
              aria-label={t("scheduleTime")}
              dir="ltr"
              className="h-9 rounded-lg bg-white/80 px-2 font-display text-2xl tabular-nums outline-none focus:outline-2 focus:outline-accent dark:bg-white/10 dark:[color-scheme:dark]"
            />
            <button
              onClick={() => onChange(value.filter((x) => x.id !== s.id))}
              style={{ marginInlineStart: "auto" }}
              aria-label={t("remove")}
              title={t("remove")}
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-stone-500 hover:bg-stone-900/5 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-accent dark:text-stone-400 dark:hover:bg-white/10 dark:hover:text-red-400"
            >
              <TrashIcon width={15} height={15} />
            </button>
          </div>
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label={t("scheduleDays")}>
              {DAY_ORDER[lang].map((d) => {
                const on = s.days.includes(d);
                return (
                  <button
                    key={d}
                    aria-pressed={on}
                    onClick={() => update(s.id, { days: on ? s.days.filter((x) => x !== d) : [...s.days, d].sort() })}
                    className={cn(
                      "inline-flex size-7 items-center justify-center rounded-full text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-accent",
                      on ? "bg-accent text-on-accent" : "bg-stone-900/5 text-stone-500 hover:bg-stone-900/10 dark:bg-white/10 dark:text-stone-400",
                    )}
                  >
                    {letters[d]}
                  </button>
                );
              })}
            </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select.Root value={s.action} onValueChange={(v) => update(s.id, { action: v as Schedule["action"] })}>
              <Select.Trigger className="inline-flex h-8 items-center gap-2 rounded-lg bg-white/80 px-2.5 text-sm focus-visible:outline-2 focus-visible:outline-accent dark:bg-white/10">
                <Select.Value>{s.action === "play" ? t("schedulePlay") : t("scheduleStop")}</Select.Value>
                <SelectorIcon width={14} height={14} className="opacity-60" />
              </Select.Trigger>
              <Select.Portal>
                <Select.Positioner className="z-[70] outline-none" sideOffset={6} alignItemWithTrigger={false}>
                  <Select.Popup className="glass-thin min-w-40 rounded-xl p-1 text-ink">
                    {(["play", "stop"] as const).map((a) => (
                      <Select.Item key={a} value={a} className={itemClass}>
                        <Select.ItemText className="flex-1">{a === "play" ? t("schedulePlay") : t("scheduleStop")}</Select.ItemText>
                        <Select.ItemIndicator>
                          <CheckIcon width={14} height={14} />
                        </Select.ItemIndicator>
                      </Select.Item>
                    ))}
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
            {s.action === "play" && (
              <Select.Root value={s.station?.id ?? ""} onValueChange={(id) => update(s.id, { station: stations.find((x) => x.id === id) ?? s.station })}>
                <Select.Trigger className="inline-flex h-8 max-w-60 min-w-0 items-center gap-2 rounded-lg bg-white/80 px-2.5 text-sm focus-visible:outline-2 focus-visible:outline-accent dark:bg-white/10">
                  <span className="truncate">{s.station?.name ?? t("pickStation")}</span>
                  <SelectorIcon width={14} height={14} className="shrink-0 opacity-60" />
                </Select.Trigger>
                <Select.Portal>
                  <Select.Positioner className="z-[70] outline-none" sideOffset={6} alignItemWithTrigger={false}>
                    <Select.Popup className="glass-thin max-h-(--available-height) min-w-56 overflow-y-auto rounded-xl p-1 text-ink">
                      {stations.map((st) => (
                        <Select.Item key={st.id} value={st.id} className={itemClass}>
                          <Select.ItemText className="flex-1 truncate">{st.name}</Select.ItemText>
                          <Select.ItemIndicator>
                            <CheckIcon width={14} height={14} />
                          </Select.ItemIndicator>
                        </Select.Item>
                      ))}
                    </Select.Popup>
                  </Select.Positioner>
                </Select.Portal>
              </Select.Root>
            )}
            {s.action === "play" && (
              <label className="ms-auto flex items-center gap-2 text-sm">
                <Switch.Root checked={s.gentle} onCheckedChange={(gentle) => update(s.id, { gentle })} className={switchRoot}>
                  <Switch.Thumb className={switchThumb} />
                </Switch.Root>
                {t("scheduleGentle")}
              </label>
            )}
          </div>
        </div>
      ))}
      {value.length > 0 && <p className="text-xs text-pretty text-stone-500 dark:text-stone-400">{t("schedulesNote").replace("{n}", num(3))}</p>}
    </section>
  );
}
