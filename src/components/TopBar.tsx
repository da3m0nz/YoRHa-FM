import type { ReactNode } from "react";
import { appWindow, isMac, isTauri } from "../platform";
import { useI18n } from "../i18n";
import { cn } from "../cn";
import { iconButton } from "./Controls";
import { CloseIcon, MaximizeIcon, MiniIcon, MinimizeIcon } from "./Icons";

interface Props {
  onToggleLang: () => void;
  onMini: () => void;
  focus?: ReactNode;
  settings?: ReactNode;
}

const winButton =
  "inline-flex h-8 w-11 items-center justify-center rounded-md text-stone-500 hover:bg-stone-900/5 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-white/10 dark:hover:text-white";

export function TopBar({ onToggleLang, onMini, focus, settings }: Props) {
  const { t, lang } = useI18n();
  const winAction = (fn: "minimize" | "toggleMaximize" | "close") => async () => {
    const w = await appWindow();
    await w?.[fn]();
  };
  return (
    <header
      className={cn("flex h-12 shrink-0 items-center justify-end gap-1 px-3", isMac && lang === "fa" && "pl-24")}
      data-tauri-drag-region
    >
      {focus}
      <button
        className="inline-flex h-8 items-center rounded-md px-2.5 text-sm text-stone-600 hover:bg-stone-900/5 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-accent dark:text-stone-300 dark:hover:bg-white/10 dark:hover:text-white"
        onClick={onToggleLang}
        title={t("language")}
        aria-label={t("language")}
      >
        {t("languageShort")}
      </button>
      <button className={iconButton} onClick={onMini} title={`${t("miniPlayer")} (Shift+M)`} aria-label={t("miniPlayer")}>
        <MiniIcon />
      </button>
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
