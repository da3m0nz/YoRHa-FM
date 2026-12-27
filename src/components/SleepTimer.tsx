import { useRef } from "react";
import { Menu } from "@base-ui/react/menu";
import { useI18n } from "../i18n";
import { fmtClock } from "../usePomodoro";
import { cn } from "../cn";
import { iconButton } from "./Controls";
import { CheckIcon, SleepIcon } from "./Icons";

export const SLEEP_MINUTES = [15, 30, 45, 60, 90, 120];

const itemClass =
  "flex h-8 cursor-default items-center justify-between gap-6 rounded-lg px-3 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-on-accent";

interface Props {
  left: number | null;
  onStart: (minutes: number) => void;
  onCancel: () => void;
}

export function SleepTimer({ left, onStart, onCancel }: Props) {
  const { t, num } = useI18n();
  const on = left !== null;
  // The menu hangs from the icon, so it stays put when the countdown appears or goes.
  const anchor = useRef<HTMLSpanElement>(null);
  return (
    <Menu.Root>
      <Menu.Trigger
        className={cn(iconButton, on && "w-auto gap-1.5 px-2.5 text-stone-800 dark:text-stone-100")}
        aria-label={t("sleepTimer")}
        title={t("sleepTimer")}
      >
        <span ref={anchor} className="inline-flex">
          <SleepIcon width={18} height={18} />
        </span>
        {on && (
          <span className="text-sm tabular-nums" dir="ltr">
            {num(fmtClock(left))}
          </span>
        )}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="z-50 outline-none" sideOffset={14} align="center" anchor={anchor}>
          <Menu.Popup className="glass-thin min-w-48 origin-(--transform-origin) rounded-xl p-1 text-ink transition-[scale,opacity] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <div className="px-3 pt-1.5 pb-1 text-xs text-stone-500 dark:text-stone-400">{t("sleepTimerHint")}</div>
            {SLEEP_MINUTES.map((m) => (
              <Menu.Item key={m} className={itemClass} onClick={() => onStart(m)}>
                {num(m)} {t("minutesShort")}
              </Menu.Item>
            ))}
            <Menu.Separator className="mx-2 my-1 h-px bg-stone-200 dark:bg-stone-700" />
            <Menu.Item className={itemClass} onClick={onCancel} disabled={!on}>
              {t("sleepOff")}
              {!on && <CheckIcon width={14} height={14} className="opacity-60" />}
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
