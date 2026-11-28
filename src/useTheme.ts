import { useEffect, useLayoutEffect, useState } from "react";
import { useLocalState } from "./useLocalState";
import { appWindow } from "./platform";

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

  // Layout effect: the class must change in the same commit, so theme transitions capture it.
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    // Native title bar / traffic lights follow the chosen theme (null = system).
    appWindow().then((w) => w?.setTheme(theme === "system" ? null : theme).catch(() => {}));
  }, [theme]);

  return { theme, setTheme, dark };
}
