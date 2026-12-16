export type ThemeChoice = "light" | "dark" | "system";

const STORAGE_KEY = "ai-office-theme";
const listeners = new Set<() => void>();
let choice: ThemeChoice = "system";
let loaded = false;

export function subscribeTheme(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function themeChoice(): ThemeChoice {
  if (typeof window === "undefined") return "system";
  if (!loaded) {
    const stored = localStorage.getItem(STORAGE_KEY);
    choice = stored === "light" || stored === "dark" || stored === "system" ? stored : "system";
    loaded = true;
  }
  return choice;
}

export function serverThemeChoice(): ThemeChoice {
  return "system";
}

export function applyTheme(next: ThemeChoice = themeChoice()) {
  const dark = next === "dark" || (next === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
}

export function setThemeChoice(next: ThemeChoice) {
  choice = next;
  loaded = true;
  localStorage.setItem(STORAGE_KEY, next);
  applyTheme(next);
  listeners.forEach((listener) => listener());
}
