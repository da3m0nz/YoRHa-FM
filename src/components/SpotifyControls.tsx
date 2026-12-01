import { useEffect, useState } from "react";
import { useI18n } from "../i18n";
import { isTauri } from "../platform";
import { buttonPrimary, buttonSecondary } from "./AddStationDialog";
import { SwitchRow } from "./SettingsDialog";
import { SpotifyIcon } from "./Icons";

interface Info {
  available: boolean;
  user: string | null;
}

/** Settings → Spotify: connect, and save liked tracks to Liked Songs. */
export function SpotifyControls({ enabled, onEnabled }: { enabled: boolean; onEnabled: (v: boolean) => void }) {
  const { t } = useI18n();
  const [info, setInfo] = useState<Info | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isTauri) return;
    import("@tauri-apps/api/core").then(({ invoke }) => invoke<Info>("spotify_info").then(setInfo).catch(() => setInfo({ available: false, user: null })));
  }, []);

  if (!isTauri) return <p className="text-sm text-stone-500 dark:text-stone-400">{t("desktopOnly")}</p>;
  if (!info) return null;
  if (!info.available) return <p className="text-sm text-stone-500 dark:text-stone-400">{t("spotifyUnavailable")}</p>;

  const call = async (cmd: string) => {
    setBusy(true);
    setError(null);
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      if (cmd === "spotify_login") setInfo({ ...info, user: await invoke<string>(cmd) });
      else {
        await invoke(cmd);
        setInfo({ ...info, user: null });
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {info.user ? (
        <>
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-sm">
              <SpotifyIcon width={16} height={16} className="text-[#1DB954]" />
              {t("spotifyConnected")} <strong className="font-semibold">{info.user}</strong>
            </span>
            <button className={buttonSecondary} disabled={busy} onClick={() => call("spotify_logout")}>
              {t("disconnect")}
            </button>
          </div>
          <SwitchRow title={t("spotifySave")} body={t("spotifySaveBody")} checked={enabled} onChange={onEnabled} />
        </>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-pretty text-stone-600 dark:text-stone-400">{busy ? t("spotifyWaiting") : t("spotifyConnectBody")}</span>
          <button className={`${buttonPrimary} inline-flex shrink-0 items-center gap-1.5`} disabled={busy} onClick={() => call("spotify_login")}>
            <SpotifyIcon width={15} height={15} />
            {t("spotifyConnect")}
          </button>
        </div>
      )}
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
