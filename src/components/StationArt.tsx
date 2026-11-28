import { useState } from "react";
import type { Station } from "../stations";
import { cn } from "../cn";
import { StationCover } from "./StationCover";

const GLYPH_SIZE = { sm: "text-xs", md: "text-2xl", lg: "text-5xl" } as const;

interface Props {
  station: Station;
  /** Already-loaded image URL (see useArtwork). */
  src?: string;
  size?: keyof typeof GLYPH_SIZE;
  className?: string;
  /** Cover design variant (see assignCoverVariants). */
  variant?: number;
}

/** Cover art when available, otherwise a flat tile in the station's color. */
export function StationArt({ station, src, size = "md", className, variant }: Props) {
  // If the image can't load (offline, blocked), fall back to the station's own tile.
  const [failed, setFailed] = useState<string | null>(null);
  if (src && failed === src) src = undefined;
  return (
    <div
      className={cn("relative shrink-0 overflow-hidden rounded-md bg-stone-200 dark:bg-stone-800", className)}
    >
      {src ? (
        <img src={src} alt="" draggable={false} className="size-full object-cover" onError={() => setFailed(src ?? null)} />
      ) : (
        <StationCover station={station} showGlyph={size !== "sm"} variant={variant} />
      )}
    </div>
  );
}
