// Visitor settings for OpenIDF: only the theme matters here (system, light or dark).
//
// Stormwatch and OpenIDF share one origin, so they share one storage key. The choice made in one
// app carries to the other. Stormwatch keeps more in the same object (units, start area, time
// format): this file never drops them. A write changes `theme` and leaves every other key as found.
// The key is the one in Stormwatch lib/settings.ts (SETTINGS_KEY) at commit c62d9c9.

export type ThemeChoice = "system" | "light" | "dark";
export const THEMES: ThemeChoice[] = ["system", "light", "dark"];

export const SETTINGS_KEY = "stormwatch-settings-v1";
const LEGACY_THEME_KEY = "stormwatch-theme";
export const SETTINGS_EVENT = "openidf-settings";

function parseTheme(v: unknown): ThemeChoice {
  return v === "light" || v === "dark" ? v : "system";
}

function readRaw(): Record<string, unknown> {
  try {
    const o = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    return o && typeof o === "object" && !Array.isArray(o) ? (o as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

let memoryTheme: ThemeChoice | null = null;

export function readTheme(): ThemeChoice {
  if (typeof window === "undefined") return "system";
  if (memoryTheme) return memoryTheme;
  const raw = readRaw();
  if (raw.theme !== undefined) return parseTheme(raw.theme);
  try {
    return parseTheme(localStorage.getItem(LEGACY_THEME_KEY));
  } catch {
    return "system";
  }
}

export function applyTheme(theme: ThemeChoice): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (theme === "system") delete root.dataset.theme;
  else root.dataset.theme = theme;
}

export function writeTheme(theme: ThemeChoice): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...readRaw(), theme }));
    memoryTheme = null;
  } catch {
    // Storage can be blocked (private windows): the choice then lasts for this page only.
    memoryTheme = theme;
  }
  applyTheme(theme);
  window.dispatchEvent(new Event(SETTINGS_EVENT));
}

export function subscribeTheme(onChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === SETTINGS_KEY || e.key === LEGACY_THEME_KEY) onChange();
  };
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  window.addEventListener(SETTINGS_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  mq.addEventListener("change", onChange);
  return () => {
    window.removeEventListener(SETTINGS_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
    mq.removeEventListener("change", onChange);
  };
}

/** Inline script for <head>: applies the saved theme and motion choice before first paint. */
export function bootScript(): string {
  return [
    "try{",
    "var d=document.documentElement,s={},t,m;",
    `try{s=JSON.parse(localStorage.getItem(${JSON.stringify(SETTINGS_KEY)})||"{}")||{}}catch(e){}`,
    `t=s.theme||localStorage.getItem(${JSON.stringify(LEGACY_THEME_KEY)});`,
    'if(t==="light"||t==="dark")d.dataset.theme=t;',
    "m=s.motion;",
    'if(m==="reduce"||m==="full")d.dataset.motion=m',
    "}catch(e){}",
  ].join("");
}
