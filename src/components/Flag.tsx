import { cn } from "../cn";
import lionAndSun from "../assets/flags/ir-lion-and-sun.svg";

/** Flag files from the flag-icons pack; only the ones shown are loaded. */
const FLAGS = import.meta.glob<string>("/node_modules/flag-icons/flags/4x3/*.svg", { query: "?url", import: "default", eager: true });
const urlOf = (code: string) => (code === "IR" ? lionAndSun : FLAGS[`/node_modules/flag-icons/flags/4x3/${code.toLowerCase()}.svg`]);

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
    <span className={cn("inline-block shrink-0 overflow-hidden bg-stone-900/10 shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.15)] dark:bg-white/10", SIZES[size], className)} aria-hidden>
      {src && <img src={src} alt="" draggable={false} className="size-full object-cover" />}
    </span>
  );
}
