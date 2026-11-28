import { AlertDialog } from "@base-ui/react/alert-dialog";
import type { Station } from "../stations";
import { useI18n } from "../i18n";
import { buttonSecondary, dialogBackdrop, dialogPopup } from "./AddStationDialog";

interface Props {
  station: Station | null;
  onCancel: () => void;
  onConfirm: (s: Station) => void;
}

export function RemoveStationDialog({ station, onCancel, onConfirm }: Props) {
  const { t } = useI18n();
  return (
    <AlertDialog.Root open={!!station} onOpenChange={(o) => !o && onCancel()}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className={dialogBackdrop} />
        <AlertDialog.Popup className={dialogPopup}>
          <div className="flex flex-col gap-1">
            <AlertDialog.Title className="font-display text-2xl font-medium">
              {t("removeStation")}: {station?.name}
            </AlertDialog.Title>
            <AlertDialog.Description className="text-sm text-pretty text-stone-600 dark:text-stone-400">
              {station?.custom ? t("removeStationBody") : t("removeStationBuiltinBody")}
            </AlertDialog.Description>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <AlertDialog.Close className={buttonSecondary}>{t("cancel")}</AlertDialog.Close>
            <button
              className="h-9 rounded-full bg-red-600 px-5 text-sm font-semibold text-white transition-transform duration-150 ease-out hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
              onClick={() => station && onConfirm(station)}
            >
              {t("remove")}
            </button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
