import { useEffect, useRef } from "react";
import { isTauri } from "./platform";

type Command = "toggle" | "next" | "prev";

interface TrayInfo {
  text: string;
  playing: boolean;
  /** Pomodoro countdown, shown in the menu bar while it runs. */
  timer: string | null;
  labels: { app: string; show: string; play: string; pause: string; next: string; prev: string; quit: string };
}

/**
 * Connects the UI to the native shell: commands from the tray / menu bar and
 * global shortcuts come in, the current track and labels go out to the tray.
 */
export function useDesktopBridge(onCommand: (c: Command) => void, tray: TrayInfo) {
  const handler = useRef(onCommand);
  handler.current = onCommand;

  useEffect(() => {
    if (!isTauri) return;
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    import("@tauri-apps/api/event").then(({ listen }) =>
      listen<Command>("yorha://command", (e) => handler.current(e.payload)).then((u) => {
        if (cancelled) u();
        else unlisten = u;
      }),
    );
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  const payload = JSON.stringify(tray);
  useEffect(() => {
    if (!isTauri) return;
    const info = JSON.parse(payload) as TrayInfo;
    import("@tauri-apps/api/core").then(({ invoke }) =>
      invoke("update_tray", { ...info, showTitle: true }).catch(() => {}),
    );
  }, [payload]);
}
