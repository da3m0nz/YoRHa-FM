import { ShareIcon } from "./Icons";
import { makeRecap } from "../recap";
import { useI18n } from "../i18n";
import { lastDays, streaks, topOf, type Stats } from "../useListeningStats";
import type { TKey } from "../i18n";
import { useState } from "react";
import { statsLine } from "../messages";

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

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-stone-500 dark:text-stone-400">{label}</span>
      <span className="text-base font-medium whitespace-nowrap tabular-nums">{value}</span>
    </div>
  );
}

function TopList({ title, rows, fmt }: { title: string; rows: [string, number][]; fmt: (s: number) => string }) {
  const { num } = useI18n();
  if (!rows.length) return null;
  return (
    <section className="flex flex-col">
      <h3 className="pb-1 text-xs font-semibold text-stone-500 dark:text-stone-400">{title}</h3>
      <ol>
        {rows.map(([name, sec], i) => (
          <li key={name} className="flex items-center gap-3 border-b border-stone-900/[0.06] py-2.5 text-sm last:border-0 dark:border-white/[0.06]">
            <span className={i === 0 ? "w-4 font-display text-base text-accent tabular-nums" : "w-4 font-display text-base text-stone-500 tabular-nums dark:text-stone-400"}>{num(i + 1)}</span>
            <span className="min-w-0 flex-1 truncate" dir="auto">
              {name}
            </span>
            <span className="shrink-0 text-xs text-stone-500 tabular-nums dark:text-stone-400">{fmt(sec)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

const WEEKS = 12;
const LEVELS = ["bg-stone-900/[0.06] dark:bg-white/[0.07]", "bg-accent/25", "bg-accent/45", "bg-accent/70", "bg-accent"];

/** Twelve weeks of listening, one square per day (like a contribution graph). */
function ActivityGrid({ stats, fmt }: { stats: Stats; fmt: (s: number) => string }) {
  const { t, lang } = useI18n();
  const today = new Date();
  // Columns are weeks starting on Monday; the last column holds today.
  const mondayOffset = (today.getDay() + 6) % 7;
  const days = lastDays(stats, WEEKS * 7 - (6 - mondayOffset));
  const peak = Math.max(...days.map((d) => d.day.t), 1);
  const level = (sec: number) => (sec <= 0 ? 0 : Math.min(4, 1 + Math.floor((sec / peak) * 3.999)));
  const fmtDate = new Intl.DateTimeFormat(lang === "fa" ? "fa-IR" : "en-US", { weekday: "short", month: "short", day: "numeric" });
  const weekday = new Intl.DateTimeFormat(lang === "fa" ? "fa-IR" : "en-US", { weekday: "short" });
  const labelDays = [0, 2, 4].map((i) => weekday.format(new Date(2024, 0, 1 + i))); // Mon, Wed, Fri

  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-xs font-semibold text-stone-500 dark:text-stone-400">{t("statsLast7")}</h3>
      <div className="flex gap-2">
        <div className="grid grid-rows-7 gap-[3px] pt-px text-[10px] leading-[14px] text-stone-500 dark:text-stone-400">
          {Array.from({ length: 7 }, (_, r) => (
            <span key={r} className="h-3.5">{r % 2 === 0 ? labelDays[r / 2] : ""}</span>
          ))}
        </div>
        <div className="grid grid-flow-col grid-rows-7 gap-[3px]">
          {days.map(({ key, date, day }) => (
            <span key={key} title={`${fmtDate.format(date)} · ${fmt(day.t)}`} className={`size-3.5 rounded-[3px] ${LEVELS[level(day.t)]}`} />
          ))}
        </div>
      </div>
      <div className="flex items-center gap-1.5 text-[10px] text-stone-500 dark:text-stone-400">
        {t("statsLess")}
        {LEVELS.map((c) => (
          <span key={c} className={`size-2.5 rounded-[2px] ${c}`} />
        ))}
        {t("statsMore")}
      </div>
    </section>
  );
}

const PART_SHADES = ["bg-accent/35", "bg-accent/60", "bg-accent/80", "bg-accent"];

/** Streak, when in the day you listen, and your busiest weekday. */
function Rhythm({ stats }: { stats: Stats }) {
  const { t, num, lang } = useI18n();
  const fmt = useDuration();
  const { current, longest } = streaks(stats);
  const days = Object.values(stats);
  const parts = [0, 1, 2, 3].map((i) => days.reduce((a, d) => a + (d.p?.[i] ?? 0), 0));
  const partsTotal = parts.reduce((a, b) => a + b, 0);
  const top = partsTotal ? parts.indexOf(Math.max(...parts)) : -1;
  // Average listening per weekday (0 = Monday).
  const byDay = Array.from({ length: 7 }, () => ({ sum: 0, n: 0 }));
  for (const [k, d] of Object.entries(stats)) {
    const wd = (new Date(`${k}T12:00:00`).getDay() + 6) % 7;
    byDay[wd].sum += d.t;
    byDay[wd].n += 1;
  }
  const avg = byDay.map((d) => (d.n ? d.sum / d.n : 0));
  const busiest = avg.indexOf(Math.max(...avg));
  const weekday = new Intl.DateTimeFormat(lang === "fa" ? "fa-IR" : "en-US", { weekday: "long" }).format(new Date(2024, 0, 1 + busiest));
  const pct = (v: number) => `${num(Math.round((v / partsTotal) * 100))}${lang === "fa" ? "٪" : "%"}`;

  return (
    <div className="flex min-w-[15rem] flex-1 flex-col gap-5">
      <div className="flex gap-8">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-stone-500 dark:text-stone-400">{t("statsStreak")}</span>
          <span className="font-display text-3xl font-medium tabular-nums">
            {num(current)} <span className="font-sans text-sm text-stone-500 dark:text-stone-400">{t("statsDays")}</span>
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-stone-500 dark:text-stone-400">{t("statsLongest")}</span>
          <span className="font-display text-3xl font-medium tabular-nums">
            {num(longest)} <span className="font-sans text-sm text-stone-500 dark:text-stone-400">{t("statsDays")}</span>
          </span>
        </div>
      </div>

      {partsTotal > 0 && (
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-xs text-stone-500 dark:text-stone-400">{t("statsTimeOfDay")}</span>
            <span className="text-xs text-stone-600 dark:text-stone-300">{t("statsMostlyAt").replace("{p}", t(`part${top}` as TKey).toLowerCase())}</span>
          </div>
          <div className="flex h-2.5 overflow-hidden rounded-full bg-stone-900/[0.06] dark:bg-white/[0.07]">
            {parts.map((v, i) => (v ? <div key={i} className={PART_SHADES[i]} style={{ width: `${(v / partsTotal) * 100}%` }} title={`${t(`part${i}` as TKey)} · ${fmt(v)}`} /> : null))}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {parts.map((v, i) => (
              <div key={i} className="flex flex-col">
                <span className="flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
                  <span className={`size-2 rounded-full ${PART_SHADES[i]}`} />
                  {t(`part${i}` as TKey)}
                </span>
                <span className="ps-3.5 text-sm tabular-nums">{pct(v)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-0.5">
        <span className="text-xs text-stone-500 dark:text-stone-400">{t("statsBusiestDay")}</span>
        <span className="text-base font-medium">
          {weekday} <span className="text-sm font-normal text-stone-500 dark:text-stone-400">· {fmt(avg[busiest])}</span>
        </span>
      </div>
    </div>
  );
}

/** Listening time: this week (vs. last), twelve weeks of activity, and what you play most. */
export type RecapStrings = NonNullable<import("../shareCard").CardInput["recap"]>;

export function StatsPanel({ stats, name, onShareRecap }: { stats: Stats; name: string; onShareRecap?: (r: RecapStrings) => void }) {
  const { t, num, lang } = useI18n();
  // A personal line, picked once per visit to the tab.
  const [seed] = useState(Math.random);
  const fmt = useDuration();
  const two = lastDays(stats, 14);
  const week = two.slice(7);
  const weekTotal = week.reduce((a, d) => a + d.day.t, 0);
  const prevTotal = two.slice(0, 7).reduce((a, d) => a + d.day.t, 0);
  const change = prevTotal > 0 ? Math.round(((weekTotal - prevTotal) / prevTotal) * 100) : null;
  const total = Object.values(stats).reduce((a, d) => a + d.t, 0);
  const activeDays = Object.values(stats).filter((d) => d.t > 0).length;

  if (total === 0) return <p className="px-2 py-12 text-center text-sm text-stone-500 dark:text-stone-400">{t("statsEmpty")}</p>;

  // A shareable summary of the week or the year so far.
  const shareRecap = (period: "week" | "year") => {
    const r = makeRecap(stats, period);
    const weekday = (d: number | null) => {
      if (d === null) return "—";
      const date = new Date(2024, 0, 7 + d); // 7 Jan 2024 was a Sunday
      return new Intl.DateTimeFormat(lang === "fa" ? "fa-IR" : "en-US", { weekday: "long" }).format(date);
    };
    onShareRecap?.({
      heading: period === "week" ? t("recapWeek") : t("recapYear").replace("{y}", num(new Date().getFullYear())),
      big: fmt(r.total),
      bigLabel: t("recapListened"),
      lists: [
        { label: t("recapTopStations"), items: r.topStations.map(([n]) => n) },
        { label: t("recapTopArtists"), items: r.topArtists.map(([n]) => n) },
      ],
      facts: [
        { label: t("recapDays"), value: num(r.days) },
        { label: t("recapStreak"), value: t("recapDaysN").replace("{n}", num(r.longestStreak)) },
        { label: t("recapBusiest"), value: weekday(r.busiestDay) },
      ],
    });
  };

  return (
    <div className="flex flex-col gap-7 pb-2">
      {onShareRecap && (
        <div className="-mb-3 flex flex-wrap justify-end gap-2">
          <button className="inline-flex h-8 items-center gap-1.5 rounded-full bg-accent/12 px-3.5 text-sm font-semibold text-accent transition-colors hover:bg-accent/20 focus-visible:outline-2 focus-visible:outline-accent" onClick={() => shareRecap("week")}>
            <ShareIcon width={14} height={14} />
            {t("shareMyWeek")}
          </button>
          <button className="inline-flex h-8 items-center gap-1.5 rounded-full bg-accent/12 px-3.5 text-sm font-semibold text-accent transition-colors hover:bg-accent/20 focus-visible:outline-2 focus-visible:outline-accent" onClick={() => shareRecap("year")}>
            <ShareIcon width={14} height={14} />
            {t("shareMyYear")}
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <div className="flex flex-col">
          {name && <span className="pb-1 font-sans text-base font-medium text-stone-700 dark:text-stone-200">{statsLine(lang, name, change, streaks(stats).current, seed)}</span>}
          <span className="text-xs text-stone-500 dark:text-stone-400">{t("statsThisWeek")}</span>
          <span className="font-display text-5xl leading-tight font-medium whitespace-nowrap tabular-nums rtl:text-4xl">{fmt(weekTotal)}</span>
          {change !== null && (
            <span className="text-xs text-stone-500 dark:text-stone-400">
              <span className={change >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-stone-600 dark:text-stone-300"}>
                {change >= 0 ? "↑" : "↓"} {num(Math.abs(change))}%
              </span>{" "}
              {t("statsVsLastWeek")}
            </span>
          )}
        </div>
        <div className="flex gap-6 sm:gap-8">
          <Stat label={t("statsToday")} value={fmt(week[6].day.t)} />
          <Stat label={t("statsDailyAvg")} value={fmt(activeDays ? total / activeDays : 0)} />
          <Stat label={t("statsTotal")} value={fmt(total)} />
        </div>
      </div>

      <div className="flex flex-wrap items-start gap-x-12 gap-y-6">
        <ActivityGrid stats={stats} fmt={fmt} />
        <Rhythm stats={stats} />
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(16rem,1fr))] gap-x-10 gap-y-6">
        <TopList title={t("statsTopStations")} rows={topOf(week.map((d) => d.day), "s")} fmt={fmt} />
        <TopList title={t("statsTopArtists")} rows={topOf(week.map((d) => d.day), "a")} fmt={fmt} />
      </div>
      <p className="text-xs text-stone-500 dark:text-stone-400">{t("statsPrivate")}</p>
    </div>
  );
}
