import type { Station } from "../stations";

interface Props {
  station: Station | null;
  artSrc?: string;
}

/**
 * The colorful layer the glass panels blur: the current cover art, heavily
 * blurred, or soft color fields when there is no cover. Static (not animated)
 * apart from a fade when it changes.
 */
export function Backdrop({ station, artSrc }: Props) {
  const key = artSrc ?? station?.id ?? "none";
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-paper" aria-hidden>
      <div key={key} className="absolute inset-0 animate-[backdrop-in_700ms_ease-out]">
        {artSrc ? (
          <img
            src={artSrc}
            alt=""
            className="absolute -inset-[15%] size-[130%] max-w-none object-cover opacity-45 blur-[90px] saturate-150 dark:opacity-35"
          />
        ) : (
          // Soft color fields drawn as gradients: the same look as blurred circles, without a
          // full-window blur filter to repaint.
          <>
            <div
              className="absolute -top-1/4 -left-1/6 size-[70vmax] opacity-30 dark:opacity-25"
              style={{ background: `radial-gradient(closest-side, ${station?.color ?? "var(--accent)"}, transparent)` }}
            />
            <div
              className="absolute -right-1/5 -bottom-1/3 size-[60vmax] opacity-20 dark:opacity-15"
              style={{ background: "radial-gradient(closest-side, var(--accent), transparent)" }}
            />
          </>
        )}
      </div>
    </div>
  );
}
