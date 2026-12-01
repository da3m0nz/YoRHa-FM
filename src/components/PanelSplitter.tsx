import { useRef } from "react";
import { useI18n } from "../i18n";

export const PLAYER_SCALE = { min: 0.7, max: 1.5, default: 1 };

/**
 * The handle between the player and the stations panel. Drag it (or use the
 * arrow keys) to make the player bigger or smaller; the stations take the
 * rest of the window. Double-click puts it back.
 */
export function PanelSplitter({ scale, onScale }: { scale: number; onScale: (v: number) => void }) {
  const { t } = useI18n();
  const drag = useRef<{ y: number; scale: number } | null>(null);
  const clamp = (v: number) => Math.round(Math.min(PLAYER_SCALE.max, Math.max(PLAYER_SCALE.min, v)) * 100) / 100;

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label={t("resizePlayer")}
      title={t("resizePlayer")}
      aria-valuemin={PLAYER_SCALE.min * 100}
      aria-valuemax={PLAYER_SCALE.max * 100}
      aria-valuenow={Math.round(scale * 100)}
      tabIndex={0}
      className="group relative z-10 mx-auto -my-1.5 flex h-3 w-40 shrink-0 cursor-row-resize touch-none items-center justify-center outline-none"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { y: e.clientY, scale };
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        // About 260 px of drag goes from the default to the largest size.
        onScale(clamp(drag.current.scale + (e.clientY - drag.current.y) / 520));
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onDoubleClick={() => onScale(PLAYER_SCALE.default)}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 0.1 : 0.05;
        if (e.key === "ArrowDown") onScale(clamp(scale + step));
        else if (e.key === "ArrowUp") onScale(clamp(scale - step));
        else if (e.key === "Home") onScale(PLAYER_SCALE.min);
        else if (e.key === "End") onScale(PLAYER_SCALE.max);
        else return;
        e.preventDefault();
      }}
    >
      <span className="h-1 w-10 rounded-full bg-stone-900/15 transition-[background-color,width] duration-150 ease-out group-hover:w-14 group-hover:bg-stone-900/30 group-focus-visible:w-14 group-focus-visible:bg-accent group-active:bg-accent dark:bg-white/20 dark:group-hover:bg-white/35" />
    </div>
  );
}
