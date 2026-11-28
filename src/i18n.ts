import { createContext, useContext } from "react";
import type { Mood } from "./stations";

export type Lang = "en" | "fa";

const en = {
  tagline: "Radio for deep work",
  library: "Library",
  allStations: "All Stations",
  moods: "Moods",
  stations: "Stations",
  more: "More",
  startListening: "Start listening",
  retry: "Retry",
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
  pickStationHint: "Choose a station below, or start with Code Radio.",
  connecting: "Tuning in…",
  streamError: "Can't reach this stream. Retrying…",
  streamFailed: "This stream isn't responding.",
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
  languageShort: "فا",
  minimize: "Minimize",
  maximize: "Maximize",
  close: "Close",
  justNow: "just now",
  minAgo: "m ago",
  hourAgo: "h ago",
};

type Dict = typeof en;

const fa: Dict = {
  tagline: "رادیو برای کار عمیق",
  library: "کتابخانه",
  allStations: "همه‌ی ایستگاه‌ها",
  moods: "حال‌وهوا",
  stations: "ایستگاه‌ها",
  more: "بیشتر",
  startListening: "شروع پخش",
  retry: "تلاش دوباره",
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
  pickStationHint: "یکی از ایستگاه‌های پایین را انتخاب کن، یا با Code Radio شروع کن.",
  connecting: "در حال اتصال…",
  streamError: "اتصال به استریم برقرار نشد. تلاش دوباره…",
  streamFailed: "این استریم پاسخ نمی‌دهد.",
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
  languageShort: "EN",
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
