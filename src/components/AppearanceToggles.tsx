import { useState } from "react";
import type { Lang } from "../i18n";
import { useI18n } from "../i18n";
import { cn } from "../cn";
import { transitionLanguage, transitionTheme } from "../transitions";
import { iconButton } from "./Controls";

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

function LanguageIcon({ spin }: { spin: number }) {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="transition-transform duration-500 ease-[cubic-bezier(0.4,0,0.2,1)]"
      style={{ transform: `rotate(${spin * 360}deg)` }}
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9S14.6 18.4 12 21c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z" />
    </svg>
  );
}

export function LanguageToggle({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  const { t } = useI18n();
  const [spin, setSpin] = useState(0);
  return (
    <button
      className={cn(iconButton, "w-auto gap-1.5 px-2.5")}
      aria-label={t("language")}
      title={t("language")}
      onClick={() => {
        setSpin((s) => s + 1);
        transitionLanguage(() => onChange(lang === "en" ? "fa" : "en"));
      }}
    >
      <LanguageIcon spin={spin} />
      {/* Fixed line box: Latin "EN" and Persian "فا" sit on different baselines in their fonts. */}
      <span
        className="inline-flex h-[18px] items-center text-sm leading-none font-medium"
        // "EN" in Inter (Vazirmatn's Latin letters sit high), "فا" in Vazirmatn.
        style={{ fontFamily: lang === "fa" ? '"Inter Variable", sans-serif' : '"Vazirmatn Variable", sans-serif' }}
      >
        {t("languageShort")}
      </span>
    </button>
  );
}
