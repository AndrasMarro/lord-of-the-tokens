export type Theme = "light" | "dark";

const THEME_STORAGE_KEY = "lott_theme";

export function detectInitialTheme(): Theme {
  if (import.meta.env.DEV && typeof window !== "undefined") {
    const query = window.location.search + window.location.hash;
    if (query.includes("theme=dark")) return "dark";
    if (query.includes("theme=light")) return "light";
  }

  try {
    const saved =
      typeof localStorage !== "undefined"
        ? localStorage.getItem(THEME_STORAGE_KEY)
        : null;
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Ignore storage access errors
  }

  return "light";
}

export function applyTheme(theme: Theme): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    }
  } catch {
    // Ignore storage access errors
  }
  if (typeof document !== "undefined") {
    document.documentElement.dataset.theme = theme;
  }
}
