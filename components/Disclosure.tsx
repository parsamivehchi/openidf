"use client";

import { useState, type ReactNode } from "react";

/**
 * The one disclosure of the app: a native details element. `hint` is the current choice, shown
 * beside the title while it is closed. `defaultOpen` is read once, so the reader's own toggle sticks.
 */
export function Details({ summary, hint, defaultOpen = false, className = "", children }: { summary: ReactNode; hint?: ReactNode; defaultOpen?: boolean; className?: string; children: ReactNode }) {
  const [open] = useState(defaultOpen);
  return (
    <details className={`oi-details ${className}`} open={open || undefined}>
      <summary>
        <span>{summary}</span>
        {hint && <span className="oi-details-hint">{hint}</span>}
      </summary>
      <div className="oi-details-body">{children}</div>
    </details>
  );
}

/** The zone caveat, said once: short line, full reason one tap away. Shared by every page that picks a zone. */
export function ZoneCaveat() {
  return (
    <Details summary="Zone boundaries are only on the GHD report's map." hint="Why?" className="oi-zone-why">
      <p className="oi-aside">OpenIDF cannot tell which zone a place is in: the zone boundaries are drawn on maps in the GHD report and are not in the data files. Pick the zone from the report&apos;s map.</p>
    </Details>
  );
}
