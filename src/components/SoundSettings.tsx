import { Slider } from "@base-ui/react/slider";
import { useI18n, type TKey } from "../i18n";
import { isTauri } from "../platform";
import { EQ_BANDS, EQ_PRESETS, gainsFor, type EqPreset, type SoundSettings } from "../sound";
import { Segmented, SwitchRow } from "./SettingsDialog";

const bandLabel = (hz: number) => (hz >= 1000 ? `${hz / 1000}k` : String(hz));

/** Settings → Sound: equalizer, even volume, smooth fades and the visualizer. */
export function SoundSettingsSection({ value, onChange }: { value: SoundSettings; onChange: (s: SoundSettings) => void }) {
  const { t, num } = useI18n();
  const gains = gainsFor(value);
  const set = (patch: Partial<SoundSettings>) => onChange({ ...value, ...patch });
  return (
    <section className="flex flex-col gap-4 rounded-xl bg-white/50 p-4 dark:bg-white/5">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-sm font-semibold">{t("equalizer")}</span>
          <p className="text-sm text-pretty text-stone-600 dark:text-stone-400">{isTauri ? t("equalizerBody") : t("desktopOnly")}</p>
        </div>
        <Segmented
          label={t("equalizer")}
          value={value.eq}
          onChange={(eq: EqPreset) => set(eq === "custom" ? { eq, bands: value.eq === "custom" ? value.bands : [...gains] } : { eq })}
          options={EQ_PRESETS.map((p) => [p, t(`eq_${p}` as TKey)] as [EqPreset, string])}
        />
        {/* The five bands: draggable in Custom, a picture of the preset otherwise. */}
        <div className="grid grid-cols-5 gap-2 pt-1" dir="ltr">
          {EQ_BANDS.map((hz, i) => (
            <div key={hz} className="flex flex-col items-center gap-1.5">
              <span className="text-[11px] text-stone-500 tabular-nums dark:text-stone-400">
                {gains[i] > 0 ? "+" : ""}
                {num(Math.round(gains[i]))}
              </span>
              <Slider.Root
                orientation="vertical"
                value={gains[i]}
                min={-12}
                max={12}
                step={1}
                disabled={value.eq !== "custom"}
                onValueChange={(v) => {
                  const bands = [...value.bands];
                  bands[i] = v as number;
                  set({ bands });
                }}
              >
                <Slider.Control className="flex h-24 w-6 touch-none justify-center select-none data-disabled:opacity-60">
                  <Slider.Track className="h-full w-1 rounded-full bg-stone-900/15 select-none dark:bg-white/20">
                    <Slider.Indicator className="w-full rounded-full bg-accent select-none" />
                    <Slider.Thumb
                      aria-label={`${bandLabel(hz)} Hz`}
                      className="size-3.5 rounded-full bg-white shadow-md ring-1 ring-black/10 select-none has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
                    />
                  </Slider.Track>
                </Slider.Control>
              </Slider.Root>
              <span className="text-[11px] text-stone-500 tabular-nums dark:text-stone-400">{bandLabel(hz)}</span>
            </div>
          ))}
        </div>
      </div>
      <SwitchRow title={t("normalize")} body={t("normalizeBody")} checked={value.normalize} onChange={(normalize) => set({ normalize })} disabled={!isTauri} />
      <SwitchRow title={t("crossfade")} body={t("crossfadeBody")} checked={value.crossfade} onChange={(crossfade) => set({ crossfade })} />
      <SwitchRow title={t("visualizer")} body={t("visualizerBody")} checked={value.visualizer} onChange={(visualizer) => set({ visualizer })} disabled={!isTauri} />
      <p className="text-xs text-pretty text-stone-500 dark:text-stone-400">{t("soundNote")}</p>
    </section>
  );
}
