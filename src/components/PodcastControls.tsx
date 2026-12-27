import { useEffect, useState } from "react";
import { Slider } from "@base-ui/react/slider";
import { Menu } from "@base-ui/react/menu";
import { useI18n } from "../i18n";
import { cn } from "../cn";
import { iconButton } from "./Controls";
import { CheckIcon, ForwardIcon, RewindIcon } from "./Icons";

export const SPEEDS = [0.8, 1, 1.25, 1.5, 1.75, 2];

const fmt = (s: number) => {
  if (!Number.isFinite(s) || s < 0) return "0:00";
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
};

/** Podcast episode controls: a seek bar with times, back 15 s, forward 30 s, and playback speed. */
export function PodcastControls({ media, speed, onSpeed }: { media: () => HTMLMediaElement | null; speed: number; onSpeed: (s: number) => void }) {
  const { t, num } = useI18n();
  const [pos, setPos] = useState(0);
  const [dur, setDur] = useState(0);
  const [dragging, setDragging] = useState<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      const el = media();
      if (!el) return;
      setPos(el.currentTime);
      setDur(Number.isFinite(el.duration) ? el.duration : 0);
    }, 500);
    return () => window.clearInterval(id);
  }, [media]);

  const seek = (to: number) => {
    const el = media();
    if (el && Number.isFinite(el.duration)) el.currentTime = Math.max(0, Math.min(el.duration - 1, to));
    setPos(to);
  };
  const shown = dragging ?? pos;

  return (
    <div className="flex w-full max-w-xl flex-col gap-1.5 pt-2">
      <Slider.Root
        value={shown}
        min={0}
        max={Math.max(1, dur)}
        step={1}
        disabled={!dur}
        onValueChange={(v) => setDragging(v as number)}
        onValueCommitted={(v) => {
          seek(v as number);
          setDragging(null);
        }}
      >
        <Slider.Control className="flex w-full touch-none items-center py-1.5 select-none" dir="ltr">
          <Slider.Track className="h-1 w-full rounded-full bg-stone-900/15 select-none dark:bg-white/20">
            <Slider.Indicator className="rounded-full bg-accent select-none" />
            <Slider.Thumb aria-label={t("podSeek")} className="size-3 rounded-full bg-white shadow-md ring-1 ring-black/10 select-none has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent" />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
      <div className="flex items-center gap-1 text-xs text-stone-500 tabular-nums dark:text-stone-400" dir="ltr">
        <span className="w-14">{num(fmt(shown))}</span>
        <span className="flex flex-1 items-center justify-center gap-1">
          <button className={cn(iconButton, "size-8")} onClick={() => seek(pos - 15)} aria-label={t("podBack15")} title={t("podBack15")}>
            <RewindIcon width={18} height={18} />
          </button>
          <button className={cn(iconButton, "size-8")} onClick={() => seek(pos + 30)} aria-label={t("podFwd30")} title={t("podFwd30")}>
            <ForwardIcon width={18} height={18} />
          </button>
          <Menu.Root>
            <Menu.Trigger className="h-7 min-w-11 rounded-full bg-stone-900/[0.06] px-2 text-xs font-semibold text-stone-600 tabular-nums transition-colors hover:bg-stone-900/10 focus-visible:outline-2 focus-visible:outline-accent dark:bg-white/[0.08] dark:text-stone-300 dark:hover:bg-white/[0.14]" aria-label={t("podSpeed")} title={t("podSpeed")}>
              {num(speed)}×
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner className="z-50 outline-none" sideOffset={6}>
                <Menu.Popup className="glass-thin min-w-28 origin-(--transform-origin) rounded-xl p-1 text-ink transition-[scale,opacity] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
                  <Menu.RadioGroup value={String(speed)} onValueChange={(v) => onSpeed(Number(v))}>
                    {SPEEDS.map((s) => (
                      <Menu.RadioItem key={s} value={String(s)} className="flex h-8 cursor-default items-center gap-2 rounded-lg px-2.5 text-sm tabular-nums outline-none select-none data-highlighted:bg-accent data-highlighted:text-on-accent">
                        <span className="flex w-4">
                          <Menu.RadioItemIndicator>
                            <CheckIcon width={14} height={14} />
                          </Menu.RadioItemIndicator>
                        </span>
                        {num(s)}×
                      </Menu.RadioItem>
                    ))}
                  </Menu.RadioGroup>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </span>
        <span className="w-14 text-end">−{num(fmt(Math.max(0, dur - shown)))}</span>
      </div>
    </div>
  );
}
