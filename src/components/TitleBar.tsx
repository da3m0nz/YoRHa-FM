import { appWindow, isMac, isTauri } from "../platform";
import { useI18n } from "../i18n";
import { CloseIcon, GlobeIcon, MaximizeIcon, MiniIcon, MinimizeIcon } from "./Icons";

interface Props {
  onToggleLang: () => void;
  onMini: () => void;
}

export function TitleBar({ onToggleLang, onMini }: Props) {
  const { t } = useI18n();
  const winAction = (fn: "minimize" | "toggleMaximize" | "close") => async () => {
    const w = await appWindow();
    await w?.[fn]();
  };
  return (
    <header className={`titlebar ${isMac ? "is-mac" : ""}`} data-tauri-drag-region>
      <div className="brand" data-tauri-drag-region>
        <span className="brand-mark" aria-hidden />
        <span className="brand-name" data-tauri-drag-region>
          YoRHa<span className="brand-fm">FM</span>
        </span>
        <span className="brand-tagline" data-tauri-drag-region>
          {t("tagline")}
        </span>
      </div>
      <div className="titlebar-actions">
        <button className="chip-btn" onClick={onToggleLang} title={t("language")}>
          <GlobeIcon width={15} height={15} />
          <span>{t("language")}</span>
        </button>
        <button className="icon-btn" onClick={onMini} title={`${t("miniPlayer")} (Shift+M)`} aria-label={t("miniPlayer")}>
          <MiniIcon />
        </button>
        {isTauri && !isMac && (
          <div className="win-controls" dir="ltr">
            <button onClick={winAction("minimize")} aria-label={t("minimize")}>
              <MinimizeIcon width={14} height={14} />
            </button>
            <button onClick={winAction("toggleMaximize")} aria-label={t("maximize")}>
              <MaximizeIcon width={13} height={13} />
            </button>
            <button className="close" onClick={winAction("close")} aria-label={t("close")}>
              <CloseIcon width={14} height={14} />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
