import { useEffect, useRef } from "react";

export interface ReminderSetting {
  on: boolean;
  /** Minutes between reminders. */
  every: number;
}

/**
 * Stand-up and water reminders. Minutes only count while the app is running
 * (and, if chosen, while music plays), so a long break doesn't trigger one
 * the moment you come back.
 */
export function useReminders(
  walk: ReminderSetting,
  water: ReminderSetting,
  counting: boolean,
  fire: (kind: "walk" | "water") => void,
) {
  const minutes = useRef({ walk: 0, water: 0 });
  const state = useRef({ walk, water, counting, fire });
  state.current = { walk, water, counting, fire };

  useEffect(() => {
    const id = window.setInterval(() => {
      const s = state.current;
      if (!s.counting) return;
      for (const kind of ["walk", "water"] as const) {
        const setting = s[kind];
        if (!setting.on) {
          minutes.current[kind] = 0;
          continue;
        }
        minutes.current[kind] += 1;
        if (minutes.current[kind] >= setting.every) {
          minutes.current[kind] = 0;
          s.fire(kind);
          // Don't fire both in the same minute.
          if (kind === "walk") minutes.current.water = Math.min(minutes.current.water, s.water.every - 2);
        }
      }
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);
}
