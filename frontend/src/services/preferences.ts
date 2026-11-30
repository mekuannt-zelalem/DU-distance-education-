/**
 * User interface preferences (theme, density, notifications, language)
 * persisted in localStorage and applied to the document root so CSS can react.
 */

export type ThemeMode = "light" | "dark";
export type Density = "comfortable" | "compact";

export type Preferences = {
  theme: ThemeMode;
  density: Density;
  language: string;
  emailUpdates: boolean;
  pushUpdates: boolean;
};

const STORAGE_KEY = "dudems.preferences";

export const defaultPreferences: Preferences = {
  theme: "light",
  density: "comfortable",
  language: "English",
  emailUpdates: true,
  pushUpdates: false
};

/** Read the stored preferences, falling back to defaults for any missing key. */
export function loadPreferences(): Preferences {
  if (typeof window === "undefined") return defaultPreferences;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultPreferences;
    const parsed = JSON.parse(raw) as Partial<Preferences>;
    return { ...defaultPreferences, ...parsed };
  } catch {
    return defaultPreferences;
  }
}

/** Persist preferences and apply the theme/density attributes to <html>. */
export function savePreferences(preferences: Preferences): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  applyPreferences(preferences);
}

/** Apply the theme and density to the document root without persisting. */
export function applyPreferences(preferences: Preferences): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = preferences.theme;
  root.dataset.density = preferences.density;
}

/** Called once on app start so the stored theme is active before first paint. */
export function initPreferences(): Preferences {
  const preferences = loadPreferences();
  applyPreferences(preferences);
  return preferences;
}
