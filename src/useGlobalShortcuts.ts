import { useEffect, useRef } from "react";
import { isTauri } from "./platform";
import { SHORTCUTS, validGlobal, type ShortcutAction, type ShortcutMap } from "./shortcuts";

/**
 * Registers the system-wide shortcuts from the user's settings, and
 * re-registers them whenever they change. Each is registered on its own,
 * so one taken by another app doesn't block the rest.
 */
export function useGlobalShortcuts(map: ShortcutMap, onAction: (a: ShortcutAction) => void) {
  const handler = useRef(onAction);
  handler.current = onAction;
  const key = SHORTCUTS.filter((s) => s.scope === "global")
    .map((s) => `${s.id}=${map[s.id] ?? ""}`)
    .join("|");

  useEffect(() => {
    if (!isTauri) return;
    let cancelled = false;
    (async () => {
      const gs = await import("@tauri-apps/plugin-global-shortcut");
      await gs.unregisterAll().catch(() => {});
      for (const s of SHORTCUTS.filter((x) => x.scope === "global")) {
        const combo = map[s.id];
        if (cancelled || !combo || !validGlobal(combo)) continue;
        await gs
          .register(combo, (e) => {
            if (e.state === "Pressed") handler.current(s.id);
          })
          .catch((err) => console.warn(`YoRHa FM: couldn't register ${combo}:`, err));
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
