import { cn } from "../cn";
import lionAndSun from "../assets/flags/ir-lion-and-sun.svg";
import world from "../assets/flags/world.svg";

/** Flag files from the flag-icons pack; only the ones shown are loaded. */
const FLAGS = import.meta.glob<string>("/node_modules/flag-icons/flags/4x3/*.svg", { query: "?url", import: "default", eager: true });
const urlOf = (code: string) => (code === "IR" ? lionAndSun : code === "WORLD" ? world : FLAGS[`/node_modules/flag-icons/flags/4x3/${code.toLowerCase()}.svg`]);

const SIZES = {
  /** 24 × 18: lists, menus, the sidebar. Smaller than this, the Lion and Sun and the stars blur away. */
  md: "h-[18px] w-[24px] rounded-[3px]",
  /** 32 × 24: shelves and headers. */
  lg: "h-[24px] w-[32px] rounded-[4px]",
};

/** A country's flag (Iran: the Lion and Sun), 4:3 at whole-pixel sizes. */
export function Flag({ code, size = "md", className }: { code: string; size?: keyof typeof SIZES; className?: string }) {
  const c = code.toUpperCase();
  const src = urlOf(c);
  return (
    // The flag is the box's own background: an <img> clipped inside a tinted box left a light rim at the edges.
    <span
      className={cn("inline-block shrink-0 bg-cover bg-center bg-no-repeat", SIZES[size], className)}
      style={src ? { backgroundImage: `url("${src}")` } : undefined}
      aria-hidden
    />
  );
}
