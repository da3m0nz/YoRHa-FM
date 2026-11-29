import { useI18n } from "../i18n";
import { cn } from "../cn";

/** The app's wordmark: "YoRHa FM", or «یورها اف‌ام» in Persian, in the display font. */
export function AppName({ className }: { className?: string }) {
  const { t, lang } = useI18n();
  return (
    <span className={cn("font-display font-medium whitespace-nowrap", className)} dir={lang === "fa" ? "rtl" : "ltr"} data-tauri-drag-region>
      {t("appNameMain")} <span className={cn("text-accent", lang === "en" && "italic")}>{t("appNameFm")}</span>
    </span>
  );
}
