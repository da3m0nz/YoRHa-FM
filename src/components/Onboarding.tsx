import { useState, type ReactNode } from "react";
import { useI18n, type Lang } from "../i18n";
import type { ThemeSetting } from "../useTheme";
import { ThemePicker } from "./ThemePicker";
import type { Quality } from "../quality";
import { isTauri } from "../platform";
import { cn } from "../cn";
import { buttonPrimary, buttonSecondary } from "./AddStationDialog";
import { Segmented, StartupSettings, SwitchRow } from "./SettingsDialog";
import { AppName } from "./AppName";
import { FocusIcon, MiniIcon, RadioIcon } from "./Icons";

interface Props {
  lang: Lang;
  onLang: (l: Lang) => void;
  theme: ThemeSetting;
  onTheme: (t: ThemeSetting) => void;
  dark: boolean;
  quality: Quality;
  onQuality: (q: Quality) => void;
  discord: boolean;
  onDiscord: (v: boolean) => void;
  miniAutoHide: boolean;
  onMiniAutoHide: (v: boolean) => void;
  name: string;
  onName: (v: string) => void;
  onDone: () => void;
}

function Feature({ icon, title, body }: { icon: ReactNode; title: string; body: string }) {
  return (
    <li className="flex items-start gap-4">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">{icon}</span>
      <span className="flex flex-col gap-0.5">
        <span className="text-[15px] font-semibold">{title}</span>
        <span className="text-sm text-pretty text-stone-600 dark:text-stone-400">{body}</span>
      </span>
    </li>
  );
}

/**
 * First launch: an Apple-style welcome, then the few settings worth choosing
 * up front. Shown once; everything here is also in Settings.
 */
export function Onboarding(p: Props) {
  const { t } = useI18n();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const row = "flex items-center justify-between gap-4";

  return (
    <div className="fixed inset-0 z-70 flex items-center justify-center bg-stone-900/20 p-6 backdrop-blur-md dark:bg-black/40" data-tauri-drag-region>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
        className="glass-thin relative flex max-h-full w-[36rem] max-w-full flex-col overflow-hidden rounded-3xl text-ink shadow-2xl"
      >
        <div key={step} className="animate-[onboard-in_420ms_cubic-bezier(0.2,0.8,0.2,1)] overflow-y-auto px-10 pt-10 pb-6">
          {step === 0 ? (
            <div className="flex flex-col items-center text-center">
              <img src={import.meta.env.BASE_URL + "icon.svg"} alt="" className="size-24 drop-shadow-xl" draggable={false} />
              <h1 id="onboarding-title" className="mt-5 font-display text-4xl font-medium text-balance">
                {t("welcomeTitle")}
              </h1>
              <p className="mt-2 max-w-sm text-[15px] text-pretty text-stone-600 dark:text-stone-400">{t("welcomeBody")}</p>
              <ul className="mt-8 flex w-full flex-col gap-5 text-start">
                <Feature icon={<RadioIcon width={22} height={22} />} title={t("feat1Title")} body={t("feat1Body")} />
                <Feature icon={<FocusIcon width={22} height={22} />} title={t("feat2Title")} body={t("feat2Body")} />
                <Feature icon={<MiniIcon width={22} height={22} />} title={t("feat3Title")} body={t("feat3Body")} />
              </ul>
            </div>
          ) : step === 1 ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <h1 id="onboarding-title" className="font-display text-3xl font-medium text-balance">
                {t("nameTitle")}
              </h1>
              <p className="max-w-sm text-sm text-pretty text-stone-600 dark:text-stone-400">{t("nameBody")}</p>
              <input
                autoFocus
                value={p.name}
                onChange={(e) => p.onName(e.target.value.slice(0, 40))}
                onKeyDown={(e) => e.key === "Enter" && setStep(2)}
                placeholder={t("namePlaceholder")}
                dir="auto"
                className="mt-4 h-12 w-72 max-w-full rounded-xl bg-white/70 px-4 text-center text-lg shadow-inner shadow-stone-900/5 outline-none placeholder:text-stone-500 dark:placeholder:text-stone-400 focus:outline-2 focus:outline-accent dark:bg-white/10"
              />
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="text-center">
                <h1 id="onboarding-title" className="font-display text-3xl font-medium text-balance">
                  {t("setupTitle")}
                </h1>
                <p className="mx-auto mt-2 max-w-sm text-sm text-pretty text-stone-600 dark:text-stone-400">{t("setupBody")}</p>
              </div>
              <section className="flex flex-col gap-3 rounded-xl bg-white/50 p-4 dark:bg-white/5">
                <div className={row}>
                  <span className="shrink-0 text-sm font-semibold whitespace-nowrap">{t("languageLabel")}</span>
                  <Segmented label={t("languageLabel")} value={p.lang} onChange={p.onLang} options={[["en", "English"], ["fa", "فارسی"]]} />
                </div>
                <div className={row}>
                  <span className="shrink-0 text-sm font-semibold whitespace-nowrap">{t("themeLabel")}</span>
                  <Segmented
                    label={t("themeLabel")}
                    value={p.theme}
                    onChange={p.onTheme}
                    options={[
                      ["system", t("theme_system")],
                      ["light", t("theme_light")],
                      ["dark", t("theme_dark")],
                    ]}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <span className="text-sm font-semibold">{t("colorTheme")}</span>
                  <ThemePicker dark={p.dark} />
                </div>
                <div className={row}>
                  <span className="shrink-0 text-sm font-semibold whitespace-nowrap">{t("quality")}</span>
                  <Segmented
                    label={t("quality")}
                    value={p.quality}
                    onChange={p.onQuality}
                    options={[
                      ["high", t("quality_high")],
                      ["standard", t("quality_standard")],
                      ["saver", t("quality_saver")],
                    ]}
                  />
                </div>
              </section>
              <StartupSettings />
              <section className="flex flex-col gap-4 rounded-xl bg-white/50 p-4 dark:bg-white/5">
                <SwitchRow title={t("miniAutoHide")} body={t("miniAutoHideBody")} checked={p.miniAutoHide} onChange={p.onMiniAutoHide} />
                <SwitchRow title={t("discordTitle")} body={isTauri ? t("discordBody") : t("desktopOnly")} checked={p.discord} onChange={p.onDiscord} disabled={!isTauri} />
              </section>
            </div>
          )}
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-stone-900/10 px-10 py-5 dark:border-white/10">
          <div className="flex items-center gap-1.5" aria-hidden>
            {[0, 1, 2].map((i) => (
              <span key={i} className={cn("size-1.5 rounded-full transition-[background-color,scale] duration-200 ease-out", i === step ? "scale-150 bg-accent" : "bg-stone-900/20 dark:bg-white/25")} />
            ))}
          </div>
          {step === 0 ? (
            <div className="flex items-center gap-3">
              <AppName className="text-sm text-stone-500 dark:text-stone-400" />
              <button className={buttonPrimary + " min-w-28"} onClick={() => setStep(1)} autoFocus>
                {t("continue")}
              </button>
            </div>
          ) : step === 1 ? (
            <div className="flex items-center gap-2">
              <button className={buttonSecondary} onClick={() => setStep(0)}>
                {t("back")}
              </button>
              <button className={buttonPrimary + " min-w-28"} onClick={() => setStep(2)}>
                {p.name.trim() ? t("continue") : t("skip")}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button className={buttonSecondary} onClick={() => setStep(1)}>
                {t("back")}
              </button>
              <button className={buttonPrimary + " min-w-28"} onClick={p.onDone} autoFocus>
                {t("getStarted")}
              </button>
            </div>
          )}
        </footer>
      </div>
    </div>
  );
}
