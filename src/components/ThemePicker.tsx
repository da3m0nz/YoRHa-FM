import { useI18n } from "../i18n";
import { THEMES, THEME_ORDER, palette, season, setThemeIndex, useThemeIndex } from "../themes";
import { cn } from "../cn";
import { CheckIcon } from "./Icons";
import { transitionTheme } from "../transitions";

/** The eight themes as small swatches in the current light or dark mode (RoozPod's theme picker). */
export function ThemePicker({ dark }: { dark: boolean }) {
  const { t } = useI18n();
  const index = useThemeIndex();
  const s = season();
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label={t("colorTheme")}>
        {THEME_ORDER.map((i) => {
          const th = THEMES[i];
          const p = palette(i, s, dark);
          const on = i === index;
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={on}
              title={t(th.note)}
              onClick={() => on || transitionTheme(() => setThemeIndex(i), undefined, undefined, { snapshot: false })}
              className={cn(
                "flex flex-col gap-1.5 rounded-xl border p-1.5 text-start transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-accent",
                on ? "border-accent bg-accent/10" : "border-transparent hover:bg-stone-900/5 dark:hover:bg-white/5",
              )}
            >
              <span
                className={cn("relative block h-14 overflow-hidden border", th.sharp ? "rounded-[1px]" : "rounded-[10px]")}
                style={{ background: p.paper, borderColor: p.edge }}
                aria-hidden
              >
                <i
                  className={cn("absolute inset-y-2.5 start-6 end-2.5 bottom-4 flex flex-col gap-1 border p-1.5", th.sharp ? "rounded-[1px]" : "rounded-md")}
                  style={{ background: p.surface, borderColor: p.edge }}
                >
                  <b className="block h-1 w-[70%] rounded-sm" style={{ background: p.ink }} />
                  <b className="block h-1 w-[45%] rounded-sm" style={{ background: p.muted }} />
                </i>
                <em className="absolute end-2.5 bottom-1.5 h-1.5 w-4 rounded-full" style={{ background: p.accent }} />
                <em className="absolute end-7 bottom-1.5 h-1.5 w-4 rounded-full" style={{ background: p.red }} />
              </span>
              <span className="flex min-w-0 items-center gap-1 text-xs font-medium">
                <span className="truncate">{t(th.name)}</span>
                {on && <CheckIcon width={14} height={14} className="shrink-0 text-accent" />}
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-stone-500 dark:text-stone-400">{t(THEMES[index].note)}</p>
    </div>
  );
}
