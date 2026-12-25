import type { ReactNode } from "react";
import { appWindow, isMac, isTauri } from "../platform";
import { useI18n, type Lang } from "../i18n";
import { LanguageToggle, ThemeToggle } from "./AppearanceToggles";
import { cn } from "../cn";
import { iconButton } from "./Controls";
import { CloseIcon, MaximizeIcon, MiniIcon, MinimizeIcon } from "./Icons";
import { isEmbedded } from "../embed";

interface Props {
  lang: Lang;
  onLang: (l: Lang) => void;
  dark: boolean;
  onDark: (dark: boolean) => void;
  onMini: () => void;
  focus?: ReactNode;
  sleep?: ReactNode;
  /** The recording in progress. */
  recording?: ReactNode;
  settings?: ReactNode;
  /** A short personal hello, shown at the start of the bar. */
  greeting?: string;
  /** Plugin mode: the station navigation, in place of the sidebar. */
  nav?: ReactNode;
}

const winButton =
  "inline-flex h-8 w-11 items-center justify-center rounded-md text-stone-500 hover:bg-stone-900/5 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-white/10 dark:hover:text-white";

export function TopBar({ lang, onLang, dark, onDark, onMini, focus, sleep, recording, settings, greeting, nav }: Props) {
  const { t } = useI18n();
  const winAction = (fn: "minimize" | "toggleMaximize" | "close") => async () => {
    const w = await appWindow();
    await w?.[fn]();
  };
  return (
    <header
      className={cn("flex h-12 shrink-0 items-center justify-end gap-1.5 px-3", nav && "h-14 gap-1 ps-4", isMac && lang === "fa" && !nav && "pl-24")}
      data-tauri-drag-region
    >
      {nav}
      {!nav && greeting && (
        <span
          key={greeting}
          className="me-auto ms-1 animate-[onboard-in_600ms_ease-out] truncate font-sans text-sm text-stone-600 dark:text-stone-300"
          dir="auto"
          data-tauri-drag-region
        >
          {greeting}
        </span>
      )}
      {recording}
      {sleep}
      {focus}
      {/* As a plugin, the host app sets light or dark, and has its own mini player. */}
      {!isEmbedded && <ThemeToggle dark={dark} onChange={onDark} />}
      <LanguageToggle lang={lang} onChange={onLang} />
      {!isEmbedded && (
        <button className={iconButton} onClick={onMini} title={`${t("miniPlayer")} (Shift+M)`} aria-label={t("miniPlayer")}>
          <MiniIcon />
        </button>
      )}
      {settings}
      {isTauri && !isMac && (
        <div className="ms-2 flex" dir="ltr">
          <button className={winButton} onClick={winAction("minimize")} aria-label={t("minimize")}>
            <MinimizeIcon width={14} height={14} />
          </button>
          <button className={winButton} onClick={winAction("toggleMaximize")} aria-label={t("maximize")}>
            <MaximizeIcon width={13} height={13} />
          </button>
          <button className={cn(winButton, "hover:bg-red-600 hover:text-white dark:hover:bg-red-600")} onClick={winAction("close")} aria-label={t("close")}>
            <CloseIcon width={14} height={14} />
          </button>
        </div>
      )}
    </header>
  );
}
