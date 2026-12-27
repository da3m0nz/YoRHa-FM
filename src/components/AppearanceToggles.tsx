import { useState } from "react";
import type { Lang } from "../i18n";
import { useI18n } from "../i18n";
import { transitionLanguage, transitionTheme } from "../transitions";
import { iconButton } from "./Controls";
import { LanguagesIcon } from "./Icons";

/**
 * The light and dark switch, the same as RoozPod's (after WebPod's): a small sky where the sun
 * slides across and becomes the moon, the cloud sinks away and the stars come out.
 */
export function ThemeToggle({ dark, onChange }: { dark: boolean; onChange: (dark: boolean) => void }) {
  const { t } = useI18n();
  return (
    <button
      className={`sky me-1 ${dark ? "night" : ""}`}
      role="switch"
      aria-checked={dark}
      aria-label={t("theme_dark")}
      title={dark ? t("toLight") : t("toDark")}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        transitionTheme(() => onChange(!dark), r.left + r.width / 2, r.top + r.height / 2);
      }}
    >
      <span className="stars" aria-hidden>
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="cloud" aria-hidden />
      <span className="orb" aria-hidden>
        <i />
        <i />
      </span>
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
