import { useEffect, useState } from "react";

export type ThemeMode = "light" | "dark" | "system";
const KEY = "theme-mode";

function systemPrefersDark() {
  return typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: dark)").matches;
}

function apply(mode: ThemeMode) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const dark = mode === "dark" || (mode === "system" && systemPrefersDark());
  root.classList.toggle("light", !dark);
  root.classList.toggle("dark", dark);
}

export function readMode(): ThemeMode {
  if (typeof window === "undefined") return "dark";
  const v = window.localStorage.getItem(KEY) as ThemeMode | null;
  return v ?? "dark";
}

export function useTheme() {
  const [mode, setModeState] = useState<ThemeMode>(() => readMode());

  useEffect(() => {
    apply(mode);
    if (mode !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => apply("system");
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [mode]);

  const setMode = (m: ThemeMode) => {
    window.localStorage.setItem(KEY, m);
    setModeState(m);
  };
  return { mode, setMode };
}
