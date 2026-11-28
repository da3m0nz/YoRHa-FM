import type { Window as TauriWindow } from "@tauri-apps/api/window";

export const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
export const isMac = typeof navigator !== "undefined" && /Mac/i.test(navigator.userAgent);

let cachedWindow: TauriWindow | null = null;
export async function appWindow(): Promise<TauriWindow | null> {
  if (!isTauri) return null;
  if (!cachedWindow) {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    cachedWindow = getCurrentWindow();
  }
  return cachedWindow;
}

/** Fetch JSON. Inside the app this goes through Rust (no CORS limits). */
export async function fetchJson<T = unknown>(url: string): Promise<T> {
  const doFetch = isTauri ? (await import("@tauri-apps/plugin-http")).fetch : window.fetch.bind(window);
  const res = await doFetch(url, { method: "GET", headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

/** Read the in-stream ICY title (app only; returns null in a plain browser). */
export async function icyTitle(url: string): Promise<string | null> {
  if (!isTauri) return null;
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<string | null>("icy_title", { url });
}

export async function openExternal(url: string): Promise<void> {
  if (isTauri) {
    const { openUrl } = await import("@tauri-apps/plugin-opener");
    await openUrl(url);
  } else {
    window.open(url, "_blank", "noopener");
  }
}

const NORMAL_BOUNDS_KEY = "yorha.windowBounds";
export const MINI_SIZE = { width: 480, height: 112 };

interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** macOS: hide the traffic-light buttons while in the mini player. */
async function setWindowButtonsHidden(hidden: boolean) {
  if (!isTauri || !isMac) return;
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("set_window_buttons_hidden", { hidden }).catch(() => {});
}

/**
 * Switch between the full window and the compact always-on-top mini player.
 * The full window's position and size are remembered, so expanding puts it
 * back exactly where it was, wherever the mini player was dragged to.
 */
export async function setMiniWindow(mini: boolean): Promise<void> {
  const win = await appWindow();
  if (!win) return;
  const { LogicalSize, PhysicalPosition, PhysicalSize } = await import("@tauri-apps/api/dpi");
  if (mini) {
    const pos = await win.outerPosition();
    const size = await win.innerSize();
    const bounds: Bounds = { x: pos.x, y: pos.y, width: size.width, height: size.height };
    localStorage.setItem(NORMAL_BOUNDS_KEY, JSON.stringify(bounds));
    await setWindowButtonsHidden(true);
    await win.setResizable(false);
    await win.setSize(new LogicalSize(MINI_SIZE.width, MINI_SIZE.height));
    await win.setAlwaysOnTop(true);
  } else {
    let bounds: Bounds | null = null;
    try {
      bounds = JSON.parse(localStorage.getItem(NORMAL_BOUNDS_KEY) ?? "null");
    } catch {
      /* ignore */
    }
    await win.setAlwaysOnTop(false);
    await win.setResizable(true);
    await setWindowButtonsHidden(false);
    if (bounds && bounds.width > 400 && bounds.height > 300) {
      await win.setSize(new PhysicalSize(bounds.width, bounds.height));
      await win.setPosition(new PhysicalPosition(bounds.x, bounds.y));
    } else {
      await win.setSize(new LogicalSize(1120, 720));
      await win.center();
    }
  }
}
/** Show a system notification (asks for permission the first time). */
export async function notify(title: string, body: string): Promise<void> {
  try {
    if (isTauri) {
      const n = await import("@tauri-apps/plugin-notification");
      let granted = await n.isPermissionGranted();
      if (!granted) granted = (await n.requestPermission()) === "granted";
      if (granted) n.sendNotification({ title, body });
      return;
    }
    if (!("Notification" in window)) return;
    if (Notification.permission === "default") await Notification.requestPermission();
    if (Notification.permission === "granted") new Notification(title, { body });
  } catch {
    /* notifications are a nice-to-have */
  }
}
