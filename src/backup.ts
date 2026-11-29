import { isTauri } from "./platform";

/**
 * Backups: every setting and list the app keeps (all `yorha.*` local storage,
 * except caches) in one JSON file.
 */
const APP = "yorha-fm";
const isData = (k: string) => k.startsWith("yorha.") && !k.startsWith("yorha.rb.");

export function backupJson(): string {
  const data: Record<string, unknown> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !isData(k)) continue;
    try {
      data[k] = JSON.parse(localStorage.getItem(k) ?? "null");
    } catch {
      data[k] = localStorage.getItem(k);
    }
  }
  return JSON.stringify({ app: APP, version: 1, exportedAt: new Date().toISOString(), data }, null, 2);
}

/** Replaces the app's data with a backup. Throws if the text isn't one. */
export function restoreBackup(text: string) {
  const parsed = JSON.parse(text) as { app?: string; data?: Record<string, unknown> };
  if (parsed.app !== APP || !parsed.data || typeof parsed.data !== "object") throw new Error("not a backup");
  const entries = Object.entries(parsed.data).filter(([k]) => isData(k));
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i);
    if (k && isData(k)) localStorage.removeItem(k);
  }
  for (const [k, v] of entries) localStorage.setItem(k, JSON.stringify(v));
}

const fileName = () => `yorha-fm-backup-${new Date().toISOString().slice(0, 10)}.json`;

/** Saves a backup file. Resolves false if the user cancelled. */
export async function exportBackup(): Promise<boolean> {
  const json = backupJson();
  if (isTauri) {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const path = await save({ defaultPath: fileName(), filters: [{ name: "YoRHa FM backup", extensions: ["json"] }] });
    if (!path) return false;
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("write_text_file", { path, contents: json });
    return true;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  a.download = fileName();
  a.click();
  URL.revokeObjectURL(a.href);
  return true;
}

/** Picks a backup file and restores it. Resolves false if the user cancelled. */
export async function importBackup(): Promise<boolean> {
  let text: string | null = null;
  if (isTauri) {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const path = await open({ multiple: false, directory: false, filters: [{ name: "YoRHa FM backup", extensions: ["json"] }] });
    if (!path || Array.isArray(path)) return false;
    const { invoke } = await import("@tauri-apps/api/core");
    text = await invoke<string>("read_text_file", { path });
  } else {
    text = await new Promise<string | null>((resolve) => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "application/json,.json";
      input.onchange = () => (input.files?.[0] ? input.files[0].text().then(resolve) : resolve(null));
      input.click();
    });
  }
  if (text === null) return false;
  restoreBackup(text);
  return true;
}

/**
 * Back to a fresh install: every setting, list and cache is cleared (the
 * welcome screen shows again), and the login item is removed.
 */
export async function resetAppData() {
  if (isTauri) {
    try {
      const { disable } = await import("@tauri-apps/plugin-autostart");
      await disable();
    } catch {
      /* not enabled */
    }
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("set_start_minimized", { enabled: false });
    } catch {
      /* ignore */
    }
  }
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i);
    if (k?.startsWith("yorha.")) localStorage.removeItem(k);
  }
  window.location.reload();
}
