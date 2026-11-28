import { createContext, useContext } from "react";
import type { Mood } from "./stations";

export type Lang = "en" | "fa";

const en = {
  tagline: "Neon radio for deep work",
  search: "Search stations",
  all: "All",
  favorites: "Favorites",
  mood_focus: "Focus",
  mood_lofi: "Lo-fi",
  mood_synthwave: "Synthwave",
  mood_ambient: "Ambient",
  mood_eclectic: "Eclectic",
  onAir: "On air",
  live: "Live",
  pickStation: "Pick a station to start",
  pickStationHint: "Everything streams live. Press Space to play or pause.",
  connecting: "Tuning in…",
  streamError: "Can't reach this stream. Retrying…",
  streamFailed: "Stream unavailable. Try another station.",
  unknownTrack: "Live broadcast",
  unknownArtist: "Track info isn't available for this station",
  play: "Play",
  pause: "Pause",
  prevStation: "Previous station",
  nextStation: "Next station",
  mute: "Mute",
  unmute: "Unmute",
  volume: "Volume",
  like: "Like track",
  unlike: "Remove from liked",
  favorite: "Add to favorites",
  unfavorite: "Remove from favorites",
  miniPlayer: "Mini player",
  exitMini: "Expand",
  recentlyPlayed: "Recently played",
  liked: "Liked",
  upNext: "Up next",
  nothingYet: "Nothing here yet",
  noLiked: "Tap the heart on a track to save it here",
  listeners: "listeners",
  findOn: "Find on",
  visitStation: "Station website",
  noResults: "No stations match",
  shortcuts: "Space play · ←/→ station · ↑/↓ volume · M mute · Shift+M mini",
  language: "فارسی",
  minimize: "Minimize",
  maximize: "Maximize",
  close: "Close",
  justNow: "just now",
  minAgo: "m ago",
  hourAgo: "h ago",
};

type Dict = typeof en;

const fa: Dict = {
  tagline: "رادیوی نئونی برای کار عمیق",
  search: "جستجوی ایستگاه",
  all: "همه",
  favorites: "محبوب‌ها",
  mood_focus: "تمرکز",
  mood_lofi: "لوفای",
  mood_synthwave: "سینت‌ویو",
  mood_ambient: "امبینت",
  mood_eclectic: "متنوع",
  onAir: "روی آنتن",
  live: "زنده",
  pickStation: "یک ایستگاه انتخاب کن",
  pickStationHint: "همه‌چیز زنده پخش می‌شود. با Space پخش یا مکث کن.",
  connecting: "در حال اتصال…",
  streamError: "اتصال به استریم برقرار نشد. تلاش دوباره…",
  streamFailed: "استریم در دسترس نیست. ایستگاه دیگری را امتحان کن.",
  unknownTrack: "پخش زنده",
  unknownArtist: "اطلاعات آهنگ برای این ایستگاه در دسترس نیست",
  play: "پخش",
  pause: "مکث",
  prevStation: "ایستگاه قبلی",
  nextStation: "ایستگاه بعدی",
  mute: "بی‌صدا",
  unmute: "صدادار",
  volume: "صدا",
  like: "پسندیدن آهنگ",
  unlike: "حذف از پسندیده‌ها",
  favorite: "افزودن به محبوب‌ها",
  unfavorite: "حذف از محبوب‌ها",
  miniPlayer: "مینی‌پلیر",
  exitMini: "بزرگ کردن",
  recentlyPlayed: "پخش‌شده‌های اخیر",
  liked: "پسندیده‌ها",
  upNext: "آهنگ بعدی",
  nothingYet: "هنوز چیزی نیست",
  noLiked: "روی قلب یک آهنگ بزن تا این‌جا ذخیره شود",
  listeners: "شنونده",
  findOn: "جستجو در",
  visitStation: "وب‌سایت ایستگاه",
  noResults: "ایستگاهی پیدا نشد",
  shortcuts: "Space پخش · ←/→ ایستگاه · ↑/↓ صدا · M بی‌صدا · Shift+M مینی",
  language: "English",
  minimize: "کوچک کردن",
  maximize: "بزرگ کردن",
  close: "بستن",
  justNow: "همین الان",
  minAgo: " دقیقه پیش",
  hourAgo: " ساعت پیش",
};

export const DICTS: Record<Lang, Dict> = { en, fa };
export type TKey = keyof Dict;

export const I18nContext = createContext<{ lang: Lang; t: (k: TKey) => string }>({
  lang: "en",
  t: (k) => en[k],
});

export const useI18n = () => useContext(I18nContext);
export const moodKey = (m: Mood) => `mood_${m}` as TKey;

export function timeAgo(ms: number, t: (k: TKey) => string, lang: Lang): string {
  const mins = Math.floor((Date.now() - ms) / 60000);
  const fmt = (n: number) => n.toLocaleString(lang === "fa" ? "fa-IR" : "en-US");
  if (mins < 1) return t("justNow");
  if (mins < 60) return `${fmt(mins)}${t("minAgo")}`;
  return `${fmt(Math.floor(mins / 60))}${t("hourAgo")}`;
}
