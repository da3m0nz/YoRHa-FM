import { cn } from "../cn";
import lionAndSun from "../assets/flags/ir-lion-and-sun.svg";

/** Flag files from the flag-icons pack; only the ones shown are loaded. */
const FLAGS = import.meta.glob<string>("/node_modules/flag-icons/flags/4x3/*.svg", { query: "?url", import: "default", eager: true });
const urlOf = (code: string) => (code === "IR" ? lionAndSun : FLAGS[`/node_modules/flag-icons/flags/4x3/${code.toLowerCase()}.svg`]);

/** A country's flag (Iran: the Lion and Sun). 4:3, softly rounded. */
export function Flag({ code, className }: { code: string; className?: string }) {
  const src = urlOf(code.toUpperCase());
  return (
    <span className={cn("inline-block aspect-[4/3] w-[22px] shrink-0 overflow-hidden rounded-[3px] bg-stone-900/10 shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.15)] dark:bg-white/10", className)} aria-hidden>
      {src && <img src={src} alt="" draggable={false} className="size-full object-cover" />}
    </span>
  );
}
