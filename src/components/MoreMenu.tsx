import { Menu } from "@base-ui/react/menu";
import type { Track } from "../metadata";
import type { Mood, Station } from "../stations";
import { MoodItems } from "./StationMoodsMenu";
import { useI18n } from "../i18n";
import { openExternal } from "../platform";
import { iconButton } from "./Controls";
import { ChevronDownIcon, ExternalIcon, MoreIcon, ShareIcon, TagIcon } from "./Icons";

export const searchLinks = (track: Track) => {
  const q = encodeURIComponent([track.artist, track.title].filter(Boolean).join(" "));
  return [
    { name: "Apple Music", url: `https://music.apple.com/search?term=${q}` },
    { name: "Spotify", url: `https://open.spotify.com/search/${q}` },
    { name: "YouTube Music", url: `https://music.youtube.com/search?q=${q}` },
  ];
};

const itemClass =
  "flex h-8 cursor-default items-center justify-between gap-6 rounded-lg px-3 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-on-accent";

export function MoreMenu({
  station,
  track,
  onShare,
  onMoods,
}: {
  station: Station;
  track: Track | null;
  onShare: () => void;
  onMoods: (s: Station, moods: Mood[] | null) => void;
}) {
  const { t } = useI18n();
  return (
    <Menu.Root>
      <Menu.Trigger className={iconButton} aria-label={t("more")} title={t("more")}>
        <MoreIcon />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="z-50 outline-none" sideOffset={6} align="end">
          <Menu.Popup className="glass-thin min-w-52 origin-(--transform-origin) rounded-xl p-1 text-ink transition-[scale,opacity] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            {track && (
              <>
                <Menu.Group>
                  <Menu.GroupLabel className="px-3 pt-1.5 pb-1 text-xs text-stone-500 dark:text-stone-400">{t("findOn")}</Menu.GroupLabel>
                  {searchLinks(track).map((l) => (
                    <Menu.Item key={l.name} className={itemClass} onClick={() => openExternal(l.url)}>
                      {l.name}
                      <ExternalIcon width={13} height={13} className="opacity-60" />
                    </Menu.Item>
                  ))}
                </Menu.Group>
                <Menu.Separator className="mx-2 my-1 h-px bg-stone-200 dark:bg-stone-700" />
              </>
            )}
            <Menu.Item className={itemClass} onClick={onShare}>
              {t("shareTrack")}
              <ShareIcon width={13} height={13} className="opacity-60" />
            </Menu.Item>
            <Menu.SubmenuRoot>
              <Menu.SubmenuTrigger className={itemClass}>
                {t("stationMoods")}
                <span className="flex items-center gap-1 opacity-60">
                  <TagIcon width={13} height={13} />
                  <ChevronDownIcon width={13} height={13} className="-rotate-90 rtl:rotate-90" />
                </span>
              </Menu.SubmenuTrigger>
              <Menu.Portal>
                <Menu.Positioner className="z-50 outline-none" sideOffset={4} alignOffset={-4}>
                  <Menu.Popup className="glass-thin max-h-(--available-height) min-w-52 origin-(--transform-origin) overflow-y-auto rounded-xl p-1 text-ink transition-[scale,opacity] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
                    <MoodItems station={station} onMoods={onMoods} />
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.SubmenuRoot>
            <Menu.Item className={itemClass} onClick={() => openExternal(station.homepage)}>
              {t("visitStation")}
              <ExternalIcon width={13} height={13} className="opacity-60" />
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
