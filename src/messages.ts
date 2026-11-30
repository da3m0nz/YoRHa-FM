import type { Lang } from "./i18n";

/**
 * Personal touches: greetings, a line about your week, share-card labels and
 * gentle reminders. Several variations of each, so they don't feel canned.
 * "{n}" is the user's name; lines without a name are used when none is set.
 */

type Pool = Record<Lang, string[]>;
const pick = (list: string[], seed?: number) => list[Math.floor((seed ?? Math.random()) * list.length) % list.length];
const fill = (s: string, name: string) => s.replaceAll("{n}", name);

/** 0 night (0–5), 1 morning (5–12), 2 afternoon (12–17), 3 evening (17–22), 4 late (22–24). */
export function partOfDay(d = new Date()) {
  const h = d.getHours();
  return h < 5 ? 0 : h < 12 ? 1 : h < 17 ? 2 : h < 22 ? 3 : 4;
}

const GREET: Record<number, Pool> = {
  0: {
    en: ["Burning the midnight oil, {n}?", "Still up, {n}? Keep it gentle.", "Late-night session, {n}.", "The quiet hours suit you, {n}."],
    fa: ["تا دیروقت بیداری، {n}؟", "هنوز بیداری {n}؟ به خودت سخت نگیر.", "یک جلسه‌ی کاری نیمه‌شب، {n}.", "ساعت‌های آرام شب، {n}."],
  },
  1: {
    en: ["Good morning, {n}.", "Morning, {n}. Fresh start.", "Rise and code, {n}.", "Good morning, {n}. Coffee first?"],
    fa: ["صبح بخیر، {n}.", "صبح بخیر {n}، یک شروع تازه.", "صبحت بخیر {n}، آماده‌ی کار؟", "صبح بخیر {n}. اول قهوه؟"],
  },
  2: {
    en: ["Good afternoon, {n}.", "Afternoon, {n}. Keep the flow going.", "Hello, {n}. How's the day going?", "Back at it, {n}?"],
    fa: ["عصر بخیر، {n}.", "روزت چطور می‌گذرد، {n}؟", "سلام {n}، ادامه بدهیم؟", "دوباره سر کار، {n}؟"],
  },
  3: {
    en: ["Good evening, {n}.", "Evening, {n}. Wind down or dive in?", "Hello again, {n}.", "Nice to see you, {n}."],
    fa: ["شب بخیر، {n}.", "شبت آرام، {n}.", "دوباره سلام، {n}.", "خوشحالم دوباره می‌بینمت، {n}."],
  },
  4: {
    en: ["Late one tonight, {n}?", "One more track, {n}?", "Good night soon, {n}.", "Night owl mode, {n}."],
    fa: ["امشب دیر شده، {n}؟", "یک آهنگ دیگر، {n}؟", "کم‌کم شب بخیر، {n}.", "حالت جغد شب، {n}."],
  },
};
const GREET_ANY: Pool = {
  en: ["Hello, {n}.", "Welcome back, {n}.", "Hey {n}, what are we listening to?", "What's the mood today, {n}?", "Let's make something good, {n}."],
  fa: ["سلام، {n}.", "خوش برگشتی، {n}.", "سلام {n}، چی گوش بدیم؟", "حال‌وهوای امروزت چیه، {n}؟", "بیا یک چیز خوب بسازیم، {n}."],
};

/** A greeting for the top bar (stable for a given seed). */
export function greeting(lang: Lang, name: string, seed = Math.random()) {
  if (!name) return "";
  const pool = seed < 0.7 ? GREET[partOfDay()][lang] : GREET_ANY[lang];
  return fill(pick(pool, seed < 0.7 ? seed / 0.7 : (seed - 0.7) / 0.3), name);
}

const WEEK_UP: Pool = {
  en: ["You're on a roll, {n}.", "More music than last week. Nice, {n}.", "Great week so far, {n}.", "{n}, this week is louder than the last."],
  fa: ["عالی پیش می‌روی، {n}.", "این هفته بیشتر از هفته‌ی قبل گوش دادی، {n}.", "هفته‌ی خوبی بوده، {n}.", "{n}، این هفته پرصداتر از قبل است."],
};
const WEEK_DOWN: Pool = {
  en: ["A quieter week, {n}.", "Taking it easy this week, {n}?", "Less music, more focus, {n}?", "A calm week so far, {n}."],
  fa: ["هفته‌ی آرام‌تری بوده، {n}.", "این هفته کمتر گوش دادی، {n}؟", "موسیقی کمتر، تمرکز بیشتر، {n}؟", "تا اینجا هفته‌ی آرامی بوده، {n}."],
};
const STREAK: Pool = {
  en: ["{d} days in a row, {n}. Keep it going.", "{n}, that's a {d}-day streak.", "{d} days straight. Nice rhythm, {n}."],
  fa: ["{d} روز پشت‌سرهم، {n}. ادامه بده.", "{n}، {d} روز پشت‌سرهم گوش دادی.", "{d} روز بی‌وقفه. ریتم خوبی داری، {n}."],
};

/** One personal line for the Stats tab. */
export function statsLine(lang: Lang, name: string, change: number | null, streak: number, seed = Math.random()) {
  if (!name) return "";
  if (streak >= 3 && seed < 0.5) return fill(pick(STREAK[lang], seed * 2), name).replaceAll("{d}", String(streak));
  return fill(pick((change ?? 0) >= 0 ? WEEK_UP[lang] : WEEK_DOWN[lang], seed), name);
}

const SHARE_LABEL: Pool = {
  en: ["{n} is listening to", "On {n}'s radio", "{n}'s pick", "Now playing for {n}", "From {n}'s queue"],
  fa: ["{n} دارد گوش می‌دهد", "روی رادیوی {n}", "انتخاب {n}", "در حال پخش برای {n}", "از پخش {n}"],
};
const SHARE_FOOTER: Pool = {
  en: ["Shared by {n} from YoRHa FM", "{n} · via YoRHa FM", "Sent by {n} with YoRHa FM"],
  fa: ["اشتراک‌گذاری {n} از YoRHa FM", "{n} · با YoRHa FM", "ارسال {n} با YoRHa FM"],
};

export const shareLabel = (lang: Lang, name: string) => fill(pick(SHARE_LABEL[lang]), name);
export const shareFooter = (lang: Lang, name: string) => fill(pick(SHARE_FOOTER[lang]), name);

const WALK: Pool = {
  en: [
    "Time to stand up, {n}. A short walk helps.",
    "{n}, stretch your legs for a minute.",
    "You've been sitting a while, {n}. Take a quick walk.",
    "Stand up, roll your shoulders, breathe, {n}.",
    "A two-minute walk resets your focus, {n}.",
  ],
  fa: [
    "وقت بلند شدن است، {n}. کمی قدم بزن.",
    "{n}، یک دقیقه پاهایت را کش بده.",
    "مدتی است نشسته‌ای، {n}. یک قدم کوتاه بزن.",
    "بلند شو، شانه‌هایت را بچرخان و نفس بکش، {n}.",
    "دو دقیقه قدم زدن تمرکزت را تازه می‌کند، {n}.",
  ],
};
const WATER: Pool = {
  en: ["Time for some water, {n}.", "Stay hydrated, {n}. Grab a glass.", "{n}, a sip of water keeps the mind clear.", "Water break, {n}?", "Your brain is mostly water, {n}. Top it up."],
  fa: ["وقت یک لیوان آب است، {n}.", "آب بخور، {n}.", "{n}، کمی آب ذهنت را تازه نگه می‌دارد.", "یک استراحت برای آب خوردن، {n}؟", "مغزت بیشتر آب است، {n}. پرش کن."],
};

export function reminderText(kind: "walk" | "water", lang: Lang, name: string) {
  const line = pick((kind === "walk" ? WALK : WATER)[lang]);
  // Without a name, drop the ", {n}" parts gracefully.
  return name ? fill(line, name) : line.replace(/,?\s*\{n\}[،,]?\s*/g, " ").replace(/\s+([.?!])/g, "$1").trim();
}
