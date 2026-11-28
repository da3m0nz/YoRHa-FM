import { flushSync } from "react-dom";

type DocWithVT = Document & {
  startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> };
};

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Switch theme with a circle of the new theme growing out of (x, y).
 * Uses the View Transitions API where the webview has it, otherwise a short
 * colour cross-fade.
 */
export function transitionTheme(apply: () => void, x?: number, y?: number) {
  const doc = document as DocWithVT;
  const root = document.documentElement;
  if (reducedMotion()) {
    flushSync(apply);
    return;
  }
  if (!doc.startViewTransition) {
    root.classList.add("theme-fade");
    flushSync(apply);
    window.setTimeout(() => root.classList.remove("theme-fade"), 600);
    return;
  }
  const cx = x ?? window.innerWidth - 40;
  const cy = y ?? 24;
  const radius = Math.hypot(Math.max(cx, window.innerWidth - cx), Math.max(cy, window.innerHeight - cy));
  root.classList.add("vt-theme");
  const vt = doc.startViewTransition(() => flushSync(apply));
  vt.ready
    .then(() =>
      root.animate(
        { clipPath: [`circle(0px at ${cx}px ${cy}px)`, `circle(${radius}px at ${cx}px ${cy}px)`] },
        { duration: 650, easing: "cubic-bezier(0.4, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" },
      ),
    )
    .catch(() => {});
  vt.finished.finally(() => root.classList.remove("vt-theme"));
}

/** Switch language with a soft cross-fade (the layout may flip between LTR and RTL). */
export function transitionLanguage(apply: () => void) {
  const doc = document as DocWithVT;
  const root = document.documentElement;
  if (reducedMotion() || !doc.startViewTransition) {
    flushSync(apply);
    return;
  }
  root.classList.add("vt-lang");
  const vt = doc.startViewTransition(() => flushSync(apply));
  vt.finished.finally(() => root.classList.remove("vt-lang"));
}
