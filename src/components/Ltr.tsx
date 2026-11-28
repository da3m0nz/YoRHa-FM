import type { ReactNode } from "react";
import { DirectionProvider } from "@base-ui/react/direction-provider";

/**
 * Sliders are always left-to-right (low on the left), in both languages.
 * Base UI reads direction from context, so it must be overridden here as well as in the DOM.
 */
export function Ltr({ children }: { children: ReactNode }) {
  return <DirectionProvider direction="ltr">{children}</DirectionProvider>;
}
