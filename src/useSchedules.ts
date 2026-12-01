import { useEffect, useRef } from "react";
import type { Station } from "./stations";

/** A time to start (or stop) the music, on chosen days. An alarm is one with a gentle start. */
export interface Schedule {
  id: string;
  on: boolean;
  /** "07:30", local time. */
  time: string;
  /** Days of the week it runs: 0 Sunday … 6 Saturday. */
  days: number[];
  action: "play" | "stop";
  /** The station to play (kept whole, so it plays even if it's not in the library any more). */
  station: Station | null;
  /** Start quiet and come up over a few minutes. */
  gentle: boolean;
}

export const newSchedule = (station: Station | null): Schedule => ({
  id: `sch-${Date.now().toString(36)}`,
  on: true,
  time: "07:30",
  days: [1, 2, 3, 4, 5],
  action: "play",
  station,
  gentle: true,
});

/**
 * Runs schedules while the app is open (in the tray is enough). A schedule
 * fires once in its minute, even if the check runs twice.
 */
export function useSchedules(list: Schedule[], fire: (s: Schedule) => void) {
  const state = useRef({ list, fire });
  state.current = { list, fire };
  const fired = useRef(new Set<string>());

  useEffect(() => {
    const check = () => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const day = now.getDay();
      for (const s of state.current.list) {
        if (!s.on || s.time !== hhmm || !s.days.includes(day)) continue;
        const key = `${s.id}@${now.toDateString()}-${hhmm}`;
        if (fired.current.has(key)) continue;
        fired.current.add(key);
        state.current.fire(s);
      }
    };
    const id = window.setInterval(check, 15_000);
    check();
    return () => window.clearInterval(id);
  }, []);
}
