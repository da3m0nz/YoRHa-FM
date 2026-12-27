import { useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { customStation, MOODS, type Mood, type Station } from "../stations";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { Toggle } from "@base-ui/react/toggle";
import { moodKey, useI18n } from "../i18n";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (s: Station) => void;
}

export const dialogPopup =
  "glass-thin fixed top-1/2 left-1/2 z-50 flex w-[26rem] max-w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-2xl p-6 text-ink transition-[scale,opacity] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0";
export const dialogBackdrop =
  "fixed inset-0 z-50 bg-stone-900/25 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 dark:bg-black/50";
export const buttonPrimary =
  "h-9 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent transition-transform duration-150 ease-out hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
export const buttonDanger =
  "h-9 rounded-full bg-red-600 px-5 text-sm font-semibold text-white transition-transform duration-150 ease-out hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600";
export const buttonTinted =
  "h-9 rounded-full bg-accent/12 px-5 text-sm font-semibold text-accent transition-[background-color,scale] duration-150 ease-out hover:bg-accent/20 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
export const buttonSecondary =
  "h-9 rounded-full bg-stone-900/[0.06] px-4 text-sm font-medium text-stone-700 transition-colors duration-150 hover:bg-stone-900/10 active:bg-stone-900/15 focus-visible:outline-2 focus-visible:outline-accent dark:bg-white/[0.08] dark:text-stone-300 dark:hover:bg-white/[0.14] dark:active:bg-white/20";
const input =
  "h-10 w-full rounded-lg bg-white/70 px-3 text-sm text-ink shadow-inner shadow-stone-900/5 outline-none placeholder:text-stone-500 dark:placeholder:text-stone-400 focus:outline-2 focus:outline-accent dark:bg-white/10";

export function AddStationDialog({ open, onOpenChange, onAdd }: Props) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [error, setError] = useState(false);
  const [moods, setMoods] = useState<Mood[]>([]);

  const reset = () => {
    setName("");
    setLink("");
    setError(false);
    setMoods([]);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const station = customStation(name, link);
    if (!station) {
      setError(true);
      return;
    }
    onAdd({ ...station, moods });
    reset();
    onOpenChange(false);
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className={dialogBackdrop} />
        <Dialog.Popup className={dialogPopup}>
          <div className="flex flex-col gap-1">
            <Dialog.Title className="font-display text-2xl font-medium">{t("addStation")}</Dialog.Title>
            <Dialog.Description className="text-sm text-pretty text-stone-600 dark:text-stone-400">{t("addStationHint")}</Dialog.Description>
          </div>
          <form onSubmit={submit} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              {t("stationName")}
              <input className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder={t("stationNamePlaceholder")} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              {t("stationLink")}
              <input
                className={input}
                dir="ltr"
                value={link}
                onChange={(e) => {
                  setLink(e.target.value);
                  setError(false);
                }}
                placeholder="https://youtu.be/…"
                aria-invalid={error}
                required
                spellCheck={false}
              />
              {error && (
                <span className="text-sm font-normal text-red-600 dark:text-red-400" role="alert">
                  {t("invalidLink")}
                </span>
              )}
            </label>
            <div className="flex flex-col gap-1.5 text-sm font-medium">
              {t("stationMoods")}
              <ToggleGroup multiple value={moods} onValueChange={(v) => setMoods(v as Mood[])} className="flex flex-wrap gap-1.5">
                {MOODS.map((m) => (
                  <Toggle
                    key={m}
                    value={m}
                    className="h-7 rounded-full border border-stone-900/15 px-3 text-xs font-normal text-stone-600 hover:border-stone-900/30 focus-visible:outline-2 focus-visible:outline-accent data-pressed:border-accent data-pressed:bg-accent data-pressed:text-on-accent dark:border-white/20 dark:text-stone-300"
                  >
                    {t(moodKey(m))}
                  </Toggle>
                ))}
              </ToggleGroup>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Dialog.Close className={buttonSecondary}>{t("cancel")}</Dialog.Close>
              <button type="submit" className={buttonPrimary}>
                {t("add")}
              </button>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
