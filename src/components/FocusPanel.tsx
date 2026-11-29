import { useRef, type ReactNode } from "react";
import { Popover } from "@base-ui/react/popover";
import { Slider } from "@base-ui/react/slider";
import { Ltr } from "./Ltr";
import { Switch } from "@base-ui/react/switch";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { Toggle } from "@base-ui/react/toggle";
import { Collapsible } from "@base-ui/react/collapsible";
import { AMBIENT_IDS, type AmbientId } from "../ambient";
import { fmtClock, type BreakAction, type usePomodoro } from "../usePomodoro";
import { parseDigits, useI18n, type TKey } from "../i18n";
import { cn } from "../cn";
import { buttonPrimary } from "./AddStationDialog";
import { iconButton } from "./Controls";
import { CoffeeIcon, FlameIcon, KeyboardIcon, NoiseIcon, RainIcon, ResetIcon, SkipIcon, TimerIcon, WavesIcon } from "./Icons";

type Pomodoro = ReturnType<typeof usePomodoro>;

const AMBIENT_ICONS: Record<AmbientId, ReactNode> = {
  rain: <RainIcon />,
  waves: <WavesIcon />,
  fire: <FlameIcon />,
  keyboard: <KeyboardIcon />,
  cafe: <CoffeeIcon />,
  brown: <NoiseIcon />,
};

interface Props {
  pomodoro: Pomodoro;
  ambient: Record<AmbientId, number>;
  onAmbient: (id: AmbientId, level: number) => void;
}

function Ring({ progress, children }: { progress: number; children: ReactNode }) {
  const r = 54;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-36">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="5" className="stroke-stone-900/10 dark:stroke-white/10" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          strokeWidth="5"
          strokeLinecap="round"
          className="stroke-accent transition-[stroke-dashoffset] duration-300 ease-out"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - progress)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

function NumberSetting({ label, value, min, max, unit, onChange }: { label: string; value: number; min: number; max: number; unit: string; onChange: (v: number) => void }) {
  const { num } = useI18n();
  const commit = (raw: string) => {
    const v = Math.round(Number(parseDigits(raw)));
    if (Number.isFinite(v) && raw.trim() !== "") onChange(Math.min(max, Math.max(min, v)));
  };
  return (
    <label className="flex items-center justify-between gap-3 text-sm">
      <span className="text-stone-700 dark:text-stone-300">{label}</span>
      <span className="flex items-center gap-1.5">
        <input
          type="text"
          inputMode="numeric"
          key={value}
          defaultValue={num(value)}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit((e.target as HTMLInputElement).value);
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              onChange(Math.min(max, Math.max(min, value + (e.key === "ArrowUp" ? 1 : -1))));
            }
          }}
          className="h-8 w-16 rounded-lg bg-white/70 px-2 text-center text-sm tabular-nums shadow-inner shadow-stone-900/5 outline-none focus:outline-2 focus:outline-accent dark:bg-white/10"
        />
        <span className="w-14 text-xs text-stone-500 dark:text-stone-400">{unit}</span>
      </span>
    </label>
  );
}

/** Just the icon while idle; the countdown appears next to it while the timer runs. */
export function FocusTrigger({ pomodoro, anchor }: { pomodoro: Pomodoro; anchor?: React.Ref<HTMLSpanElement> }) {
  const { t, num } = useI18n();
  const running = pomodoro.started;
  return (
    <span className="flex items-center gap-1.5 text-sm tabular-nums" dir="ltr">
      <span ref={anchor} className="inline-flex">
        {running && pomodoro.phase !== "focus" ? <CoffeeIcon width={18} height={18} aria-hidden /> : <TimerIcon width={18} height={18} aria-hidden />}
      </span>
      <span className="sr-only">{t(`phase_${pomodoro.phase}` as TKey)}</span>
      {running && num(fmtClock(pomodoro.left))}
    </span>
  );
}

export function FocusPanel({ pomodoro: p, ambient, onAmbient }: Props) {
  const { t, num } = useI18n();
  const progress = 1 - p.left / p.total;

  const sec = (k: TKey) => <h3 className="text-xs font-semibold text-stone-500 dark:text-stone-400">{t(k)}</h3>;

  // The panel hangs from the icon, so it stays put when the countdown appears or goes.
  const anchor = useRef<HTMLSpanElement>(null);
  return (
    <Popover.Root>
      <Popover.Trigger
        className={cn(iconButton, p.started && "w-auto px-2.5 text-stone-800 dark:text-stone-100")}
        aria-label={t("focusTimer")}
        title={t("focusTimer")}
      >
        <FocusTrigger pomodoro={p} anchor={anchor} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={14} align="center" collisionPadding={12} className="z-40" anchor={anchor}>
          <Popover.Popup className="glass-thin max-h-[calc(100dvh-5rem)] w-[22rem] origin-(--transform-origin) overflow-y-auto rounded-2xl p-5 text-ink outline-none transition-[scale,opacity] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <Popover.Title className="font-display text-2xl font-medium">{t("focus")}</Popover.Title>

            <div className="mt-3 flex flex-col items-center gap-3">
              <Ring progress={p.started ? progress : 0}>
                <span className="inline-block w-[5ch] text-center text-4xl font-semibold tabular-nums" dir="ltr">
                  {num(fmtClock(p.left))}
                </span>
                <span className="text-xs text-stone-500 dark:text-stone-400">{t(`phase_${p.phase}` as TKey)}</span>
              </Ring>
              <div className="flex items-center gap-1.5" aria-label={`${t("sessionOf")} ${num(p.completed + (p.phase === "focus" ? 1 : 0))}/${num(p.settings.longEvery)}`}>
                {Array.from({ length: p.settings.longEvery }, (_, i) => (
                  <span key={i} className={cn("size-1.5 rounded-full", i < p.completed ? "bg-accent" : "bg-stone-900/15 dark:bg-white/20")} />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button className={iconButton} onClick={p.reset} aria-label={t("reset")} title={t("reset")}>
                  <ResetIcon />
                </button>
                <button className={cn(buttonPrimary, "w-28")} onClick={p.running ? p.pause : p.start}>
                  {p.running ? t("pause") : p.started ? t("resume") : t("start")}
                </button>
                <button className={iconButton} onClick={p.skip} aria-label={t("skip")} title={t("skip")}>
                  <SkipIcon className="rtl:-scale-x-100" />
                </button>
              </div>
            </div>

            <Collapsible.Root className="mt-4">
              <Collapsible.Trigger className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-sm text-stone-600 hover:bg-stone-900/5 focus-visible:outline-2 focus-visible:outline-accent dark:text-stone-300 dark:hover:bg-white/10 [&[data-panel-open]>svg]:rotate-180">
                {t("timerSettings")}
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="transition-transform duration-150" aria-hidden>
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </Collapsible.Trigger>
              <Collapsible.Panel className="flex flex-col gap-2.5 px-2 pt-3">
                <NumberSetting label={t("focusLength")} value={p.settings.focus} min={1} max={120} unit={t("minutesShort")} onChange={(v) => p.updateSettings({ focus: v })} />
                <NumberSetting label={t("shortLength")} value={p.settings.short} min={1} max={60} unit={t("minutesShort")} onChange={(v) => p.updateSettings({ short: v })} />
                <NumberSetting label={t("longLength")} value={p.settings.long} min={1} max={90} unit={t("minutesShort")} onChange={(v) => p.updateSettings({ long: v })} />
                <NumberSetting label={t("longEvery")} value={p.settings.longEvery} min={2} max={8} unit={t("sessions")} onChange={(v) => p.updateSettings({ longEvery: v })} />
                <div className="flex flex-col gap-1.5 pt-1">
                  <span className="text-sm text-stone-700 dark:text-stone-300">{t("duringBreaks")}</span>
                  <ToggleGroup
                    value={[p.settings.breakAction]}
                    onValueChange={(v) => v[0] && p.updateSettings({ breakAction: v[0] as BreakAction })}
                    className="grid grid-cols-3 gap-1 rounded-lg bg-stone-900/5 p-1 dark:bg-white/10"
                  >
                    {(["lower", "pause", "none"] as const).map((a) => (
                      <Toggle
                        key={a}
                        value={a}
                        className="h-8 rounded-md text-xs text-stone-600 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-accent data-pressed:bg-white data-pressed:font-medium data-pressed:text-stone-900 data-pressed:shadow-sm dark:text-stone-300 dark:data-pressed:bg-white/15 dark:data-pressed:text-white"
                      >
                        {t(`break_${a}` as TKey)}
                      </Toggle>
                    ))}
                  </ToggleGroup>
                </div>
                <label className="flex items-center justify-between gap-3 pt-1 text-sm text-stone-700 dark:text-stone-300">
                  {t("autoStart")}
                  <Switch.Root
                    checked={p.settings.autoStart}
                    onCheckedChange={(v) => p.updateSettings({ autoStart: v })}
                    className="relative flex h-6 w-10 shrink-0 rounded-full bg-stone-900/20 p-0.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent data-checked:bg-accent dark:bg-white/20"
                  >
                    <Switch.Thumb className="size-5 rounded-full bg-white shadow-sm transition-transform duration-150 ease-out data-checked:translate-x-4 rtl:data-checked:-translate-x-4" />
                  </Switch.Root>
                </label>
              </Collapsible.Panel>
            </Collapsible.Root>

            <div className="my-4 h-px bg-stone-900/10 dark:bg-white/10" />

            {sec("ambient")}
            <ul className="mt-2 flex flex-col gap-1">
              {AMBIENT_IDS.map((id) => {
                const level = ambient[id] ?? 0;
                return (
                  <li key={id} className="flex items-center gap-3 rounded-lg px-1 py-0.5">
                    <span className={cn("shrink-0", level > 0 ? "text-accent" : "text-stone-500 dark:text-stone-400")}>{AMBIENT_ICONS[id]}</span>
                    <span className="w-24 shrink-0 text-sm">{t(`ambient_${id}` as TKey)}</span>
                    <Ltr>
                      <Slider.Root value={Math.round(level * 100)} onValueChange={(v) => onAmbient(id, (v as number) / 100)} className="flex-1" dir="ltr">
                        <Slider.Control className="flex w-full touch-none items-center py-2.5 select-none">
                          <Slider.Track className="h-1 w-full rounded-full bg-stone-900/15 select-none dark:bg-white/20">
                            <Slider.Indicator className="rounded-full bg-accent select-none" />
                            <Slider.Thumb
                              aria-label={t(`ambient_${id}` as TKey)}
                              className="size-3.5 rounded-full bg-white shadow-md ring-1 ring-black/10 transition-transform duration-150 ease-out select-none hover:scale-125 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
                            />
                          </Slider.Track>
                        </Slider.Control>
                      </Slider.Root>
                    </Ltr>
                  </li>
                );
              })}
            </ul>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
