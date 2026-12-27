import { useState } from "react";
import { Menu } from "@base-ui/react/menu";
import { useI18n } from "../i18n";
import { isMac } from "../platform";
import { iconButton } from "./Controls";
import { AirplayIcon, ChromecastIcon } from "./Icons";

export interface CastDevice {
  name: string;
  host: string;
  port: number;
}

const itemClass = "flex h-9 cursor-default items-center gap-2.5 rounded-lg px-2.5 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-on-accent data-disabled:opacity-50";

/**
 * Play on another device: Chromecast speakers and TVs on the network, and
 * AirPlay on macOS (the system's own picker).
 */
export function CastMenu({ onCast, onAirPlay, canCast }: { onCast: (d: CastDevice) => void; onAirPlay?: () => void; canCast: boolean }) {
  const { t } = useI18n();
  const [devices, setDevices] = useState<CastDevice[] | null>(null);
  const look = async () => {
    setDevices(null);
    const { invoke } = await import("@tauri-apps/api/core");
    setDevices(await invoke<CastDevice[]>("cast_discover").catch(() => []));
  };
  return (
    <Menu.Root onOpenChange={(open) => open && canCast && void look()}>
      <Menu.Trigger className={iconButton} aria-label={t("castTo")} title={t("castTo")}>
        <ChromecastIcon width={17} height={17} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="z-50 outline-none" sideOffset={6} align="end">
          <Menu.Popup className="glass-thin min-w-64 origin-(--transform-origin) rounded-xl p-1 text-ink transition-[scale,opacity] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <Menu.Group>
              <Menu.GroupLabel className="px-2.5 pt-1.5 pb-1 text-xs text-stone-500 dark:text-stone-400">{t("castTo")}</Menu.GroupLabel>
              {isMac && onAirPlay && (
                <Menu.Item className={itemClass} onClick={onAirPlay}>
                  <AirplayIcon width={16} height={16} />
                  {t("airplay")}
                </Menu.Item>
              )}
              {!canCast ? (
                <p className="px-2.5 py-2 text-xs text-pretty text-stone-500 dark:text-stone-400">{t("castNotThis")}</p>
              ) : devices === null ? (
                <p className="flex items-center gap-2 px-2.5 py-2 text-xs text-stone-500 dark:text-stone-400" role="status">
                  <span className="size-1.5 animate-pulse rounded-full bg-current" aria-hidden />
                  {t("castLooking")}
                </p>
              ) : devices.length === 0 ? (
                <p className="px-2.5 py-2 text-xs text-pretty text-stone-500 dark:text-stone-400">{t("castNone")}</p>
              ) : (
                devices.map((d) => (
                  <Menu.Item key={d.host} className={itemClass} onClick={() => onCast(d)}>
                    <ChromecastIcon width={16} height={16} />
                    <span className="truncate">{d.name}</span>
                  </Menu.Item>
                ))
              )}
            </Menu.Group>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
