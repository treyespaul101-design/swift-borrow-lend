import { useEffect, useState } from "react";

export type ThemeMode = "light" | "dark";
const KEY = "theme-mode";

function apply(mode: ThemeMode) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("light", mode === "light");
  root.classList.toggle("dark", mode === "dark");
}

export function readMode(): ThemeMode {
  if (typeof window === "undefined") return "dark";
  const v = window.localStorage.getItem(KEY);
  return v === "light" ? "light" : "dark";
}

export function useTheme() {
  const [mode, setModeState] = useState<ThemeMode>(() => readMode());

  useEffect(() => {
    apply(mode);
  }, [mode]);

  const setMode = (m: ThemeMode) => {
    window.localStorage.setItem(KEY, m);
    setModeState(m);
  };
  const toggle = () => setMode(mode === "dark" ? "light" : "dark");
  return { mode, setMode, toggle };
}
