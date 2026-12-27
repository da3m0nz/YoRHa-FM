import { useEffect, useState } from "react";
import { Menu } from "@base-ui/react/menu";
import { tvEngine, type TextTrackInfo } from "../tv";
import { useI18n, type TKey } from "../i18n";
import { cn } from "../cn";
import { CheckIcon, ChevronDownIcon, SubtitlesIcon } from "./Icons";

export interface SubtitleStyle {
  size: "s" | "m" | "l" | "xl";
  background: "none" | "translucent" | "solid";
  color: "white" | "yellow";
}
export const DEFAULT_SUBTITLE_STYLE: SubtitleStyle = { size: "m", background: "translucent", color: "white" };

const SIZES = { s: "0.8em", m: "1em", l: "1.3em", xl: "1.65em" };
const BACKGROUNDS = { none: "transparent", translucent: "rgb(0 0 0 / 0.6)", solid: "rgb(0 0 0)" };
const COLORS = { white: "#ffffff", yellow: "#ffd84d" };

/** Apply the subtitle look to every video's captions (see `video::cue` in index.css). */
export function applySubtitleStyle(s: SubtitleStyle) {
  const root = document.documentElement.style;
  root.setProperty("--cue-size", SIZES[s.size]);
  root.setProperty("--cue-bg", BACKGROUNDS[s.background]);
  root.setProperty("--cue-color", COLORS[s.color]);
  // No box behind the text needs an outline to stay readable on bright pictures.
  root.setProperty("--cue-shadow", s.background === "none" ? "0 0 4px rgb(0 0 0), 0 0 2px rgb(0 0 0)" : "none");
}

/** The current channel's subtitle tracks and which one is showing. */
export function useTextTracks() {
  const read = () => ({ tracks: tvEngine.textTracks(), active: tvEngine.activeTextTrack() });
  const [state, setState] = useState<{ tracks: TextTrackInfo[]; active: string | null }>(read);
  useEffect(() => {
    setState(read());
    return tvEngine.onTracks(() => setState(read()));
  }, []);
  return state;
}

const itemClass = "flex h-8 cursor-default items-center gap-2.5 rounded-lg px-2.5 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-on-accent";
const popup =
  "glass-thin max-h-(--available-height) min-w-56 origin-(--transform-origin) overflow-y-auto rounded-xl p-1 text-ink transition-[scale,opacity] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0";

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <Menu.SubmenuRoot>
      <Menu.SubmenuTrigger className={cn(itemClass, "justify-between")}>
        <span className="flex-1">{label}</span>
        <span className="text-xs opacity-60">{options.find(([v]) => v === value)?.[1]}</span>
        <ChevronDownIcon width={13} height={13} className="-rotate-90 opacity-60 rtl:rotate-90" />
      </Menu.SubmenuTrigger>
      <Menu.Portal>
        <Menu.Positioner className="z-[80] outline-none" sideOffset={4} alignOffset={-4}>
          <Menu.Popup className={popup}>
            <Menu.RadioGroup value={value} onValueChange={(v) => onChange(v as T)}>
              {options.map(([v, l]) => (
                <Menu.RadioItem key={v} value={v} closeOnClick={false} className={itemClass}>
                  <span className="flex w-4">
                    <Menu.RadioItemIndicator>
                      <CheckIcon width={14} height={14} />
                    </Menu.RadioItemIndicator>
                  </span>
                  {l}
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.SubmenuRoot>
  );
}

/**
 * Subtitles button for live TV: turn the channel's subtitles or captions on
 * and off, pick a language, and set how they look.
 */
export function SubtitlesMenu({ style, onStyle, className, iconSize = 18 }: { style: SubtitleStyle; onStyle: (s: SubtitleStyle) => void; className: string; iconSize?: number }) {
  const { t } = useI18n();
  const { tracks, active } = useTextTracks();
  const on = active !== null;
  const tk = (k: string) => t(k as TKey);
  return (
    <Menu.Root>
      <Menu.Trigger
        className={cn(className, on && "text-accent")}
        aria-label={t("subtitles")}
        title={tracks.length ? t("subtitles") : `${t("subtitles")} · ${t("noSubtitles")}`}
      >
        <SubtitlesIcon width={iconSize} height={iconSize} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="z-[80] outline-none" sideOffset={8} align="end">
          <Menu.Popup className={popup}>
            <Menu.Group>
              <Menu.GroupLabel className="px-2.5 pt-1.5 pb-1 text-xs text-stone-500 dark:text-stone-400">{t("subtitles")}</Menu.GroupLabel>
              <Menu.RadioGroup value={active ?? "off"} onValueChange={(v) => tvEngine.setTextTrack(v === "off" ? null : (v as string))}>
                <Menu.RadioItem value="off" className={itemClass}>
                  <span className="flex w-4">
                    <Menu.RadioItemIndicator>
                      <CheckIcon width={14} height={14} />
                    </Menu.RadioItemIndicator>
                  </span>
                  {t("subtitlesOff")}
                </Menu.RadioItem>
                {tracks.map((tr) => (
                  <Menu.RadioItem key={tr.id} value={tr.id} className={itemClass}>
                    <span className="flex w-4">
                      <Menu.RadioItemIndicator>
                        <CheckIcon width={14} height={14} />
                      </Menu.RadioItemIndicator>
                    </span>
                    <span className="flex-1 truncate">{tr.label}</span>
                    {tr.language && tr.language !== tr.label && <span className="text-xs uppercase opacity-60">{tr.language}</span>}
                  </Menu.RadioItem>
                ))}
              </Menu.RadioGroup>
              {tracks.length === 0 && <p className="px-2.5 py-1.5 text-xs text-pretty text-stone-500 dark:text-stone-400">{t("noSubtitles")}</p>}
            </Menu.Group>
            <Menu.Separator className="mx-2 my-1 h-px bg-stone-200 dark:bg-stone-700" />
            <Menu.Group>
              <Menu.GroupLabel className="px-2.5 pt-1 pb-1 text-xs text-stone-500 dark:text-stone-400">{t("subtitleStyle")}</Menu.GroupLabel>
              <Choice
                label={t("subtitleSize")}
                value={style.size}
                onChange={(size) => onStyle({ ...style, size })}
                options={(["s", "m", "l", "xl"] as const).map((v) => [v, tk(`subSize_${v}`)])}
              />
              <Choice
                label={t("subtitleBackground")}
                value={style.background}
                onChange={(background) => onStyle({ ...style, background })}
                options={(["none", "translucent", "solid"] as const).map((v) => [v, tk(`subBg_${v}`)])}
              />
              <Choice
                label={t("subtitleColor")}
                value={style.color}
                onChange={(color) => onStyle({ ...style, color })}
                options={(["white", "yellow"] as const).map((v) => [v, tk(`subColor_${v}`)])}
              />
            </Menu.Group>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
