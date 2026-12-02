"use client";

import { useEffect } from "react";
import { applyTheme, readTheme, subscribeTheme } from "@/lib/settings";

// Keeps <html data-theme> in step with the saved choice, including changes made in another tab or
// in Stormwatch. The inline boot script in app/layout.tsx covers the first paint.
export function ThemeSync() {
  useEffect(() => {
    const apply = () => applyTheme(readTheme());
    apply();
    return subscribeTheme(apply);
  }, []);
  return null;
}
