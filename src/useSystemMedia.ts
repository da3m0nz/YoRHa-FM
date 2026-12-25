import { useEffect, useRef } from "react";
import type { Station } from "./stations";
import type { Track } from "./metadata";
import { isMac, isTauri } from "./platform";
import { isEmbedded } from "./embed";

type Action = "toggle" | "play" | "pause" | "next" | "prev";

/**
 * OS media controls: keyboard / headphone media keys and the system's Now
 * Playing widget (Control Center on macOS, the media flyout on Windows).
 *
 * Windows gets this from the web view's Media Session. On macOS the app
 * publishes Now Playing natively and receives the remote commands as events.
 */
export function useSystemMedia(station: Station | null, track: Track | null, active: boolean, onAction: (a: Action) => void) {
  const handler = useRef(onAction);
  handler.current = onAction;

  // Media Session (Windows, and the browser build).
  useEffect(() => {
    // As a plugin, the host app owns the media keys and Now Playing.
    if (isEmbedded || !("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    ms.metadata = station
      ? new MediaMetadata({
          title: track?.title || station.name,
          artist: track?.artist || station.network,
          album: track?.album || `${station.name} · YoRHa FM`,
          artwork: track?.art ? [{ src: track.art, sizes: "512x512" }] : [],
        })
      : null;
    ms.playbackState = active ? "playing" : station ? "paused" : "none";
  }, [station, track, active]);

  useEffect(() => {
    // As a plugin, the host app owns the media keys and Now Playing.
    if (isEmbedded || !("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    const map: [MediaSessionAction, Action][] = [
      ["play", "play"],
      ["pause", "pause"],
      ["stop", "pause"],
      ["nexttrack", "next"],
      ["previoustrack", "prev"],
    ];
    for (const [action, a] of map) {
      try {
        ms.setActionHandler(action, () => handler.current(a));
      } catch {
        /* unsupported action */
      }
    }
  }, []);

  // Native Now Playing (macOS).
  useEffect(() => {
    if (!isTauri || !isMac) return;
    import("@tauri-apps/api/core").then(({ invoke }) =>
      invoke("media_update", {
        title: track?.title || station?.name || "",
        artist: track?.artist || station?.network || "",
        album: station ? `${station.name} · YoRHa FM` : "",
        playing: active,
        active: !!station,
      }).catch(() => {}),
    );
  }, [station, track, active]);

  // Windows: the taskbar thumbnail's Play / Pause button follows the player.
  useEffect(() => {
    if (!isTauri || isMac) return;
    import("@tauri-apps/api/core").then(({ invoke }) => invoke("taskbar_update", { playing: active }).catch(() => {}));
  }, [active]);

  // Commands from the native side: macOS Now Playing, and the Windows taskbar buttons.
  useEffect(() => {
    if (!isTauri) return;
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    import("@tauri-apps/api/event").then(({ listen }) =>
      listen<Action>("media-command", (e) => handler.current(e.payload)).then((u) => {
        if (cancelled) u();
        else unlisten = u;
      }),
    );
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);
}
