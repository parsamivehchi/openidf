// Keys for the station field's list of matches. Pure, so `node --test` covers it.

export interface ComboState {
  open: boolean;
  /** Index of the lit match. */
  active: number;
  /** How many matches are listed. */
  count: number;
}

/** What a key does, or null when the field and its form should handle it as usual. */
export function comboKey(key: string, s: ComboState): { open: boolean; active: number; pick?: number } | null {
  if (key === "Escape") return s.open ? { open: false, active: 0 } : null;
  if (s.count === 0) return null;
  if (key === "ArrowDown" || key === "ArrowUp") {
    if (!s.open) return { open: true, active: 0 };
    return { open: true, active: (s.active + (key === "ArrowDown" ? 1 : s.count - 1)) % s.count };
  }
  if (key === "Enter" && s.open) return { open: false, active: s.active, pick: s.active };
  return null;
}
