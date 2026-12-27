import { Menu } from "@base-ui/react/menu";
import type { ReactNode } from "react";
import { MOODS, type Mood, type Station } from "../stations";
import { moodKey, useI18n } from "../i18n";
import { MOOD_ICONS } from "./Sidebar";
import { CheckIcon } from "./Icons";

const itemClass =
  "flex h-8 cursor-default items-center gap-2.5 rounded-lg px-2.5 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-on-accent";

/**
 * Which moods a station appears under: a checkbox per mood, and a way back to
 * the defaults. Used from a station's card and from the player's More menu.
 */
export function MoodItems({ station, onMoods }: { station: Station; onMoods: (s: Station, moods: Mood[] | null) => void }) {
  const { t } = useI18n();
  const toggle = (m: Mood, on: boolean) => {
    const next = on ? MOODS.filter((x) => x === m || station.moods.includes(x)) : station.moods.filter((x) => x !== m);
    onMoods(station, next);
  };
  return (
    <>
      <Menu.Group>
        <Menu.GroupLabel className="px-2.5 pt-1.5 pb-1 text-xs text-stone-500 dark:text-stone-400">{t("stationMoods")}</Menu.GroupLabel>
        {MOODS.map((m) => {
          const on = station.moods.includes(m);
          return (
            <Menu.CheckboxItem key={m} checked={on} onCheckedChange={(v) => toggle(m, v)} closeOnClick={false} className={itemClass}>
              <span className="flex size-4 shrink-0 items-center justify-center opacity-80 [&_svg]:size-4" aria-hidden>
                {MOOD_ICONS[m]}
              </span>
              <span className="flex-1">{t(moodKey(m))}</span>
              <Menu.CheckboxItemIndicator className="flex">
                <CheckIcon width={15} height={15} />
              </Menu.CheckboxItemIndicator>
            </Menu.CheckboxItem>
          );
        })}
      </Menu.Group>
      {station.moodsEdited && (
        <>
          <Menu.Separator className="mx-2 my-1 h-px bg-stone-200 dark:bg-stone-700" />
          <Menu.Item className={itemClass} onClick={() => onMoods(station, null)}>
            {t("resetMoods")}
          </Menu.Item>
        </>
      )}
    </>
  );
}

/** A small button on a station that opens its moods. */
export function StationMoodsMenu({
  station,
  onMoods,
  className,
  children,
}: {
  station: Station;
  onMoods: (s: Station, moods: Mood[] | null) => void;
  className: string;
  children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <Menu.Root>
      <Menu.Trigger className={className} aria-label={`${t("stationMoods")}: ${station.name}`} title={t("stationMoods")}>
        {children}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="z-50 outline-none" sideOffset={6} align="start">
          <Menu.Popup className="glass-thin max-h-(--available-height) min-w-52 origin-(--transform-origin) overflow-y-auto rounded-xl p-1 text-ink transition-[scale,opacity] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <MoodItems station={station} onMoods={onMoods} />
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
