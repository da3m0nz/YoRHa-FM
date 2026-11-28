import { useEffect, useRef, useState } from "react";
import { isCursorOverWindow, isTauri, setClickThrough } from "./platform";

const HIDE_AFTER_MS = 5000;
const POLL_MS = 200;

/**
 * Mini player auto-hide:
 * - shows when the mini player opens and whenever the track changes, then fades out after 5 s;
 * - shows while the mouse is over it (the 5 s only start once the mouse leaves).
 * While faded out the window is click-through, so it never blocks the apps underneath;
 * hover is detected by polling the pointer position, which also works when another app is focused.
 */
export function useMiniAutoHide(active: boolean, enabled: boolean, trackKey: string) {
  const [visible, setVisible] = useState(true);
  const hovered = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  const scheduleHide = () => {
    window.clearTimeout(timer.current);
    if (!enabled || hovered.current) return;
    timer.current = window.setTimeout(() => setVisible(false), HIDE_AFTER_MS);
  };
  const scheduleRef = useRef(scheduleHide);
  scheduleRef.current = scheduleHide;

  // Entering mini mode, changing the setting, or a new track: show, then start the countdown.
  useEffect(() => {
    if (!active) return;
    setVisible(true);
    scheduleRef.current();
    return () => window.clearTimeout(timer.current);
  }, [active, enabled, trackKey]);

  // Hover tracking.
  useEffect(() => {
    if (!active || !enabled) return;
    const onHover = (inside: boolean) => {
      if (inside === hovered.current) return;
      hovered.current = inside;
      if (inside) {
        window.clearTimeout(timer.current);
        setVisible(true);
      } else {
        scheduleRef.current();
      }
    };
    if (isTauri) {
      let alive = true;
      const id = window.setInterval(() => {
        isCursorOverWindow()
          .then((inside) => alive && onHover(inside))
          .catch(() => {});
      }, POLL_MS);
      return () => {
        alive = false;
        window.clearInterval(id);
        hovered.current = false;
      };
    }
    const enter = () => onHover(true);
    const leave = () => onHover(false);
    document.documentElement.addEventListener("pointerenter", enter);
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      document.documentElement.removeEventListener("pointerenter", enter);
      document.documentElement.removeEventListener("pointerleave", leave);
      hovered.current = false;
    };
  }, [active, enabled]);

  const shown = !active || !enabled || visible;

  // Faded out = click-through.
  useEffect(() => {
    if (!active || !isTauri) return;
    setClickThrough(!shown);
    return () => {
      setClickThrough(false);
    };
  }, [active, shown]);

  return shown;
}
