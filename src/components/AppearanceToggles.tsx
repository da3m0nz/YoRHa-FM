import { useState } from "react";
import type { Lang } from "../i18n";
import { useI18n } from "../i18n";
import { transitionLanguage, transitionTheme } from "../transitions";
import { iconButton } from "./Controls";
import { LanguagesIcon } from "./Icons";

/** Sun ⇄ moon: the rays fold away while a second circle slides in to carve a crescent. */
function SunMoon({ dark }: { dark: boolean }) {
  const ease = "transition-transform duration-500 ease-[cubic-bezier(0.4,0,0.2,1)]";
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden className="overflow-visible">
      <defs>
        <mask id="yorha-crescent">
          <rect width="24" height="24" fill="white" />
          <circle cx="27" cy="2" r="7" fill="black" className={ease} style={{ transform: dark ? "translate(-8px, 5px)" : "none" }} />
        </mask>
      </defs>
      <circle
        cx="12"
        cy="12"
        r="5"
        fill="currentColor"
        mask="url(#yorha-crescent)"
        className={ease}
        style={{ transformOrigin: "12px 12px", transform: dark ? "scale(1.6)" : "scale(1)" }}
      />
      <g
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        className="transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.4,0,0.2,1)]"
        style={{ transformOrigin: "12px 12px", transform: dark ? "rotate(-90deg) scale(0.4)" : "none", opacity: dark ? 0 : 1 }}
      >
        <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
      </g>
    </svg>
  );
}

export function ThemeToggle({ dark, onChange }: { dark: boolean; onChange: (dark: boolean) => void }) {
  const { t } = useI18n();
  const label = dark ? t("theme_light") : t("theme_dark");
  return (
    <button
      className={iconButton}
      aria-label={label}
      title={label}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        transitionTheme(() => onChange(!dark), r.left + r.width / 2, r.top + r.height / 2);
      }}
    >
      <SunMoon dark={dark} />
    </button>
  );
}

export function LanguageToggle({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  const { t } = useI18n();
  const [flip, setFlip] = useState(0);
  // Names the language you'd switch to, in that language.
  const label = t("language");
  return (
    <button
      className={iconButton}
      aria-label={label}
      title={label}
      onClick={() => {
        setFlip((f) => f + 1);
        transitionLanguage(() => onChange(lang === "en" ? "fa" : "en"));
      }}
    >
      <span
        className="inline-flex transition-transform duration-500 ease-[cubic-bezier(0.4,0,0.2,1)]"
        style={{ transform: `rotateY(${flip * 180}deg)` }}
      >
        <LanguagesIcon width={18} height={18} />
      </span>
    </button>
  );
}
