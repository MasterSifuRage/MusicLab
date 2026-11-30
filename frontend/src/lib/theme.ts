// Light / dark theme choice. Stored per browser (it is a display preference, like zoom), not per account.

export type Theme = "light" | "dark";

export const THEME_KEY = "musiclab.theme";
export const DEFAULT_THEME: Theme = "light";

export function readStoredTheme(): Theme {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "dark" || v === "light" ? v : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function storeTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* private mode: the choice just won't persist */
  }
}

/** Put the theme on <html data-theme>; CSS variables in styles/theme.css do the rest. */
export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}
