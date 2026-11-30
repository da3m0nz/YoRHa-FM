import { isMac } from "./platform";
import type { TKey } from "./i18n";

/**
 * Keyboard shortcuts, user-editable. A combo is written like an accelerator:
 * modifiers then a KeyboardEvent.code, e.g. "CommandOrControl+Alt+KeyP".
 * "CommandOrControl" is ⌘ on macOS and Ctrl elsewhere.
 */
export type ShortcutScope = "global" | "app";

export type ShortcutAction =
  | "gToggle"
  | "gNext"
  | "gPrev"
  | "gShow"
  | "playPause"
  | "prev"
  | "next"
  | "volUp"
  | "volDown"
  | "mute"
  | "like"
  | "favorite"
  | "mini"
  | "palette";

export interface ShortcutDef {
  id: ShortcutAction;
  scope: ShortcutScope;
  label: TKey;
  desc: TKey;
  combo: string;
}

export const SHORTCUTS: ShortcutDef[] = [
  { id: "gToggle", scope: "global", label: "scPlayPause", desc: "scgToggleDesc", combo: "CommandOrControl+Alt+KeyP" },
  { id: "gNext", scope: "global", label: "shortcutNext", desc: "scgNextDesc", combo: "CommandOrControl+Alt+ArrowRight" },
  { id: "gPrev", scope: "global", label: "shortcutPrev", desc: "scgPrevDesc", combo: "CommandOrControl+Alt+ArrowLeft" },
  { id: "gShow", scope: "global", label: "shortcutShow", desc: "scgShowDesc", combo: "CommandOrControl+Alt+KeyY" },
  { id: "palette", scope: "app", label: "scPalette", desc: "scPaletteDesc", combo: "CommandOrControl+KeyK" },
  { id: "playPause", scope: "app", label: "scPlayPause", desc: "scPlayPauseDesc", combo: "Space" },
  { id: "prev", scope: "app", label: "prevStation", desc: "scPrevDesc", combo: "ArrowLeft" },
  { id: "next", scope: "app", label: "nextStation", desc: "scNextDesc", combo: "ArrowRight" },
  { id: "volUp", scope: "app", label: "scVolUp", desc: "scVolUpDesc", combo: "ArrowUp" },
  { id: "volDown", scope: "app", label: "scVolDown", desc: "scVolDownDesc", combo: "ArrowDown" },
  { id: "mute", scope: "app", label: "scMute", desc: "scMuteDesc", combo: "KeyM" },
  { id: "like", scope: "app", label: "like", desc: "scLikeDesc", combo: "KeyL" },
  { id: "favorite", scope: "app", label: "favorite", desc: "scFavoriteDesc", combo: "KeyF" },
  { id: "mini", scope: "app", label: "scMini", desc: "scMiniDesc", combo: "Shift+KeyM" },
];

export type ShortcutMap = Record<ShortcutAction, string>;

export const defaultShortcuts = () => Object.fromEntries(SHORTCUTS.map((s) => [s.id, s.combo])) as ShortcutMap;

const MODS = ["CommandOrControl", "Control", "Alt", "Shift"] as const;
const isModifierCode = (code: string) => /^(Meta|Control|Alt|Shift|OS)(Left|Right)?$/.test(code);

/** The combo a key press makes, or null for a bare modifier. */
export function comboFromEvent(e: KeyboardEvent): string | null {
  if (isModifierCode(e.code) || !e.code) return null;
  const mods: string[] = [];
  const cmd = isMac ? e.metaKey : e.ctrlKey;
  if (cmd) mods.push("CommandOrControl");
  if (isMac && e.ctrlKey) mods.push("Control");
  if (e.altKey) mods.push("Alt");
  if (e.shiftKey) mods.push("Shift");
  return [...mods, e.code].join("+");
}

/** Normalised order, so "Shift+Alt+KeyA" and "Alt+Shift+KeyA" compare equal. */
export function normalize(combo: string) {
  const parts = combo.split("+");
  const key = parts.pop() ?? "";
  return [...MODS.filter((m) => parts.includes(m)), key].join("+");
}

const KEY_NAMES: Record<string, string> = {
  Space: "Space",
  ArrowLeft: "←",
  ArrowRight: "→",
  ArrowUp: "↑",
  ArrowDown: "↓",
  Enter: "Enter",
  Escape: "Esc",
  Backspace: "⌫",
  Tab: "Tab",
  Comma: ",",
  Period: ".",
  Slash: "/",
  Semicolon: ";",
  Quote: "'",
  BracketLeft: "[",
  BracketRight: "]",
  Minus: "-",
  Equal: "=",
  Backquote: "`",
  Backslash: "\\",
};

/** "⌘⌥P" on macOS, "Ctrl+Alt+P" elsewhere. */
export function formatCombo(combo: string) {
  if (!combo) return "";
  const parts = combo.split("+");
  const code = parts.pop() ?? "";
  const key = KEY_NAMES[code] ?? code.replace(/^Key|^Digit|^Numpad/, "");
  const mac: Record<string, string> = { CommandOrControl: "⌘", Control: "⌃", Alt: "⌥", Shift: "⇧" };
  const win: Record<string, string> = { CommandOrControl: "Ctrl", Control: "Ctrl", Alt: "Alt", Shift: "Shift" };
  return isMac ? parts.map((m) => mac[m] ?? m).join("") + key : [...parts.map((m) => win[m] ?? m), key].join("+");
}

/** Global shortcuts need a modifier (or a function key) so they don't swallow normal typing. */
export const validGlobal = (combo: string) => combo.includes("+") || /^F\d{1,2}$/.test(combo);
