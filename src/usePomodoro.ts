import { useCallback, useEffect, useRef, useState } from "react";
import { useLocalState } from "./useLocalState";

export type Phase = "focus" | "short" | "long";
export type BreakAction = "lower" | "pause" | "none";

export interface PomodoroSettings {
  focus: number; // minutes
  short: number;
  long: number;
  longEvery: number; // focus sessions before a long break
  breakAction: BreakAction;
  autoStart: boolean;
}

export const DEFAULT_SETTINGS: PomodoroSettings = {
  focus: 25,
  short: 5,
  long: 15,
  longEvery: 4,
  breakAction: "lower",
  autoStart: true,
};

interface TimerState {
  phase: Phase;
  /** Timestamp when the running phase ends; null when paused. */
  endsAt: number | null;
  /** Seconds left while paused. */
  remaining: number;
  /** Focus sessions finished in the current cycle. */
  completed: number;
  /** The timer has been started at least once since the last reset. */
  started: boolean;
}

const minutes = (s: PomodoroSettings, p: Phase) => s[p] * 60;

/**
 * Pomodoro timer based on wall-clock end times, so it stays correct even when
 * the window is hidden and timers are throttled.
 */
export function usePomodoro(onPhaseEnd: (finished: Phase, next: Phase) => void) {
  const [settings, setSettings] = useLocalState<PomodoroSettings>("yorha.pomodoro", DEFAULT_SETTINGS);
  const [state, setState] = useState<TimerState>(() => ({
    phase: "focus",
    endsAt: null,
    remaining: minutes(settings, "focus"),
    completed: 0,
    started: false,
  }));
  const [now, setNow] = useState(Date.now());
  const onEnd = useRef(onPhaseEnd);
  onEnd.current = onPhaseEnd;

  const running = state.endsAt !== null;
  const left = running ? Math.max(0, Math.ceil((state.endsAt! - now) / 1000)) : state.remaining;

  // Check often so the clock turns over on time, but only re-render when the shown second changes:
  // the whole app sits under this hook, and redrawing it four times a second kept the CPU busy.
  useEffect(() => {
    const ends = state.endsAt;
    if (ends === null) return;
    let shown = Math.ceil((ends - Date.now()) / 1000);
    const id = window.setInterval(() => {
      const t = Date.now();
      const sec = Math.ceil((ends - t) / 1000);
      if (sec !== shown) {
        shown = sec;
        setNow(t);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [state.endsAt]);

  const advance = useCallback(
    (s: TimerState, auto: boolean): TimerState => {
      const completed = s.phase === "focus" ? s.completed + 1 : s.completed;
      const next: Phase =
        s.phase === "focus" ? (completed % settings.longEvery === 0 ? "long" : "short") : "focus";
      const len = minutes(settings, next);
      return {
        phase: next,
        completed: next === "focus" && s.phase === "long" ? 0 : completed,
        remaining: len,
        endsAt: auto ? Date.now() + len * 1000 : null,
        started: true,
      };
    },
    [settings],
  );

  // Phase finished.
  useEffect(() => {
    if (!running || left > 0) return;
    const finished = state.phase;
    const next = advance(state, settings.autoStart);
    setState(next);
    onEnd.current(finished, next.phase);
  }, [running, left, state, advance, settings.autoStart]);

  const start = () => setState((s) => ({ ...s, started: true, endsAt: Date.now() + s.remaining * 1000 }));
  const pause = () => setState((s) => ({ ...s, remaining: left, endsAt: null }));
  const reset = () =>
    setState({ phase: "focus", endsAt: null, remaining: minutes(settings, "focus"), completed: 0, started: false });
  const skip = () => {
    const finished = state.phase;
    const next = advance(state, running);
    setState(next);
    onEnd.current(finished, next.phase);
  };

  const updateSettings = (patch: Partial<PomodoroSettings>) => {
    const nextSettings = { ...settings, ...patch };
    setSettings(nextSettings);
    // Apply new durations right away when the timer isn't counting.
    if (!running) setState((s) => ({ ...s, remaining: minutes(nextSettings, s.phase) }));
  };

  return {
    settings,
    updateSettings,
    phase: state.phase,
    completed: state.completed,
    started: state.started,
    running,
    left,
    total: minutes(settings, state.phase),
    start,
    pause,
    reset,
    skip,
  };
}

export const fmtClock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
