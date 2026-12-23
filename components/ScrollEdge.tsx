"use client";

// The scrolling box around a wide table. While columns remain to the right it shades that edge and
// says which ones. Without scripts the table still scrolls; only the shade and the line are missing.

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { moreNote } from "@/lib/table-more";

export function ScrollEdge({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [edge, setEdge] = useState({ note: "", scrolled: false });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el || el.clientWidth === 0) return;
    const right = el.getBoundingClientRect().left + el.clientLeft + el.clientWidth;
    // At the far end nothing is left, whatever a fraction of a pixel says about the last column.
    const atEnd = el.scrollLeft >= el.scrollWidth - el.clientWidth - 2;
    const hidden = atEnd ? [] : [...el.querySelectorAll("thead th")].filter((th) => th.getBoundingClientRect().right > right + 1).map((th) => th.textContent ?? "");
    const next = { note: moreNote(hidden), scrolled: el.scrollLeft > 0 };
    setEdge((e) => (e.note === next.note && e.scrolled === next.scrolled ? e : next));
  }, []);

  // The observer reports once when it starts, and again when a closed section holding the table opens.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [measure]);

  return (
    <div className="oi-wide" data-more={edge.note ? "" : undefined} data-scrolled={edge.scrolled ? "" : undefined}>
      <p className="oi-wide-note" aria-hidden>
        {edge.note}
      </p>
      <div className="oi-wide-frame">
        <div ref={ref} onScroll={measure} className="oi-scroll" tabIndex={0} role="region" aria-label={label}>
          {children}
        </div>
      </div>
    </div>
  );
}
