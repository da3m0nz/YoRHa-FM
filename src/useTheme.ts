import { useEffect, useLayoutEffect, useState } from "react";
import { useLocalState } from "./useLocalState";
import { appWindow } from "./platform";
import { applyPalette, season, useThemeIndex } from "./themes";

export type ThemeSetting = "system" | "light" | "dark";

const query = () => window.matchMedia("(prefers-color-scheme: dark)");

/** Light / dark / follow the system. Applies a `.dark` class on <html> and themes the native window. */
export function useTheme() {
  const [theme, setTheme] = useLocalState<ThemeSetting>("yorha.theme", "system");
  const [systemDark, setSystemDark] = useState(() => query().matches);

  useEffect(() => {
    const mq = query();
    const onChange = () => setSystemDark(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const dark = theme === "dark" || (theme === "system" && systemDark);

  const index = useThemeIndex();
  // The season can change while the app stays open: look again every hour.
  const [s, setS] = useState(season);
  useEffect(() => {
    const id = window.setInterval(() => setS(season()), 3_600_000);
    return () => window.clearInterval(id);
  }, []);

  // Layout effect: the class and colours must change in the same commit, so theme transitions capture them.
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    applyPalette(dark, index, s);
  }, [dark, index, s]);

  useEffect(() => {
    // Native title bar / traffic lights follow the chosen theme (null = system).
    appWindow().then((w) => w?.setTheme(theme === "system" ? null : theme).catch(() => {}));
  }, [theme]);

  return { theme, setTheme, dark };
}
