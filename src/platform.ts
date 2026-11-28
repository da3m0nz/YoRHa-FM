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

const NORMAL_SIZE_KEY = "yorha.windowSize";
export const MINI_SIZE = { width: 440, height: 116 };

export async function setMiniWindow(mini: boolean): Promise<void> {
  const win = await appWindow();
  if (!win) return;
  const { LogicalSize } = await import("@tauri-apps/api/dpi");
  if (mini) {
    const factor = await win.scaleFactor();
    const size = (await win.innerSize()).toLogical(factor);
    localStorage.setItem(NORMAL_SIZE_KEY, JSON.stringify({ width: size.width, height: size.height }));
    await win.setResizable(false);
    await win.setSize(new LogicalSize(MINI_SIZE.width, MINI_SIZE.height));
    await win.setAlwaysOnTop(true);
  } else {
    let size = { width: 1120, height: 720 };
    try {
      const saved = JSON.parse(localStorage.getItem(NORMAL_SIZE_KEY) ?? "null");
      if (saved && saved.width > 600 && saved.height > 400) size = saved;
    } catch {
      /* ignore */
    }
    await win.setAlwaysOnTop(false);
    await win.setResizable(true);
    await win.setSize(new LogicalSize(size.width, size.height));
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
