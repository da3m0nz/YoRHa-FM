import { cn } from "../cn";
import lionAndSun from "../assets/flags/ir-lion-and-sun.svg";

/** Flag files from the flag-icons pack; only the ones shown are loaded. */
const FLAGS = import.meta.glob<string>("/node_modules/flag-icons/flags/4x3/*.svg", { query: "?url", import: "default", eager: true });
const urlOf = (code: string) => (code === "IR" ? lionAndSun : FLAGS[`/node_modules/flag-icons/flags/4x3/${code.toLowerCase()}.svg`]);

/**
 * Small versions drawn on a 20 × 15 pixel grid, so every stripe lands on whole
 * pixels: the full flags turn to mush at this size (13 stripes and 50 stars in
 * 15 pixels; the Lion and Sun in 5).
 */
const MINI: Record<string, React.ReactNode> = {
  US: (
    <>
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x="0" y={i * 3} width="20" height="3" fill={i % 2 ? "#FFFFFF" : "#B22234"} />
      ))}
      <rect x="0" y="0" width="9" height="9" fill="#3C3B6E" />
      {[[2, 2], [6, 2], [4, 4], [2, 6], [6, 6]].map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#FFFFFF" />
      ))}
    </>
  ),
  // The Lion and Sun, reduced to its sun.
  IR: (
    <>
      <rect x="0" y="0" width="20" height="5" fill="#239F40" />
      <rect x="0" y="5" width="20" height="5" fill="#FFFFFF" />
      <rect x="0" y="10" width="20" height="5" fill="#DA0000" />
      <circle cx="10" cy="7.5" r="2" fill="#E9A93A" />
    </>
  ),
};

const SIZES = {
  /** 20 × 15: lists, menus, the sidebar. */
  md: "h-[15px] w-[20px] rounded-[2px]",
  /** 32 × 24: shelves and headers. */
  lg: "h-[24px] w-[32px] rounded-[4px]",
};

/** A country's flag (Iran: the Lion and Sun), 4:3 at whole-pixel sizes. */
export function Flag({ code, size = "md", className }: { code: string; size?: keyof typeof SIZES; className?: string }) {
  const c = code.toUpperCase();
  const mini = size === "md" ? MINI[c] : undefined;
  const src = mini ? undefined : urlOf(c);
  return (
    <span className={cn("inline-block shrink-0 overflow-hidden bg-stone-900/10 shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.15)] dark:bg-white/10", SIZES[size], className)} aria-hidden>
      {mini ? (
        <svg viewBox="0 0 20 15" width="20" height="15" shapeRendering="crispEdges" className="block size-full">
          {mini}
        </svg>
      ) : (
        src && <img src={src} alt="" draggable={false} className="size-full object-cover" />
      )}
    </span>
  );
}
