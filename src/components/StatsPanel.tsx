import { useI18n } from "../i18n";
import { lastDays, topOf, type Stats } from "../useListeningStats";

/** "3h 20m" / «۳ ساعت ۲۰ دقیقه». */
export function useDuration() {
  const { t, num } = useI18n();
  return (sec: number) => {
    const m = Math.round(sec / 60);
    const h = Math.floor(m / 60);
    const parts = h ? [`${num(h)}${t("hourUnit")}`, m % 60 ? `${num(m % 60)}${t("minuteUnit")}` : ""] : [`${num(m)}${t("minuteUnit")}`];
    return parts.filter(Boolean).join(" ");
  };
}

function Card({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl bg-white/55 p-4 dark:bg-white/[0.06]">
      <span className="text-xs text-stone-500 dark:text-stone-400">{label}</span>
      <span className="truncate font-display text-2xl font-medium whitespace-nowrap tabular-nums rtl:text-xl">{value}</span>
    </div>
  );
}

function TopList({ title, rows, fmt }: { title: string; rows: [string, number][]; fmt: (s: number) => string }) {
  const { num } = useI18n();
  const max = rows[0]?.[1] ?? 1;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-xs font-semibold text-stone-500 dark:text-stone-400">{title}</h3>
      <ol className="flex flex-col gap-2">
        {rows.map(([name, sec], i) => (
          <li key={name} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate" dir="auto">
                <span className="me-2 text-stone-400 tabular-nums">{num(i + 1)}</span>
                {name}
              </span>
              <span className="shrink-0 text-xs text-stone-500 tabular-nums dark:text-stone-400">{fmt(sec)}</span>
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-stone-900/[0.06] dark:bg-white/10">
              <div className="h-full rounded-full bg-accent/70" style={{ width: `${Math.max(4, (sec / max) * 100)}%` }} />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Listening time: this week, a 7-day chart, and the stations and artists you play most. */
export function StatsPanel({ stats }: { stats: Stats }) {
  const { t, lang } = useI18n();
  const fmt = useDuration();
  const week = lastDays(stats, 7);
  const weekTotal = week.reduce((a, d) => a + d.day.t, 0);
  const total = Object.values(stats).reduce((a, d) => a + d.t, 0);
  const activeDays = Object.values(stats).filter((d) => d.t > 0).length;
  const peak = Math.max(...week.map((d) => d.day.t), 1);
  const weekday = new Intl.DateTimeFormat(lang === "fa" ? "fa-IR" : "en-US", { weekday: "short" });

  if (total === 0) return <p className="px-2 py-12 text-center text-sm text-stone-500 dark:text-stone-400">{t("statsEmpty")}</p>;

  return (
    <div className="flex flex-col gap-6 pb-2">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3">
        <Card label={t("statsToday")} value={fmt(week[6].day.t)} />
        <Card label={t("statsThisWeek")} value={fmt(weekTotal)} />
        <Card label={t("statsDailyAvg")} value={fmt(activeDays ? total / activeDays : 0)} />
        <Card label={t("statsTotal")} value={fmt(total)} />
      </div>

      <section className="flex flex-col gap-2">
        <h3 className="text-xs font-semibold text-stone-500 dark:text-stone-400">{t("statsLast7")}</h3>
        <div className="flex h-36 items-end gap-2 rounded-xl bg-white/55 p-4 dark:bg-white/[0.06]">
          {week.map(({ key, date, day }, i) => (
            <div key={key} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5" title={fmt(day.t)}>
              <div
                className={i === 6 ? "w-full max-w-10 rounded-md bg-accent" : "w-full max-w-10 rounded-md bg-accent/45"}
                style={{ height: `${Math.max(day.t ? 6 : 2, (day.t / peak) * 100)}%` }}
              />
              <span className="text-[11px] text-stone-500 dark:text-stone-400">{weekday.format(date)}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(16rem,1fr))] gap-6">
        <TopList title={t("statsTopStations")} rows={topOf(week.map((d) => d.day), "s")} fmt={fmt} />
        <TopList title={t("statsTopArtists")} rows={topOf(week.map((d) => d.day), "a")} fmt={fmt} />
      </div>
      <p className="text-xs text-stone-500 dark:text-stone-400">{t("statsPrivate")}</p>
    </div>
  );
}
