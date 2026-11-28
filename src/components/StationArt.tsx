import type { Station } from "../stations";
import { cn } from "../cn";

const GLYPH_SIZE = { sm: "text-xs", md: "text-2xl", lg: "text-5xl" } as const;

interface Props {
  station: Station;
  /** Already-loaded image URL (see useArtwork). */
  src?: string;
  size?: keyof typeof GLYPH_SIZE;
  className?: string;
}

/** Cover art when available, otherwise a flat tile in the station's color. */
export function StationArt({ station, src, size = "md", className }: Props) {
  return (
    <div
      className={cn("relative shrink-0 overflow-hidden rounded-md bg-neutral-200 dark:bg-neutral-800", className)}
      style={src ? undefined : { backgroundColor: station.color }}
    >
      {src ? (
        <img src={src} alt="" draggable={false} className="size-full object-cover" />
      ) : (
        <div className="flex size-full items-center justify-center">
          <span dir="ltr" className={cn("font-semibold text-white/90", GLYPH_SIZE[size])}>
            {station.glyph}
          </span>
        </div>
      )}
    </div>
  );
}
