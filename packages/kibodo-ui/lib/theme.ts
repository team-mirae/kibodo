/** The color theme: follow the system, or force light or dark. */
export type Theme = "system" | "light" | "dark";

export const themes: readonly Theme[] = ["system", "light", "dark"];

export function toTheme(value: unknown): Theme {
  return value === "light" || value === "dark" ? value : "system";
}

/** The settings key the theme is stored under, also read before the first paint. */
export const themeSettingsKey = "kibodo.theme";

/** Writes the theme onto <html>, where tokens.less picks it up. */
export function applyTheme(
  theme: Theme,
  root = document.documentElement,
): void {
  if (theme === "system") {
    delete root.dataset.theme;
  } else {
    root.dataset.theme = theme;
  }
}

/**
 * Applies the stored theme before the app loads, so a dark page does not
 * flash light. Inlined into the page head as is: keep it small and plain.
 */
export const themeBootScript = `try{var t=JSON.parse(localStorage.getItem("settings")||"{}")[${JSON.stringify(themeSettingsKey)}];if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;
