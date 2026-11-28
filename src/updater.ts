import { fetchJson, isTauri } from "./platform";

/**
 * In-app updates.
 *
 * Signed builds publish a latest.json next to each GitHub Release; the Tauri
 * updater downloads, verifies and installs from it. If a release has no
 * update package, we still tell the user and link to the download page.
 */
export type UpdateState =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "none" }
  | { kind: "available"; version: string; install: (() => Promise<void>) | null; url: string }
  | { kind: "installing" }
  | { kind: "error" };

const RELEASES = "https://github.com/da3m0nz/YoRHa-FM/releases/latest";
const API = "https://api.github.com/repos/da3m0nz/YoRHa-FM/releases/latest";

let state: UpdateState = { kind: "idle" };
const listeners = new Set<(s: UpdateState) => void>();
const set = (s: UpdateState) => {
  state = s;
  listeners.forEach((l) => l(s));
};
export const getUpdateState = () => state;
export const onUpdateState = (l: (s: UpdateState) => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

const newer = (a: string, b: string) => {
  const pa = a.replace(/^v/, "").split(".").map(Number);
  const pb = b.replace(/^v/, "").split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  return false;
};

export async function checkForUpdate(): Promise<UpdateState> {
  if (!isTauri) return state;
  set({ kind: "checking" });
  try {
    const { check } = await import("@tauri-apps/plugin-updater");
    const update = await check();
    if (update) {
      set({
        kind: "available",
        version: update.version,
        url: RELEASES,
        install: async () => {
          set({ kind: "installing" });
          try {
            await update.downloadAndInstall();
            const { relaunch } = await import("@tauri-apps/plugin-process");
            await relaunch();
          } catch {
            set({ kind: "error" });
          }
        },
      });
      return state;
    }
    set({ kind: "none" });
    return state;
  } catch {
    // No signed update package (or no release yet): fall back to the release list.
  }
  try {
    const r = await fetchJson<{ tag_name: string; draft?: boolean }>(API);
    if (r.tag_name && newer(r.tag_name, __APP_VERSION__)) set({ kind: "available", version: r.tag_name.replace(/^v/, ""), install: null, url: RELEASES });
    else set({ kind: "none" });
  } catch {
    set({ kind: "error" });
  }
  return state;
}
