import { useSyncExternalStore } from "react";
import type { TKey } from "./i18n";

/**
 * The eight colour themes, the same as RoozPod's (app/ui/app.js there), each light and dark.
 * Every theme gives the same few colours; the rest are mixed from them in index.css.
 *   paper: the window, surface: cards and controls, sunk: the sidebar, edge: hairlines,
 *   ink/muted/faint: text, accent and on (text on the accent), red: errors, g: the far end
 *   of the window's gradient.
 */
interface Colours {
  g?: string;
  paper: string;
  surface: string;
  sunk: string;
  edge: string;
  ink: string;
  muted: string;
  faint: string;
  accent?: string;
  on?: string;
  red: string;
}
export interface Theme {
  name: TKey;
  note: TKey;
  sharp?: boolean;
  strong?: boolean;
  light: Colours;
  dark: Colours;
}

export const THEMES: Theme[] = [
  { name: "pal_season", note: "pal_seasonNote",
    light: { g: "#E9DCC4", paper: "#F2F1EC", surface: "#FFFFFF", sunk: "#E9E7E0", edge: "#D9D6CC", ink: "#1F1E1C", muted: "#6E6D66", faint: "#A8A59C", red: "#B04028" },
    dark: { g: "#2A2216", paper: "#14140F", surface: "#1F1E1C", sunk: "#191915", edge: "#34322D", ink: "#EDE9E1", muted: "#A39D94", faint: "#6F6A63", red: "#EF8070" } },
  { name: "pal_plain", note: "pal_plainNote",
    light: { g: "#ECECEC", paper: "#FFFFFF", surface: "#FFFFFF", sunk: "#F5F5F5", edge: "#E3E3E3", ink: "#111111", muted: "#666666", faint: "#A6A6A6", accent: "#A4161A", on: "#FFFFFF", red: "#A4161A" },
    dark: { g: "#1B1B1B", paper: "#0B0B0B", surface: "#161616", sunk: "#111111", edge: "#2A2A2A", ink: "#F2F2F2", muted: "#9A9A9A", faint: "#616161", accent: "#F0625C", on: "#0B0B0B", red: "#F0625C" } },
  { name: "pal_turquoise", note: "pal_turquoiseNote",
    light: { g: "#C2DAF0", paper: "#E3EEEE", surface: "#F6FBFA", sunk: "#D5E5E5", edge: "#BFD5D6", ink: "#122B33", muted: "#4B656C", faint: "#89A2A7", accent: "#1F4E8C", on: "#FFFFFF", red: "#B04028" },
    dark: { g: "#0C3142", paper: "#0D1726", surface: "#142236", sunk: "#101C2E", edge: "#24364F", ink: "#E8EEF5", muted: "#93A3B8", faint: "#5D6E86", accent: "#4FC7C0", on: "#0D1726", red: "#F08A78" } },
  { name: "pal_night", note: "pal_nightNote",
    light: { g: "#EADFC2", paper: "#DFE4EF", surface: "#F4F6FB", sunk: "#D2D8E6", edge: "#BDC6D8", ink: "#141C2B", muted: "#535D72", faint: "#8F99AD", accent: "#7A5600", on: "#FFFFFF", red: "#B04028" },
    dark: { g: "#25234D", paper: "#0E1422", surface: "#161E30", sunk: "#121929", edge: "#273248", ink: "#EDF0F7", muted: "#97A1B6", faint: "#5D6880", accent: "#E0A23B", on: "#0E1422", red: "#F08A78" } },
  { name: "pal_garden", note: "pal_gardenNote",
    light: { g: "#E5ECC2", paper: "#DFEAD9", surface: "#F5F9F1", sunk: "#D1DFC9", edge: "#BACDB0", ink: "#18241A", muted: "#516355", faint: "#8EA090", accent: "#2F6B40", on: "#FFFFFF", red: "#B04028" },
    dark: { g: "#0F3220", paper: "#121814", surface: "#1A221C", sunk: "#161D18", edge: "#2C382F", ink: "#E6EEE7", muted: "#98A79B", faint: "#5F6D62", accent: "#7CC48F", on: "#121814", red: "#EF8070" } },
  { name: "pal_yorha", note: "pal_yorhaNote", sharp: true,
    light: { g: "#C9C09C", paper: "#DAD4BB", surface: "#E4DFCA", sunk: "#D1CAAE", edge: "#BDB59A", ink: "#3E3B33", muted: "#6B6656", faint: "#9C957E", accent: "#4E4B42", on: "#E4DFCA", red: "#9C3A26" },
    dark: { g: "#37342A", paper: "#25241F", surface: "#302E28", sunk: "#2A2924", edge: "#47443A", ink: "#D9D3BA", muted: "#A39C83", faint: "#6E6956", accent: "#CFC7A6", on: "#25241F", red: "#E08A6E" } },
  { name: "pal_sunset", note: "pal_sunsetNote",
    light: { g: "#F0C6E0", paper: "#F8E2D9", surface: "#FFF5F1", sunk: "#F0D3C7", edge: "#E4BFB1", ink: "#2A1521", muted: "#735A65", faint: "#AE949E", accent: "#A82A63", on: "#FFFFFF", red: "#A83A22" },
    dark: { g: "#3B1342", paper: "#170F22", surface: "#21162F", sunk: "#1C1328", edge: "#382848", ink: "#F4E9F2", muted: "#B09BB5", faint: "#6F5D78", accent: "#FF6FA8", on: "#170F22", red: "#FF8A78" } },
  { name: "pal_contrast", note: "pal_contrastNote", strong: true,
    light: { paper: "#FFFFFF", surface: "#FFFFFF", sunk: "#FFFFFF", edge: "#000000", ink: "#000000", muted: "#1A1A1A", faint: "#4D4D4D", accent: "#0037B3", on: "#FFFFFF", red: "#B00000" },
    dark: { paper: "#000000", surface: "#000000", sunk: "#000000", edge: "#FFFFFF", ink: "#FFFFFF", muted: "#E6E6E6", faint: "#B3B3B3", accent: "#FFD400", on: "#000000", red: "#FF7A7A" } },
];
/** Shown in this order, as in RoozPod; the saved number of each theme stays the same. */
export const THEME_ORDER = [0, 1, 6, 3, 2, 4, 7, 5];

// «Season»: spring green, summer gold, autumn coral, winter blue,
const SEASON_ACCENT = { light: ["#3D7F55", "#886000", "#B04F2E", "#3F6EA6"], dark: ["#86CF9F", "#E7BB5A", "#E0896A", "#93B9EC"] };
// and the far end of the window's gradient follows the season too.
const SEASON_GLOW = { light: ["#D5E7CC", "#EEDFB4", "#EED3C3", "#CFDDEE"], dark: ["#15301F", "#2E2610", "#33201A", "#132339"] };

/**
 * The season now, 0 spring … 3 winter, as in the Persian calendar RoozPod follows:
 * spring starts on 1 Farvardin (about 21 March), summer on 1 Tir (22 June),
 * autumn on 1 Mehr (23 September) and winter on 1 Dey (22 December).
 */
export function season(d = new Date()): number {
  const md = (d.getMonth() + 1) * 100 + d.getDate();
  if (md >= 1222 || md < 321) return 3;
  if (md >= 923) return 2;
  if (md >= 622) return 1;
  return 0;
}

export type Palette = Required<Colours>;

/** The colours of a theme for a season, light or dark. */
export function palette(theme: number, s: number, dark: boolean): Palette {
  const t = THEMES[theme] ?? THEMES[0];
  const mode = dark ? "dark" : "light";
  const p = { ...t[mode] };
  if (!p.accent) {
    p.accent = SEASON_ACCENT[mode][s];
    p.g = SEASON_GLOW[mode][s];
    p.on = dark ? t.dark.paper : "#FFFFFF";
  }
  p.g ??= p.paper;
  return p as Palette;
}

// The chosen theme, shared by every component that shows or changes it.
const KEY = "yorha.palette";
const listeners = new Set<() => void>();
const read = (): number => {
  try {
    const n = JSON.parse(localStorage.getItem(KEY) ?? "0");
    return Number.isInteger(n) && THEMES[n] ? n : 0;
  } catch {
    return 0;
  }
};
let current = read();
export function setThemeIndex(n: number) {
  current = THEMES[n] ? n : 0;
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* storage full or unavailable */
  }
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useThemeIndex = () => useSyncExternalStore(subscribe, () => current);

/** Puts a theme's colours on <html> as --t-… variables, with the YoRHa and high-contrast flags. */
export function applyPalette(dark: boolean, index = read(), s = season()) {
  const root = document.documentElement;
  for (const [k, v] of Object.entries(palette(index, s, dark))) root.style.setProperty(`--t-${k}`, v);
  root.dataset.sharp = THEMES[index]?.sharp ? "1" : "";
  root.dataset.strong = THEMES[index]?.strong ? "1" : "";
}
