import { useEffect, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { useI18n } from "../i18n";
import { isTauri } from "../platform";
import { renderShareCard, type CardInput } from "../shareCard";
import { buttonPrimary, buttonSecondary, dialogBackdrop } from "./AddStationDialog";
import { cn } from "../cn";

interface Props {
  input: CardInput | null;
  onClose: () => void;
}

const slug = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 60) || "track";

/** Preview of a share card, with Copy Image, Save Image and Copy Text. */
export function ShareDialog({ input, onClose }: Props) {
  const { t } = useI18n();
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    setBlob(null);
    setMsg(null);
    if (!input) return;
    let alive = true;
    renderShareCard(input).then((b) => alive && setBlob(b));
    return () => {
      alive = false;
    };
  }, [input]);

  useEffect(() => {
    if (!blob) return setUrl(null);
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);

  const text = input?.recap
    ? [input.recap.heading, `${input.recap.big} ${input.recap.bigLabel}`, ...input.recap.lists.map((l) => `${l.label}: ${l.items.join(", ")}`), "YoRHa FM"].join("\n")
    : input
    ? [...(input.lines?.length ? [input.lines.join("\n"), ""] : []), `${input.title} — ${input.artist}`, `${input.station} · YoRHa FM`].join("\n")
    : "";
  const fileName = input?.recap ? `${slug(`yorha-fm ${input.recap.heading}`)}.png` : input ? `${slug(`${input.artist} ${input.title}`)}.png` : "yorha-fm.png";

  const copyImage = async () => {
    if (!blob) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      setMsg(t("imageCopied"));
    } catch {
      setMsg(null);
    }
  };
  const saveImage = async () => {
    if (!blob) return;
    if (isTauri) {
      const { save } = await import("@tauri-apps/plugin-dialog");
      const path = await save({ defaultPath: fileName, filters: [{ name: "PNG", extensions: ["png"] }] });
      if (!path) return;
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let bin = "";
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("write_binary_file", { path, data: btoa(bin) });
    } else {
      const a = document.createElement("a");
      a.href = url!;
      a.download = fileName;
      a.click();
    }
    setMsg(t("imageSaved"));
  };
  const copyText = () => navigator.clipboard?.writeText(text).then(() => setMsg(t("textCopied")));

  return (
    <Dialog.Root open={!!input} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className={dialogBackdrop} />
        <Dialog.Popup className="glass-thin fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[25rem] max-w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-2xl p-5 text-ink transition-[scale,opacity] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
          <Dialog.Title className="font-display text-2xl font-medium">{input?.recap ? t("shareRecap") : input?.lines?.length ? t("shareLyrics") : t("shareTrack")}</Dialog.Title>
          {/* The card's own proportions (lyrics cards change height with their text). */}
          <div className={cn("w-full overflow-hidden rounded-xl bg-stone-900/10 shadow-lg dark:bg-white/10", !url && "aspect-[4/5]")}>
            {url && <img src={url} alt="" className="block w-full" draggable={false} />}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button className={cn(buttonPrimary)} disabled={!blob} onClick={copyImage}>
              {t("copyImage")}
            </button>
            <button className={buttonSecondary} disabled={!blob} onClick={saveImage}>
              {t("saveImage")}
            </button>
            <button className={buttonSecondary} onClick={copyText}>
              {t("copyText")}
            </button>
          </div>
          {msg && (
            <p className="-mt-1 text-sm text-emerald-700 dark:text-emerald-400" role="status">
              {msg}
            </p>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
