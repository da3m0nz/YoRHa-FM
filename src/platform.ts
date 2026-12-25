import type { Window as TauriWindow } from "@tauri-apps/api/window";
import { hostCall, hostFetch, isEmbedded } from "./embed";

/** Running as the desktop app itself (not in a browser, and not as a plugin inside another app). */
export const isTauri = !isEmbedded && typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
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

/**
 * A GET request without the browser's CORS limits: through Rust in the app,
 * through the host app in plugin mode, and a plain fetch in a browser.
 */
export async function httpFetch(url: string, init?: RequestInit): Promise<Response> {
  if (isTauri) return (await import("@tauri-apps/plugin-http")).fetch(url, init);
  if (isEmbedded) return hostFetch(url, init);
  return window.fetch(url, init);
}

/** Fetch JSON. Inside the app this goes through Rust (no CORS limits). */
export async function fetchJson<T = unknown>(url: string): Promise<T> {
  const res = await httpFetch(url, { method: "GET", headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

/** Read the in-stream ICY title (app only; returns null in a plain browser). */
export async function icyTitle(url: string): Promise<string | null> {
  if (isEmbedded) return hostCall<string | null>("icy", { url }).catch(() => null);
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
const MINI_BOUNDS_KEY = "yorha.miniBounds";

/** Mini player size limits (logical pixels); it can be resized within these. */
export const MINI_SIZE = { width: 480, height: 112 };
/** The mini player never gets fainter than this (percent) while shown. */
export const MINI_OPACITY_MIN = 20;
export const MINI_MIN = { width: 380, height: 92 };
export const MINI_MAX = { width: 760, height: 190 };
const FULL_MIN = { width: 380, height: 110 };

interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

function readBounds(key: string): Bounds | null {
  try {
    const b = JSON.parse(localStorage.getItem(key) ?? "null");
    return b && [b.x, b.y, b.width, b.height].every(Number.isFinite) ? b : null;
  } catch {
    return null;
  }
}

async function currentBounds(win: TauriWindow): Promise<Bounds> {
  const pos = await win.outerPosition();
  const size = await win.innerSize();
  return { x: pos.x, y: pos.y, width: size.width, height: size.height };
}

/** macOS: hide the traffic-light buttons while in the mini player. */
async function setWindowButtonsHidden(hidden: boolean) {
  if (!isTauri || !isMac) return;
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("set_window_buttons_hidden", { hidden }).catch(() => {});
}

/** The TV mini player: a small 16:9 screen for a corner of the monitor. */
const MINI_TV_BOUNDS_KEY = "yorha.miniTvBounds";
export const MINI_TV_SIZE = { width: 480, height: 270 };
const MINI_TV_MIN = { width: 288, height: 162 };
const MINI_TV_MAX = { width: 1280, height: 720 };

/** Size limits, size and place of one mini player layout (the strip, or the TV screen). */
async function applyMiniLayout(win: TauriWindow, video: boolean) {
  const { LogicalSize, PhysicalPosition, PhysicalSize } = await import("@tauri-apps/api/dpi");
  const [min, max, size, key] = video ? [MINI_TV_MIN, MINI_TV_MAX, MINI_TV_SIZE, MINI_TV_BOUNDS_KEY] : [MINI_MIN, MINI_MAX, MINI_SIZE, MINI_BOUNDS_KEY];
  // Loosen the limits first, so the new size isn't clamped by the old layout's.
  await win.setMinSize(null);
  await win.setMaxSize(null);
  const saved = readBounds(key);
  if (saved) {
    await win.setSize(new PhysicalSize(saved.width, saved.height));
    await win.setPosition(new PhysicalPosition(saved.x, saved.y));
  } else {
    await win.setSize(new LogicalSize(size.width, size.height));
    if (video) {
      // First time: the bottom corner of the screen (top corner on macOS, under the menu bar).
      const { currentMonitor } = await import("@tauri-apps/api/window");
      const m = await currentMonitor().catch(() => null);
      if (m) {
        const area = m.workArea ?? { position: m.position, size: m.size };
        const s = m.scaleFactor;
        const [w, h, gap] = [size.width * s, size.height * s, 20 * s];
        const x = area.position.x + area.size.width - w - gap;
        const y = isMac ? area.position.y + gap : area.position.y + area.size.height - h - gap;
        await win.setPosition(new PhysicalPosition(Math.round(x), Math.round(y)));
      }
    }
  }
  await win.setMinSize(new LogicalSize(min.width, min.height));
  await win.setMaxSize(new LogicalSize(max.width, max.height));
}

/**
 * Switch between the full window and the compact always-on-top mini player.
 * Each mode remembers its own position and size: the full window comes back
 * where it was, and the mini player returns to wherever it was last dragged.
 * Live TV gets its own mini player: a 16:9 screen.
 */
export async function setMiniWindow(mini: boolean, video = false): Promise<void> {
  const win = await appWindow();
  if (!win) return;
  const { LogicalSize, PhysicalPosition, PhysicalSize } = await import("@tauri-apps/api/dpi");
  if (mini) {
    localStorage.setItem(NORMAL_BOUNDS_KEY, JSON.stringify(await currentBounds(win)));
    await setWindowButtonsHidden(true);
    await win.setShadow(false).catch(() => {});
    await win.setResizable(true);
    await applyMiniLayout(win, video);
    await win.setAlwaysOnTop(true);
    // The mini player floats on its own: no taskbar button and no minimize, so a
    // click on the taskbar can't hide it. The tray / menu bar icon still opens it.
    await win.setMinimizable(false).catch(() => {});
    await win.setMaximizable(false).catch(() => {});
    await win.setSkipTaskbar(true).catch(() => {});
  } else {
    await win.setSkipTaskbar(false).catch(() => {});
    await win.setMinimizable(true).catch(() => {});
    await win.setMaximizable(true).catch(() => {});
    localStorage.setItem(video ? MINI_TV_BOUNDS_KEY : MINI_BOUNDS_KEY, JSON.stringify(await currentBounds(win)));
    await win.setIgnoreCursorEvents(false).catch(() => {});
    await win.setAlwaysOnTop(false);
    await win.setMaxSize(null);
    await win.setMinSize(new LogicalSize(FULL_MIN.width, FULL_MIN.height));
    await win.setResizable(true);
    const bounds = readBounds(NORMAL_BOUNDS_KEY);
    if (bounds && bounds.width > 400 && bounds.height > 300) {
      await win.setSize(new PhysicalSize(bounds.width, bounds.height));
      await win.setPosition(new PhysicalPosition(bounds.x, bounds.y));
    } else {
      await win.setSize(new LogicalSize(1120, 720));
      await win.center();
    }
    await win.setShadow(true).catch(() => {});
    await setWindowButtonsHidden(false);
  }
}

/** While in the mini player, switch between the strip and the TV screen (when a TV channel starts or stops). */
export async function switchMiniLayout(fromVideo: boolean, toVideo: boolean) {
  const win = await appWindow();
  if (!win || fromVideo === toVideo) return;
  localStorage.setItem(fromVideo ? MINI_TV_BOUNDS_KEY : MINI_BOUNDS_KEY, JSON.stringify(await currentBounds(win)));
  await applyMiniLayout(win, toVideo);
}

/** Full screen for theater mode (the browser's own full screen outside the app). */
export async function setFullscreen(on: boolean) {
  const win = await appWindow();
  if (win) {
    await win.setFullscreen(on).catch(() => {});
    return;
  }
  if (on) await document.documentElement.requestFullscreen?.().catch(() => {});
  else if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
}

/** Make the window click-through (used while the mini player is faded out). */
export async function setClickThrough(on: boolean) {
  const win = await appWindow();
  await win?.setIgnoreCursorEvents(on).catch(() => {});
}

/** Is the mouse pointer currently over this window? Works even when another app is focused. */
export async function isCursorOverWindow(): Promise<boolean> {
  const win = await appWindow();
  if (!win) return false;
  const { cursorPosition } = await import("@tauri-apps/api/window");
  const [c, pos, size] = await Promise.all([cursorPosition(), win.outerPosition(), win.outerSize()]);
  return c.x >= pos.x && c.x <= pos.x + size.width && c.y >= pos.y && c.y <= pos.y + size.height;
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
