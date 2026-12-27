import { cn } from "../cn";
import { useEffect, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Switch } from "@base-ui/react/switch";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { Slider } from "@base-ui/react/slider";
import { Ltr } from "./Ltr";
import { MINI_OPACITY_MIN } from "../platform";
import { Toggle } from "@base-ui/react/toggle";
import type { ThemeSetting } from "../useTheme";
import { ThemePicker } from "./ThemePicker";
import type { Lang } from "../i18n";
import { useI18n } from "../i18n";
import { isTauri, openExternal } from "../platform";
import { lastfmApi, type LastfmInfo } from "../useIntegrations";
import { SoundSettingsSection } from "./SoundSettings";
import { SpotifyControls } from "./SpotifyControls";
import { ScheduleSettings } from "./ScheduleSettings";
import type { Schedule } from "../useSchedules";
import type { Station } from "../stations";
import type { SoundSettings } from "../sound";
import { buttonDanger, buttonPrimary, buttonSecondary, dialogBackdrop, dialogPopup } from "./AddStationDialog";
import { iconButton } from "./Controls";
import { GearIcon } from "./Icons";
import { AppName } from "./AppName";
import { ShortcutSettings } from "./ShortcutSettings";
import type { ShortcutMap } from "../shortcuts";
import type { ReminderSetting } from "../useReminders";
import type { Quality } from "../quality";
import { checkForUpdate, getUpdateState, onUpdateState, type UpdateState } from "../updater";
import { exportBackup, importBackup, resetAppData } from "../backup";
import { reveal } from "../recorder";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { dialogBackdrop as alertBackdrop } from "./AddStationDialog";

interface Props {
  spotify: boolean;
  onSpotify: (v: boolean) => void;
  schedules: Schedule[];
  onSchedules: (s: Schedule[]) => void;
  scheduleStations: Station[];
  sound: SoundSettings;
  onSound: (s: SoundSettings) => void;
  theme: ThemeSetting;
  onTheme: (t: ThemeSetting) => void;
  dark: boolean;
  lang: Lang;
  onLang: (l: Lang) => void;
  miniAutoHide: boolean;
  onMiniAutoHide: (v: boolean) => void;
  miniOpacity: number;
  onMiniOpacity: (v: number) => void;
  quality: Quality;
  onQuality: (q: Quality) => void;
  hiddenCount: number;
  onRestoreHidden: () => void;
  discord: boolean;
  onDiscord: (v: boolean) => void;
  lastfm: boolean;
  onLastfm: (v: boolean) => void;
  lastfmLove: boolean;
  onLastfmLove: (v: boolean) => void;
  toast: boolean;
  onToast: (v: boolean) => void;
  toastOpacity: number;
  onToastOpacity: (v: number) => void;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  shortcuts: ShortcutMap;
  onShortcuts: (m: Partial<ShortcutMap>) => void;
  userName: string;
  onUserName: (v: string) => void;
  greeting: boolean;
  onGreeting: (v: boolean) => void;
  walk: ReminderSetting;
  onWalk: (v: ReminderSetting) => void;
  water: ReminderSetting;
  onWater: (v: ReminderSetting) => void;
  remindOnlyPlaying: boolean;
  onRemindOnlyPlaying: (v: boolean) => void;
}

const switchRoot =
  "relative flex h-6 w-10 shrink-0 rounded-full bg-stone-900/20 p-0.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent data-checked:bg-accent dark:bg-white/20";
const switchThumb = "size-5 rounded-full bg-white shadow-sm transition-transform duration-150 ease-out data-checked:translate-x-4 rtl:data-checked:-translate-x-4";

function Section({ id, title, body, action, children }: { id?: string; title: string; body: string; action?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section id={id} className="flex scroll-m-4 flex-col gap-2 rounded-xl bg-white/50 p-4 dark:bg-white/5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold">{title}</h3>
          <p className="text-sm text-pretty text-stone-600 dark:text-stone-400">{body}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function LastfmControls({ enabled, onEnabled }: { enabled: boolean; onEnabled: (v: boolean) => void }) {
  const { t } = useI18n();
  const [info, setInfo] = useState<LastfmInfo | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    lastfmApi
      .info()
      .then((i) => setInfo(i ?? null))
      .catch((e) => setLoadError(String(e)));
  }, []);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  if (!isTauri) return <p className="text-sm text-stone-500">{t("desktopOnly")}</p>;
  if (loadError)
    return (
      <p className="text-sm text-red-600 dark:text-red-400" role="alert">
        {t("lastfmError")} {loadError}
      </p>
    );
  if (!info) return null;
  if (!info.available) return <p className="text-sm text-stone-500 dark:text-stone-400">{t("lastfmUnavailable")}</p>;

  return (
    <div className="flex flex-col gap-3">
      {info.user ? (
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm">
            {t("lastfmConnected")} <strong className="font-semibold">{info.user}</strong>
          </span>
          <div className="flex items-center gap-3">
            <Switch.Root checked={enabled} onCheckedChange={onEnabled} className={switchRoot} aria-label={t("lastfmTitle")}>
              <Switch.Thumb className={switchThumb} />
            </Switch.Root>
            <button
              className={buttonSecondary}
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await lastfmApi.logout();
                  setInfo({ ...info, user: null });
                })
              }
            >
              {t("lastfmDisconnect")}
            </button>
          </div>
        </div>
      ) : pending ? (
        <div className="flex flex-col items-start gap-2">
          <p className="text-sm">{t("lastfmStep2")}</p>
          <button
            className={buttonPrimary}
            disabled={busy}
            onClick={() =>
              run(async () => {
                const user = await lastfmApi.completeAuth();
                setInfo({ ...info, user: user ?? null });
                setPending(false);
                onEnabled(true);
              })
            }
          >
            {t("lastfmFinish")}
          </button>
        </div>
      ) : (
        <button
          className={buttonPrimary + " self-start"}
          disabled={busy}
          onClick={() =>
            run(async () => {
              const url = await lastfmApi.beginAuth();
              if (url) await openExternal(url);
              setPending(true);
            })
          }
        >
          {t("lastfmConnect")}
        </button>
      )}
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function DiscordStatus() {
  const { t } = useI18n();
  const [status, setStatus] = useState<string | null>(null);
  useEffect(() => {
    if (!isTauri) return;
    let alive = true;
    const poll = () =>
      import("@tauri-apps/api/core")
        .then(({ invoke }) => invoke<string>("discord_status"))
        .then((s) => alive && setStatus(s))
        .catch(() => {});
    poll();
    const id = window.setInterval(poll, 2000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);
  if (!status) return null;
  const [text, tone] =
    status === "showing"
      ? [t("discordShowing"), "text-emerald-700 dark:text-emerald-400"]
      : status === "idle" || status === "cleared"
        ? [t("discordIdle"), "text-stone-500 dark:text-stone-400"]
        : status.startsWith("not connected")
          ? [t("discordNotFound"), "text-amber-700 dark:text-amber-400"]
          : [`${t("discordProblem")} ${status}`, "text-red-600 dark:text-red-400"];
  return (
    <p className={`text-sm ${tone}`} role="status" title={status}>
      {text}
    </p>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <ToggleGroup
      aria-label={label}
      value={[value]}
      onValueChange={(v) => v[0] && onChange(v[0] as T)}
      className="grid auto-cols-fr grid-flow-col gap-1 rounded-lg bg-stone-900/5 p-1 dark:bg-white/10"
    >
      {options.map(([v, text]) => (
        <Toggle
          key={v}
          value={v}
          className="h-8 rounded-md px-3 text-sm whitespace-nowrap text-stone-600 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-accent data-pressed:bg-white data-pressed:font-medium data-pressed:text-stone-900 data-pressed:shadow-sm dark:text-stone-300 dark:hover:text-white dark:data-pressed:bg-white/15 dark:data-pressed:text-white"
        >
          {text}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}

export function StartupSettings() {
  const { t } = useI18n();
  const [login, setLogin] = useState(false);
  const [minimized, setMinimized] = useState(true);
  useEffect(() => {
    if (!isTauri) return;
    import("@tauri-apps/plugin-autostart").then(({ isEnabled }) => isEnabled().then(setLogin)).catch(() => {});
    import("@tauri-apps/api/core").then(({ invoke }) => invoke<boolean>("get_start_minimized").then(setMinimized)).catch(() => {});
  }, []);
  const changeLogin = async (v: boolean) => {
    setLogin(v);
    try {
      const m = await import("@tauri-apps/plugin-autostart");
      await (v ? m.enable() : m.disable());
      setLogin(await m.isEnabled());
    } catch {
      setLogin(!v);
    }
  };
  const changeMinimized = async (v: boolean) => {
    setMinimized(v);
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("set_start_minimized", { enabled: v }).catch(() => setMinimized(!v));
  };
  return (
    <section className="flex flex-col gap-4 rounded-xl bg-white/50 p-4 dark:bg-white/5">
      <SwitchRow title={t("launchAtLogin")} body={isTauri ? t("launchAtLoginBody") : t("desktopOnly")} checked={login} onChange={changeLogin} disabled={!isTauri} />
      <SwitchRow title={t("startMinimized")} body={t("startMinimizedBody")} checked={minimized} onChange={changeMinimized} disabled={!isTauri || !login} />
    </section>
  );
}

export function SwitchRow({ title, body, checked, onChange, disabled }: { title: string; body: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className={`flex items-start justify-between gap-4 ${disabled ? "opacity-60" : ""}`}>
      <div className="flex flex-col gap-1">
        <span className="text-sm font-semibold">{title}</span>
        <p className="text-sm text-pretty text-stone-600 dark:text-stone-400">{body}</p>
      </div>
      <Switch.Root checked={checked} onCheckedChange={onChange} disabled={disabled} className={switchRoot} aria-label={title}>
        <Switch.Thumb className={switchThumb} />
      </Switch.Root>
    </div>
  );
}

function UpdateSettings() {
  const { t, num } = useI18n();
  const [st, setSt] = useState<UpdateState>(getUpdateState);
  useEffect(() => onUpdateState(setSt), []);
  const busy = st.kind === "checking" || st.kind === "installing";
  const status =
    st.kind === "checking"
      ? t("checkingUpdates")
      : st.kind === "none"
        ? t("upToDate")
        : st.kind === "available"
          ? t("updateAvailable").replace("{v}", num(st.version))
          : st.kind === "installing"
            ? t("installingUpdate")
            : st.kind === "error"
              ? t("updateFailed")
              : null;
  return (
    <Section
      id="settings-updates"
      title={t("updates")}
      body={isTauri ? t("updatesBody") : t("desktopOnly")}
      action={
        st.kind === "available" ? (
          <button
            className={buttonPrimary + " shrink-0 whitespace-nowrap"}
            onClick={() => (st.install ? st.install() : openExternal(st.url))}
          >
            {t("installUpdate")}
          </button>
        ) : (
          <button className={buttonSecondary + " shrink-0 whitespace-nowrap"} disabled={!isTauri || busy} onClick={() => checkForUpdate()}>
            {t("checkUpdates")}
          </button>
        )
      }
    >
      {status && (
        <p className={`text-sm ${st.kind === "error" ? "text-red-600 dark:text-red-400" : st.kind === "available" ? "text-accent" : "text-stone-500 dark:text-stone-400"}`} role="status">
          {status}
        </p>
      )}
    </Section>
  );
}

function BackupSettings() {
  const { t } = useI18n();
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const run = async (fn: () => Promise<boolean>, ok: string) => {
    setMsg(null);
    try {
      if (await fn()) {
        setMsg({ text: ok });
        return true;
      }
    } catch {
      setMsg({ text: t("backupInvalid"), error: true });
    }
    return false;
  };
  return (
    <Section title={t("backup")} body={t("backupBody")}>
      <div className="flex items-center gap-2">
        <button className={buttonSecondary} onClick={() => run(exportBackup, t("backupSaved"))}>
          {t("exportBackup")}
        </button>
        <button
          className={buttonSecondary}
          onClick={async () => {
            if (await run(importBackup, t("backupRestored"))) window.setTimeout(() => window.location.reload(), 700);
          }}
        >
          {t("importBackup")}
        </button>
        {msg && (
          <span className={`ms-2 text-sm ${msg.error ? "text-red-600 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400"}`} role="status">
            {msg.text}
          </span>
        )}
      </div>
    </Section>
  );
}

function ResetSettings() {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  return (
    <Section
      title={t("resetApp")}
      body={t("resetAppBody")}
      action={
        <AlertDialog.Root>
          <AlertDialog.Trigger className={buttonSecondary + " shrink-0 whitespace-nowrap text-red-600 dark:text-red-400"}>{t("resetAppButton")}</AlertDialog.Trigger>
          <AlertDialog.Portal>
            <AlertDialog.Backdrop className={cn(alertBackdrop, "z-60")} />
            <AlertDialog.Popup className={cn(dialogPopup, "z-61")}>
              <div className="flex flex-col gap-1">
                <AlertDialog.Title className="font-display text-2xl font-medium">{t("resetAppConfirm")}</AlertDialog.Title>
                <AlertDialog.Description className="text-sm text-pretty text-stone-600 dark:text-stone-400">{t("resetAppConfirmBody")}</AlertDialog.Description>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <AlertDialog.Close className={buttonSecondary}>{t("cancel")}</AlertDialog.Close>
                <button
                  disabled={busy}
                  className={buttonDanger}
                  onClick={() => {
                    setBusy(true);
                    void resetAppData();
                  }}
                >
                  {t("resetAppButton")}
                </button>
              </div>
            </AlertDialog.Popup>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      }
    />
  );
}

/** "Remove YoRHa FM", as in every YoRHa Software app: Windows opens the uninstaller (it asks
 * about settings), macOS removes the app after asking for the password, Linux shows the command. */
function RemoveApp() {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [deleteData, setDeleteData] = useState(false);
  const [failed, setFailed] = useState(false);
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const os = /Windows/i.test(ua) ? "windows" : /Mac/i.test(ua) ? "mac" : "linux";
  const body = os === "windows" ? t("removeAppBodyWindows") : os === "mac" ? t("removeAppBodyMac") : t("removeAppBodyLinux");
  const command = "sudo apt remove yorha-fm";
  return (
    <Section
      title={t("removeApp")}
      body={body}
      action={
        <AlertDialog.Root onOpenChange={() => setFailed(false)}>
          <AlertDialog.Trigger className={buttonSecondary + " shrink-0 whitespace-nowrap text-red-600 dark:text-red-400"}>{t("removeAppButton")}</AlertDialog.Trigger>
          <AlertDialog.Portal>
            <AlertDialog.Backdrop className={cn(alertBackdrop, "z-60")} />
            <AlertDialog.Popup className={cn(dialogPopup, "z-61")}>
              <div className="flex flex-col gap-1">
                <AlertDialog.Title className="font-display text-2xl font-medium">{t("removeAppConfirm")}</AlertDialog.Title>
                <AlertDialog.Description className="text-sm text-pretty text-stone-600 dark:text-stone-400">
                  {os === "linux" ? t("removeAppLinuxBody") : t("removeAppConfirmBody")}
                </AlertDialog.Description>
              </div>
              {os === "linux" && (
                <Ltr>
                  <code className="block rounded-lg bg-black/5 px-3 py-2 text-sm select-all dark:bg-white/10">{command}</code>
                </Ltr>
              )}
              {os === "mac" && (
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-0.5" checked={deleteData} onChange={(e) => setDeleteData(e.target.checked)} />
                  <span>{t("removeAppData")}</span>
                </label>
              )}
              {failed && <p className="text-sm text-red-700 dark:text-red-400">{t("removeAppFailed")}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <AlertDialog.Close className={buttonSecondary}>{t("cancel")}</AlertDialog.Close>
                {os === "linux" ? (
                  <button className={buttonPrimary} onClick={() => void navigator.clipboard.writeText(command)}>
                    {t("copy")}
                  </button>
                ) : (
                  <button
                    disabled={busy}
                    className={buttonDanger}
                    onClick={async () => {
                      setBusy(true);
                      setFailed(false);
                      try {
                        const { invoke } = await import("@tauri-apps/api/core");
                        await invoke("remove_app", { deleteData });
                      } catch (e) {
                        if (String(e) !== "cancelled") setFailed(true);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    {t("removeAppButton")}
                  </button>
                )}
              </div>
            </AlertDialog.Popup>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      }
    />
  );
}

const REMINDER_MINUTES = [20, 30, 45, 50, 60, 90, 120];

function ReminderRow({ title, body, value, onChange }: { title: string; body: string; value: ReminderSetting; onChange: (v: ReminderSetting) => void }) {
  const { t, num } = useI18n();
  return (
    <div className="flex flex-col gap-2">
      <SwitchRow title={title} body={body} checked={value.on} onChange={(on) => onChange({ ...value, on })} disabled={!isTauri} />
      {value.on && (
        <div className="flex items-center gap-2 text-sm">
          <span className="text-stone-600 dark:text-stone-400">{t("every")}</span>
          <select
            value={value.every}
            onChange={(e) => onChange({ ...value, every: Number(e.target.value) })}
            className="h-8 rounded-lg bg-white/70 px-2 text-sm outline-none focus:outline-2 focus:outline-accent dark:bg-white/10"
          >
            {REMINDER_MINUTES.map((m) => (
              <option key={m} value={m}>
                {num(m)} {t("minutesShort")}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}

/** 20–100% in steps of 10 (mini player, track popup). */
function OpacityRow({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const { t, num, lang } = useI18n();
  const pct = (v: number) => `${num(v)}${lang === "fa" ? "٪" : "%"}`;
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-sm font-semibold">{t("miniOpacity")}</span>
      <div className="flex items-center gap-3">
        <Ltr>
          <Slider.Root value={value} onValueChange={(v) => onChange(v as number)} min={MINI_OPACITY_MIN} max={100} step={10} className="w-44" dir="ltr">
            <Slider.Control className="flex w-full touch-none items-center py-2.5 select-none">
              <Slider.Track className="h-1 w-full rounded-full bg-stone-900/15 select-none dark:bg-white/20">
                <Slider.Indicator className="rounded-full bg-accent select-none" />
                <Slider.Thumb
                  aria-label={t("miniOpacity")}
                  getAriaValueText={(_f, v) => pct(v)}
                  className="size-4 rounded-full bg-white shadow-md ring-1 ring-black/10 select-none has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
                />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </Ltr>
        <span className="w-10 text-end text-sm tabular-nums">{pct(value)}</span>
      </div>
    </div>
  );
}

export function SettingsDialog({
  spotify,
  onSpotify,
  schedules,
  onSchedules,
  scheduleStations,
  sound,
  onSound,
  theme,
  onTheme,
  dark,
  lang,
  onLang,
  miniAutoHide,
  onMiniAutoHide,
  miniOpacity,
  onMiniOpacity,
  quality,
  onQuality,
  hiddenCount,
  onRestoreHidden,
  discord,
  onDiscord,
  lastfm,
  onLastfm,
  lastfmLove,
  onLastfmLove,
  toast,
  onToast,
  toastOpacity,
  onToastOpacity,
  open,
  onOpenChange,
  shortcuts: shortcutMap,
  onShortcuts,
  userName,
  onUserName,
  greeting,
  onGreeting,
  walk,
  onWalk,
  water,
  onWater,
  remindOnlyPlaying,
  onRemindOnlyPlaying,
}: Props) {
  const { t, num } = useI18n();
  const [update, setUpdate] = useState<UpdateState>(getUpdateState);
  useEffect(() => onUpdateState(setUpdate), []);
  const hasUpdate = update.kind === "available";
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger
        className={iconButton + " relative"}
        aria-label={hasUpdate ? `${t("settings")} · ${t("updateAvailable").replace("{v}", num(update.version))}` : t("settings")}
        title={hasUpdate ? t("updateAvailable").replace("{v}", num(update.version)) : t("settings")}
      >
        <GearIcon />
        {hasUpdate && <span className="absolute top-1 end-1 size-2 rounded-full bg-accent ring-2 ring-paper" aria-hidden />}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className={dialogBackdrop} />
        <Dialog.Popup className={dialogPopup + " max-h-[calc(100dvh-3rem)] w-[30rem] overflow-y-auto"}>
          <Dialog.Title className="font-display text-2xl font-medium">{t("settings")}</Dialog.Title>
          <h2 className="text-xs font-semibold text-stone-500 dark:text-stone-400">{t("profile")}</h2>
          <section className="flex flex-col gap-4 rounded-xl bg-white/50 p-4 dark:bg-white/5">
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm font-semibold">{t("yourName")}</span>
              <input
                value={userName}
                onChange={(e) => onUserName(e.target.value.slice(0, 40))}
                placeholder={t("namePlaceholder")}
                dir="auto"
                className="h-9 w-48 rounded-lg bg-white/70 px-3 text-sm shadow-inner shadow-stone-900/5 outline-none placeholder:text-stone-500 dark:placeholder:text-stone-400 focus:outline-2 focus:outline-accent dark:bg-white/10"
              />
            </div>
            <SwitchRow title={t("showGreeting")} body={t("showGreetingBody")} checked={greeting} onChange={onGreeting} disabled={!userName.trim()} />
          </section>
          <h2 className="pt-2 text-xs font-semibold text-stone-500 dark:text-stone-400">{t("appearance")}</h2>
          <section className="flex flex-col gap-3 rounded-xl bg-white/50 p-4 dark:bg-white/5">
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm font-semibold">{t("themeLabel")}</span>
              <Segmented
                label={t("themeLabel")}
                value={theme}
                onChange={onTheme}
                options={[
                  ["system", t("theme_system")],
                  ["light", t("theme_light")],
                  ["dark", t("theme_dark")],
                ]}
              />
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-semibold">{t("colorTheme")}</span>
              <ThemePicker dark={dark} />
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm font-semibold">{t("languageLabel")}</span>
              <Segmented
                label={t("languageLabel")}
                value={lang}
                onChange={onLang}
                options={[
                  ["en", "English"],
                  ["fa", "فارسی"],
                ]}
              />
            </div>
          </section>
          <Section
            title={t("quality")}
            body={t("qualityBody")}
          >
            <Segmented
              label={t("quality")}
              value={quality}
              onChange={onQuality}
              options={[
                ["high", t("quality_high")],
                ["standard", t("quality_standard")],
                ["saver", t("quality_saver")],
              ]}
            />
          </Section>
          <h2 className="pt-2 text-xs font-semibold text-stone-500 dark:text-stone-400">{t("soundTitle")}</h2>
          <SoundSettingsSection value={sound} onChange={onSound} />
          <h2 className="pt-2 text-xs font-semibold text-stone-500 dark:text-stone-400">{t("alarmTitle")}</h2>
          <ScheduleSettings value={schedules} onChange={onSchedules} stations={scheduleStations} />
          <h2 className="pt-2 text-xs font-semibold text-stone-500 dark:text-stone-400">{t("miniPlayerSettings")}</h2>
          <section className="flex flex-col gap-4 rounded-xl bg-white/50 p-4 dark:bg-white/5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-sm font-semibold">{t("miniAutoHide")}</span>
                <p className="text-sm text-pretty text-stone-600 dark:text-stone-400">{t("miniAutoHideBody")}</p>
              </div>
              <Switch.Root checked={miniAutoHide} onCheckedChange={onMiniAutoHide} className={switchRoot} aria-label={t("miniAutoHide")}>
                <Switch.Thumb className={switchThumb} />
              </Switch.Root>
            </div>
            <OpacityRow value={miniOpacity} onChange={onMiniOpacity} />
          </section>
          <h2 className="pt-2 text-xs font-semibold text-stone-500 dark:text-stone-400">{t("toastTitle")}</h2>
          <section className="flex flex-col gap-4 rounded-xl bg-white/50 p-4 dark:bg-white/5">
            <SwitchRow title={t("toastSwitch")} body={isTauri ? t("toastBody") : t("desktopOnly")} checked={toast} onChange={onToast} disabled={!isTauri} />
            {toast && <OpacityRow value={toastOpacity} onChange={onToastOpacity} />}
          </section>
          <h2 className="pt-2 text-xs font-semibold text-stone-500 dark:text-stone-400">{t("wellbeing")}</h2>
          <section className="flex flex-col gap-4 rounded-xl bg-white/50 p-4 dark:bg-white/5">
            <ReminderRow title={t("walkReminder")} body={isTauri ? t("walkReminderBody") : t("desktopOnly")} value={walk} onChange={onWalk} />
            <ReminderRow title={t("waterReminder")} body={isTauri ? t("waterReminderBody") : t("desktopOnly")} value={water} onChange={onWater} />
            <SwitchRow title={t("onlyWhilePlaying")} body={t("onlyWhilePlayingBody")} checked={remindOnlyPlaying} onChange={onRemindOnlyPlaying} disabled={!walk.on && !water.on} />
          </section>
          <h2 className="pt-2 text-xs font-semibold text-stone-500 dark:text-stone-400">{t("startup")}</h2>
          <StartupSettings />
          <Section
            title={t("removedStations")}
            body={t("removedStationsBody")}
            action={
              hiddenCount > 0 ? (
                <button className={buttonSecondary + " shrink-0 whitespace-nowrap"} onClick={onRestoreHidden}>
                  {t("restoreAll")} ({num(hiddenCount)})
                </button>
              ) : (
                <span className="shrink-0 text-sm text-stone-500 dark:text-stone-400">{t("noneRemoved")}</span>
              )
            }
          />
          <h2 className="pt-2 text-xs font-semibold text-stone-500 dark:text-stone-400">{t("integrations")}</h2>
          <Section
            title={t("discordTitle")}
            body={isTauri ? t("discordBody") : t("desktopOnly")}
            action={
              <Switch.Root checked={discord} onCheckedChange={onDiscord} disabled={!isTauri} className={switchRoot} aria-label={t("discordTitle")}>
                <Switch.Thumb className={switchThumb} />
              </Switch.Root>
            }
          >
            {discord && <DiscordStatus />}
          </Section>
          <Section title={t("spotifyTitle")} body={t("spotifyBody")}>
            <SpotifyControls enabled={spotify} onEnabled={onSpotify} />
          </Section>
          <Section title={t("lastfmTitle")} body={t("lastfmBody")}>
            <LastfmControls enabled={lastfm} onEnabled={onLastfm} />
            {isTauri && lastfm && <SwitchRow title={t("lastfmLove")} body={t("lastfmLoveBody")} checked={lastfmLove} onChange={onLastfmLove} />}
          </Section>
          {isTauri && (
            <Section title={t("savedFiles")} body={t("savedFilesHint")}>
              <div className="flex flex-wrap gap-2">
                <button className={buttonSecondary} onClick={() => void reveal()}>
                  {t("openRecordings")}
                </button>
              </div>
            </Section>
          )}
          <BackupSettings />
          <UpdateSettings />
          <ResetSettings />
          {isTauri && <RemoveApp />}
          <ShortcutSettings map={shortcutMap} onChange={onShortcuts} />
          <div className="flex items-end justify-between gap-4 border-t border-stone-900/10 pt-4 dark:border-white/10">
            <div className="flex min-w-0 flex-col gap-1 text-xs text-stone-500 dark:text-stone-400">
              <span className="text-sm text-ink">
                <AppName className="text-base" />
                <span className="mx-2 opacity-40">·</span>
                <span className="tabular-nums">{t("aboutVersion").replace("{v}", num(__APP_VERSION__))}</span>
              </span>
              <span>{t("copyright").replace("{y}", num(__BUILD_YEAR__))}</span>
              <span className="text-pretty">{t("copyrightBody")}</span>
            </div>
            <Dialog.Close className={buttonSecondary + " shrink-0"}>{t("close")}</Dialog.Close>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

