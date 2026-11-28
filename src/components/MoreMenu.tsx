import { Menu } from "@base-ui/react/menu";
import type { Track } from "../metadata";
import type { Station } from "../stations";
import { useI18n } from "../i18n";
import { openExternal } from "../platform";
import { iconButton } from "./Controls";
import { ExternalIcon, MoreIcon } from "./Icons";

export const searchLinks = (track: Track) => {
  const q = encodeURIComponent([track.artist, track.title].filter(Boolean).join(" "));
  return [
    { name: "Apple Music", url: `https://music.apple.com/search?term=${q}` },
    { name: "Spotify", url: `https://open.spotify.com/search/${q}` },
    { name: "YouTube Music", url: `https://music.youtube.com/search?q=${q}` },
  ];
};

const itemClass =
  "flex h-8 cursor-default items-center justify-between gap-6 rounded-md px-3 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-white";

export function MoreMenu({ station, track }: { station: Station; track: Track | null }) {
  const { t } = useI18n();
  return (
    <Menu.Root>
      <Menu.Trigger className={iconButton} aria-label={t("more")} title={t("more")}>
        <MoreIcon />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="z-50 outline-none" sideOffset={6} align="end">
          <Menu.Popup className="min-w-52 origin-(--transform-origin) rounded-lg border border-neutral-200 bg-white p-1 text-neutral-900 shadow-lg transition-[scale,opacity] duration-100 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100">
            {track && (
              <>
                <Menu.Group>
                  <Menu.GroupLabel className="px-3 pt-1.5 pb-1 text-xs text-neutral-500 dark:text-neutral-400">{t("findOn")}</Menu.GroupLabel>
                  {searchLinks(track).map((l) => (
                    <Menu.Item key={l.name} className={itemClass} onClick={() => openExternal(l.url)}>
                      {l.name}
                      <ExternalIcon width={13} height={13} className="opacity-60" />
                    </Menu.Item>
                  ))}
                </Menu.Group>
                <Menu.Separator className="mx-2 my-1 h-px bg-neutral-200 dark:bg-neutral-700" />
              </>
            )}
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
