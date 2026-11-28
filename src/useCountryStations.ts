import { useEffect, useState } from "react";
import type { Station } from "./stations";
import { countryList, fetchCountry } from "./radioBrowser";

export type CountryState = { status: "idle" | "loading" | "error" | "ready"; stations: Station[]; retry: () => void };

/** Loads the live station list for a country section (or nothing when `id` is null). */
export function useCountryStations(id: string | null): CountryState {
  const [state, setState] = useState<{ id: string | null; status: CountryState["status"]; stations: Station[] }>({ id: null, status: "idle", stations: [] });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const list = id ? countryList(id) : null;
    if (!list) return;
    let alive = true;
    setState({ id, status: "loading", stations: [] });
    fetchCountry(list)
      .then((stations) => alive && setState({ id, status: "ready", stations }))
      .catch(() => alive && setState({ id, status: "error", stations: [] }));
    return () => {
      alive = false;
    };
  }, [id, attempt]);

  const current = state.id === id ? state : { status: id ? ("loading" as const) : ("idle" as const), stations: [] };
  return { status: current.status, stations: current.stations, retry: () => setAttempt((n) => n + 1) };
}
