"use client";

// Copied from Stormwatch components/shell/Segmented.tsx at commit c62d9c9 (parsamivehchi/stormwatch).

import type { LucideIcon } from "lucide-react";

// A row of choices where exactly one is picked. Native radio buttons underneath, so arrow keys,
// screen readers and forms all work without extra code.

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
  /** Shown as a tooltip. */
  hint?: string;
}

export function Segmented<T extends string>({
  name,
  label,
  value,
  options,
  onChange,
  full = false,
}: {
  /** Radio group name, unique on the page. */
  name: string;
  /** Spoken name of the group. */
  label: string;
  value: T;
  options: SegmentedOption<T>[];
  onChange: (value: T) => void;
  /** Stretch to the full width with equal parts. */
  full?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={`sw-seg ${full ? "sw-seg-full" : ""}`}>
      {options.map((o) => {
        const Icon = o.icon;
        const checked = value === o.value;
        return (
          <label key={o.value} className="sw-seg-item" data-checked={checked ? "" : undefined} title={o.hint}>
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={checked}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {Icon && <Icon size={15} aria-hidden />}
            <span>{o.label}</span>
          </label>
        );
      })}
    </div>
  );
}
