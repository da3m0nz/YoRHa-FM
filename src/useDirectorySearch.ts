import { useEffect, useState } from "react";
import type { Station } from "./stations";
import { searchDirectory } from "./radioBrowser";

export type DirectorySearch = { status: "idle" | "loading" | "error" | "ready"; stations: Station[] };

/** Searches the worldwide directory as you type (3+ characters, debounced). */
export function useDirectorySearch(text: string, enabled: boolean): DirectorySearch {
  const q = text.trim();
  const active = enabled && q.length >= 3;
  const [state, setState] = useState<DirectorySearch & { q: string }>({ q: "", status: "idle", stations: [] });

  useEffect(() => {
    if (!active) return;
    let alive = true;
    const id = window.setTimeout(() => {
      setState({ q, status: "loading", stations: [] });
      searchDirectory(q)
        .then((stations) => alive && setState({ q, status: "ready", stations }))
        .catch(() => alive && setState({ q, status: "error", stations: [] }));
    }, 400);
    return () => {
      alive = false;
      window.clearTimeout(id);
    };
  }, [q, active]);

  if (!active) return { status: "idle", stations: [] };
  return state.q === q ? state : { status: "loading", stations: [] };
}
