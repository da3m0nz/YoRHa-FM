import { useCallback, useRef } from "react";

/**
 * Lets an ordinary mouse wheel scroll a sideways row. Once the row reaches its end
 * in that direction, the wheel scrolls the page again. Trackpads that scroll sideways
 * on their own are left alone. Returns a ref callback for the row.
 */
export function useWheelX<T extends HTMLElement>() {
  const detach = useRef<(() => void) | null>(null);
  return useCallback((el: T | null) => {
    detach.current?.();
    detach.current = null;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 0) return;
      const rtl = getComputedStyle(el).direction === "rtl";
      // In right-to-left layouts scrollLeft runs from 0 to -max.
      const pos = rtl ? -el.scrollLeft : el.scrollLeft;
      const delta = e.deltaY * (e.deltaMode === 1 ? 32 : 1);
      if ((delta < 0 && pos <= 0) || (delta > 0 && pos >= max - 1)) return;
      e.preventDefault();
      el.scrollLeft += rtl ? -delta : delta;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    detach.current = () => el.removeEventListener("wheel", onWheel);
  }, []);
}
