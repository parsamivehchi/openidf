"use client";

// Hyetograph (bars: rain depth in each step) with the cumulative curve over it, as inline SVG in
// theme tokens. Left axis: depth per step in mm. Right axis: cumulative depth in mm. Hover, touch or
// the arrow keys read one step; the page prints the same numbers as a table.

import { useEffect, useId, useRef, useState } from "react";
import type { Storm } from "@/lib/design-storm";
import { hm } from "@/lib/design-storm/export";

const M = { l: 44, r: 48, t: 24, b: 34 };

function niceMax(v: number): { max: number; ticks: number[] } {
  const raw = v / 4;
  const e = 10 ** Math.floor(Math.log10(raw));
  const f = raw / e;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e;
  const n = Math.ceil(v / step);
  return { max: n * step, ticks: Array.from({ length: n + 1 }, (_, i) => i * step) };
}

const hourLabel = hm;

export function HyetoChart({ storm, title }: { storm: Storm; title: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [w, setW] = useState(640);
  const [active, setActive] = useState<number | null>(null);
  const descId = useId();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setW(Math.max(260, Math.min(1200, Math.round(el.getBoundingClientRect().width))));
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const h = w < 480 ? 300 : 400;
  const pw = w - M.l - M.r;
  const ph = h - M.t - M.b;
  const n = storm.steps.length;
  const left = niceMax(storm.peakStep.depthMm * 1.05);
  // Headroom above the total, for the words that say it.
  const right = niceMax(storm.totalMm * 1.1);
  const bw = pw / n;
  // Drawing positions to two decimals: the server and the browser then write the same attributes.
  const px = (v: number) => Math.round(v * 100) / 100;
  const x = (min: number) => px(M.l + (min / storm.durationMin) * pw);
  const yl = (v: number) => px(M.t + (1 - v / left.max) * ph);
  const yr = (v: number) => px(M.t + (1 - v / right.max) * ph);
  const line = [`${x(0)},${yr(0)}`, ...storm.steps.map((s) => `${x(s.endMin).toFixed(1)},${yr(s.cumMm).toFixed(1)}`)].join(" ");
  const tickEvery = Math.max(1, Math.ceil(n / (w < 520 ? 6 : 12)));
  const labelMins = Array.from({ length: Math.floor(n / tickEvery) + 1 }, (_, i) => i * tickEvery * storm.stepMin).filter((m) => m <= storm.durationMin);

  const at = (clientX: number, rect: DOMRect) => Math.max(0, Math.min(n - 1, Math.floor(((clientX - rect.left - M.l) / pw) * n)));
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") setActive((a) => Math.min(n - 1, (a ?? -1) + 1));
    else if (e.key === "ArrowLeft") setActive((a) => Math.max(0, (a ?? n) - 1));
    else if (e.key === "Escape") setActive(null);
    else return;
    e.preventDefault();
  };
  const s = active === null ? null : storm.steps[active];
  const readout = s
    ? `${hourLabel(s.startMin)} to ${hourLabel(s.endMin)}: ${s.depthMm.toFixed(2)} mm in the step (${s.intensityMmH.toFixed(1)} mm/h), ${s.cumMm.toFixed(2)} mm so far`
    : "Hover, tap or use arrow keys to read a step.";

  return (
    <figure ref={ref} className="oi-chart">
      <svg
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        role="img"
        aria-label={title}
        aria-describedby={descId}
        tabIndex={0}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
        onPointerMove={(e) => setActive(at(e.clientX, e.currentTarget.getBoundingClientRect()))}
        onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
        onPointerDown={(e) => setActive(at(e.clientX, e.currentTarget.getBoundingClientRect()))}
      >
        {left.ticks.map((t) => (
          <g key={t}>
            <line className="oi-grid" x1={M.l} x2={w - M.r} y1={yl(t)} y2={yl(t)} />
            <text x={M.l - 6} y={yl(t) + 4} textAnchor="end">
              {+t.toFixed(2)}
            </text>
          </g>
        ))}
        {right.ticks.map((t) => (
          <text key={t} x={w - M.r + 6} y={yr(t) + 4} textAnchor="start" >
            {+t.toFixed(1)}
          </text>
        ))}
        {storm.steps.map((st) => (
          <rect
            key={st.index}
            x={x(st.startMin) + 0.5}
            y={yl(st.depthMm)}
            width={px(Math.max(1, bw - 1))}
            height={px(Math.max(0, yl(0) - yl(st.depthMm)))}
            rx={px(Math.min(2, bw * 0.3))}
            style={{ fill: "var(--accent)" }}
            opacity={(active ?? storm.peakStep.index) === st.index ? 1 : 0.6}
          />
        ))}
        <polyline points={line} fill="none" strokeWidth={2} strokeLinecap="round" style={{ stroke: "var(--muted)" }} />
        {/* The peak and the total, said on the drawing. */}
        <text
          x={x(storm.peakStep.startMin) + (x(storm.peakStep.startMin) > w / 2 ? -8 : bw + 8)}
          y={yl(storm.peakStep.depthMm) + 12}
          textAnchor={x(storm.peakStep.startMin) > w / 2 ? "end" : "start"}
          style={{ fill: "var(--text)", fontWeight: 600 }}
        >
          {storm.peakStep.depthMm.toFixed(2)} mm at {hourLabel(storm.peakStep.startMin)}
        </text>
        <text x={w - M.r - 4} y={yr(storm.totalMm) - 8} textAnchor="end">
          total {storm.totalMm.toFixed(2)} mm
        </text>
        {labelMins.map((m) => (
          <g key={m}>
            <line className="oi-axis" x1={x(m)} x2={x(m)} y1={h - M.b} y2={h - M.b + 4} />
            <text x={x(m)} y={h - M.b + 17} textAnchor="middle">
              {hourLabel(m)}
            </text>
          </g>
        ))}
        <line className="oi-axis" x1={M.l} x2={w - M.r} y1={h - M.b} y2={h - M.b} />
        <line className="oi-axis" x1={M.l} x2={M.l} y1={M.t} y2={h - M.b} />
        <text x={4} y={11}>
          mm/step
        </text>
        <text x={w - 4} y={11} textAnchor="end">
          total mm
        </text>
        <text x={M.l} y={h - 2}>
          time from the start of the storm
        </text>
      </svg>
      <figcaption id={descId} className="oi-readout tnum" aria-live="polite">
        {readout}
      </figcaption>
    </figure>
  );
}
