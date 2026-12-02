"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { applyTheme, readTheme, subscribeTheme, THEMES, writeTheme, type ThemeChoice } from "@/lib/settings";

// Three modes, system (default), light and dark, as in Stormwatch. The choice is stored under the
// same key, so it carries across the suite switcher.

const LABEL: Record<ThemeChoice, string> = { system: "same as this device", light: "light", dark: "dark" };

/** The theme the visitor chose ("system" on the server and during hydration). */
export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(subscribeTheme, readTheme, () => "system" as ThemeChoice);
}

/** The theme actually on screen ("light" or "dark"). */
export function resolvedTheme(): "light" | "dark" {
  const t = document.documentElement.dataset.theme;
  if (t === "light" || t === "dark") return t;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
export function useResolvedTheme(): "light" | "dark" {
  useThemeChoice();
  return useSyncExternalStore(subscribeTheme, resolvedTheme, () => "light" as const);
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const choice = useThemeChoice();
  const next = THEMES[(THEMES.indexOf(choice) + 1) % THEMES.length];
  const Icon = choice === "system" ? Monitor : choice === "light" ? Sun : Moon;
  const label = `Theme: ${LABEL[choice]}. Switch to ${LABEL[next]}.`;
  return (
    <button
      type="button"
      onClick={() => {
        writeTheme(next);
        applyTheme(next);
      }}
      title={label}
      aria-label={label}
      className={`sw-tap sw-icon-btn ${className}`}
    >
      <Icon key={choice} size={16} aria-hidden className="sw-icon-swap" />
    </button>
  );
}
