import { useEffect, useState } from "react";
import { cn } from "../cn";
import { isTauri } from "../platform";

export interface ToastPayload {
  title: string;
  artist: string;
  station: string;
  art?: string;
  /** Station color, for the placeholder when there's no cover. */
  color: string;
  glyph: string;
  dark: boolean;
  /** 20–100 */
  opacity: number;
  rtl: boolean;
  /** Track (default) or a wellbeing reminder. */
  kind?: "track" | "walk" | "water" | "update";
  /** Milliseconds on screen. */
  duration?: number;
}

const WalkGlyph = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <circle cx="13" cy="4" r="1.8" />
    <path d="m9 21 2.5-6 2.5 2v4M7 12.5l2.5-4.5 4 1.5 2 3.5 2.5 1M11.5 15l1-6" />
  </svg>
);
const WaterGlyph = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" />
    <path d="M9 14.5a3 3 0 0 0 3 3" />
  </svg>
);

const UpdateGlyph = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5" />
    <path d="M5 19.5h14" />
  </svg>
);

/**
 * The track popup (its own small window in the screen corner). Minimal on
 * purpose: cover, title, artist. Click to open YoRHa FM.
 */
export function Toast() {
  const [data, setData] = useState<ToastPayload | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    document.documentElement.style.background = "transparent";
    // A dark color-scheme would paint the transparent window's corners black.
    document.documentElement.style.colorScheme = "only light";
    // Browser preview of the design: /?toast&demo (or &demo=dark).
    const demo = new URLSearchParams(window.location.search).get("demo");
    if (!isTauri && demo !== null) {
      const dark = demo === "dark";
      document.documentElement.classList.toggle("dark", dark);
      setData(
        new URLSearchParams(window.location.search).has("update")
          ? { kind: "update", title: "New Version Available", artist: "YoRHa FM 1.3.3 is ready. Click to install.", station: "", color: "", glyph: "", dark, opacity: 100, rtl: false }
          : new URLSearchParams(window.location.search).has("walk")
          ? { kind: "walk", title: "Time to Move", artist: "You've been sitting a while, Milad. Take a quick walk.", station: "", color: "", glyph: "", dark, opacity: 100, rtl: false }
          : { title: "Midnight City", artist: "M83", station: "Code Radio", color: "#3f74c9", glyph: "</>", dark, opacity: 100, rtl: false },
      );
      setShown(true);
      return;
    }
    let off: (() => void)[] = [];
    import("@tauri-apps/api/event").then(async ({ listen }) => {
      off = [
        await listen<ToastPayload>("toast-show", (e) => {
          setData(e.payload);
          document.documentElement.classList.toggle("dark", e.payload.dark);
          document.documentElement.dir = e.payload.rtl ? "rtl" : "ltr";
          setShown(false);
          requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
        }),
        await listen("toast-hide", () => setShown(false)),
      ];
    });
    return () => off.forEach((f) => f());
  }, []);

  if (!data) return null;
  return (
    <button
      onClick={() => import("@tauri-apps/api/core").then(({ invoke }) => invoke("toast_clicked", { kind: data.kind ?? "track" }))}
      className={cn(
        "flex h-dvh w-dvw cursor-default items-center gap-3 rounded-[18px] border border-[var(--glass-border)] bg-paper p-3 text-start text-ink transition-[opacity,translate] duration-300 ease-out",
        shown ? "translate-y-0" : "translate-y-1.5 opacity-0!",
      )}
      style={{ opacity: shown ? data.opacity / 100 : 0 }}
    >
      {data.kind === "walk" || data.kind === "water" || data.kind === "update" ? (
        <span className="flex size-[58px] shrink-0 items-center justify-center rounded-xl bg-[#c4623f]/15 text-[#c4623f] dark:bg-[#e0896a]/20 dark:text-[#e0896a]">
          {data.kind === "walk" ? <WalkGlyph /> : data.kind === "water" ? <WaterGlyph /> : <UpdateGlyph />}
        </span>
      ) : data.art ? (
        <img src={data.art} alt="" className="size-[58px] shrink-0 rounded-xl object-cover shadow-sm" />
      ) : (
        <span className="flex size-[58px] shrink-0 items-center justify-center rounded-xl text-lg font-bold text-white shadow-sm" style={{ background: data.color }}>
          {data.glyph}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[15px] leading-tight font-semibold" dir="auto">
          {data.title}
        </span>
        <span className={cn("text-sm text-stone-600 dark:text-stone-300", data.kind && data.kind !== "track" ? "line-clamp-2 leading-snug" : "truncate")} dir="auto">
          {data.artist}
        </span>
        {data.station && (
          <span className="mt-0.5 truncate text-xs text-stone-500 dark:text-stone-400" dir="auto">
            {data.station}
          </span>
        )}
      </span>
    </button>
  );
}
