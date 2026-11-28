import { useEffect, useMemo, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { useI18n } from "../i18n";
import { countryDisplayName, fetchCountries, type Country } from "../radioBrowser";
import { dialogBackdrop, dialogPopup } from "./AddStationDialog";
import { SearchIcon } from "./Icons";

/** Regional-indicator flag emoji for an ISO country code. */
export const flagOf = (code: string) => String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)));

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onPick: (code: string) => void;
}

export function CountriesDialog({ open, onOpenChange, onPick }: Props) {
  const { t, lang } = useI18n();
  const [list, setList] = useState<Country[] | null>(null);
  const [error, setError] = useState(false);
  const [q, setQ] = useState("");

  useEffect(() => {
    if (!open || list) return;
    setError(false);
    fetchCountries()
      .then(setList)
      .catch(() => setError(true));
  }, [open, list]);

  const rows = useMemo(() => {
    const collator = new Intl.Collator(lang);
    const needle = q.trim().toLowerCase();
    return (list ?? [])
      .map((c) => ({ ...c, name: countryDisplayName(c.code, lang), en: countryDisplayName(c.code, "en") }))
      .filter((c) => !needle || c.name.toLowerCase().includes(needle) || c.en.toLowerCase().includes(needle) || c.code.toLowerCase() === needle)
      .sort((a, b) => collator.compare(a.name, b.name));
  }, [list, q, lang]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className={dialogBackdrop} />
        <Dialog.Popup className={dialogPopup + " h-[min(36rem,calc(100dvh-3rem))] w-[26rem]"}>
          <Dialog.Title className="font-display text-2xl font-medium">{t("allCountries")}</Dialog.Title>
          <label className="flex h-10 items-center gap-2 rounded-xl bg-stone-900/5 px-3 focus-within:outline-2 focus-within:outline-accent dark:bg-white/10">
            <SearchIcon width={15} height={15} className="text-stone-500" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("searchCountries")}
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-stone-500"
            />
          </label>
          <div className="-mx-2 min-h-0 flex-1 overflow-y-auto">
            {error ? (
              <p className="px-2 py-8 text-center text-sm text-stone-500 dark:text-stone-400">{t("couldNotLoad")}</p>
            ) : !list ? (
              <p className="px-2 py-8 text-center text-sm text-stone-500 dark:text-stone-400" role="status">
                {t("loadingStations")}
              </p>
            ) : (
              <ul className="flex flex-col">
                {rows.map((c) => (
                  <li key={c.code}>
                    <button
                      onClick={() => {
                        onPick(c.code);
                        onOpenChange(false);
                      }}
                      className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-start text-sm hover:bg-stone-900/5 focus-visible:outline-2 focus-visible:outline-accent dark:hover:bg-white/10"
                    >
                      <span className="text-lg leading-none" aria-hidden>
                        {flagOf(c.code)}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{c.name}</span>
                      <span className="shrink-0 text-xs text-stone-500 tabular-nums dark:text-stone-400">
                        {c.stations.toLocaleString(lang === "fa" ? "fa-IR" : "en-US")} {t("stationCount")}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
