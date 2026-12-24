"use client";

// Log-log chart of rainfall against duration, as inline SVG: published points are markers, lines
// join them, and a gap (null) breaks the line instead of being filled in. Hover, touch or the arrow
// keys read the values at one duration (only a press, a tap or a key changes the chosen value); the page also prints the same numbers as a table.

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { durationLabel } from "@/lib/compare";
import { usePress } from "@/components/usePress";

export interface ChartSeries {
  key: string;
  label: string;
  /** A CSS colour, normally a var(--oi-sN) slot. */
  color: string;
  dashed?: boolean;
  /** One value per entry of `minutes`; null = not published. */
  values: (number | null)[];
}

/** One published value: a duration and a series (a return period). */
export interface Pick2 {
  d: number;
  k: number;
}

interface Props {
  /** The value shown elsewhere on the page. Its line is thicker and its point marked; a press moves it. */
  pick?: Pick2;
  onPick?: (p: Pick2) => void;
  /** The lowest series the down arrow reaches: a scenario's own lines stay among themselves. */
  floor?: number;
  /** Tint the gap between the first two series. */
  band?: boolean;
  title: string;
  unit: string;
  minutes: number[];
  series: ChartSeries[];
  decimals?: number;
}

const MARGIN = { l: 50, r: 58, t: 22, b: 34 };

function useBoxWidth(): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [w, setW] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setW(Math.max(260, Math.min(1200, Math.round(el.getBoundingClientRect().width))));
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** 1, 2, 5 times a power of ten, inside [lo, hi]. */
function niceTicks(lo: number, hi: number): number[] {
  const out: number[] = [];
  for (let e = Math.floor(Math.log10(lo)) - 1; e <= Math.ceil(Math.log10(hi)) + 1; e++) {
    for (const m of [1, 2, 5]) {
      const v = m * 10 ** e;
      if (v >= lo && v <= hi) out.push(v);
    }
  }
  return out;
}

const fmt = (v: number | null, d: number) => (v === null ? "not published" : v.toFixed(d));

export function IdfChart({ title, unit, minutes, series, decimals = 1, pick, onPick, floor = 0, band = false }: Props) {
  const [boxRef, w] = useBoxWidth();
  const [active, setActive] = useState<number | null>(null);
  const descId = useId();
  const h = w < 480 ? 300 : pick && w >= 640 ? 460 : 380;
  // Room for the longest name at a line's end ("100 y high"), so no label is cut.
  const M = useMemo(() => ({ ...MARGIN, r: Math.max(MARGIN.r, 14 + Math.max(0, ...series.map((s) => s.label.length)) * 7) }), [series]);
  const pw = w - M.l - M.r;
  const ph = h - M.t - M.b;

  const geo = useMemo(() => {
    const xmin = Math.log(minutes[0]);
    const xmax = Math.log(minutes[minutes.length - 1]);
    const all = series.flatMap((s) => s.values).filter((v): v is number => v !== null && v > 0);
    const lo = all.length ? Math.min(...all) / 1.15 : 1;
    const hi = all.length ? Math.max(...all) * 1.15 : 10;
    const ymin = Math.log(lo);
    const ymax = Math.log(hi);
    // Rounded: the server and the browser can differ in the last digit of a logarithm, and this chart is
    // drawn by both.
    const at = (n: number) => Math.round(n * 100) / 100;
    const x = (m: number) => at(M.l + ((Math.log(m) - xmin) / (xmax - xmin)) * pw);
    const y = (v: number) => at(M.t + (1 - (Math.log(v) - ymin) / (ymax - ymin)) * ph);
    return { x, y, ticks: niceTicks(lo, hi), empty: all.length === 0 };
  }, [minutes, series, pw, ph, M]);

  // End labels, pushed apart so they never overlap.
  const labels = useMemo(() => {
    const ends = series
      .map((s) => {
        let i = s.values.length - 1;
        while (i >= 0 && s.values[i] === null) i--;
        return i < 0 ? null : { key: s.key, label: s.label, color: s.color, y: geo.y(s.values[i] as number) };
      })
      .filter((e): e is { key: string; label: string; color: string; y: number } => e !== null)
      .sort((a, b) => a.y - b.y);
    const GAP = 14;
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < GAP) ends[i].y = ends[i - 1].y + GAP;
    // Keep the last label above the axis, then move the ones above it up to match.
    const floor = h - M.b - 6;
    if (ends.length && ends[ends.length - 1].y > floor) {
      ends[ends.length - 1].y = floor;
      for (let i = ends.length - 2; i >= 0; i--) if (ends[i + 1].y - ends[i].y < GAP) ends[i].y = ends[i + 1].y - GAP;
    }
    return ends;
  }, [series, geo, h, M]);

  function nearestIndex(clientX: number, rect: DOMRect): number {
    const px = clientX - rect.left;
    let best = 0;
    let bd = Infinity;
    minutes.forEach((m, i) => {
      const d = Math.abs(geo.x(m) - px);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  }

  /** The hand over the drawing: read the values at the nearest duration, choosing nothing. */
  function peek(e: React.PointerEvent<SVGSVGElement>) {
    setActive(nearestIndex(e.clientX, e.currentTarget.getBoundingClientRect()));
  }

  /** A press or a tap: the nearest duration, and with a pick the nearest line there. */
  function point(e: React.PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const d = nearestIndex(e.clientX, rect);
    setActive(d);
    if (!pick || !onPick) return;
    const py = e.clientY - rect.top;
    let k = pick.k;
    let best = Infinity;
    series.forEach((s, i) => {
      const v = s.values[d];
      if (v !== null && v > 0 && Math.abs(geo.y(v) - py) < best) {
        best = Math.abs(geo.y(v) - py);
        k = i;
      }
    });
    if (d !== pick.d || k !== pick.k) onPick({ d, k });
  }

  const press = usePress<SVGSVGElement>(point, peek, () => setActive(null));

  const onKey = (e: React.KeyboardEvent) => {
    if (pick && onPick) {
      const d = e.key === "ArrowRight" ? Math.min(minutes.length - 1, pick.d + 1) : e.key === "ArrowLeft" ? Math.max(0, pick.d - 1) : e.key === "Home" ? 0 : e.key === "End" ? minutes.length - 1 : pick.d;
      const k = e.key === "ArrowUp" ? Math.min(series.length - 1, pick.k + 1) : e.key === "ArrowDown" ? Math.max(floor, pick.k - 1) : pick.k;
      if (!["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return;
      setActive(d);
      onPick({ d, k });
      e.preventDefault();
      return;
    }
    if (e.key === "ArrowRight") setActive((a) => Math.min(minutes.length - 1, (a ?? -1) + 1));
    else if (e.key === "ArrowLeft") setActive((a) => Math.max(0, (a ?? minutes.length) - 1));
    else if (e.key === "Escape") setActive(null);
    else return;
    e.preventDefault();
  };

  const readout =
    active === null
      ? "Hover, tap or use arrow keys to read a value."
      : `${durationLabel(minutes[active])}: ` + series.map((s) => `${s.label} ${fmt(s.values[active], decimals)}`).join(", ") + ` (${unit})`;

  if (geo.empty) return <div className="oi-gap">No values are published for this selection, so there is nothing to draw.</div>;

  return (
    <figure ref={boxRef} className="oi-chart">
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
        {...press}
        onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
      >
        {geo.ticks.map((t) => (
          <g key={t}>
            <line className="oi-grid" x1={M.l} x2={w - M.r} y1={geo.y(t)} y2={geo.y(t)} />
            <text x={M.l - 6} y={geo.y(t) + 4} textAnchor="end">
              {t}
            </text>
          </g>
        ))}
        {minutes.map((m, i) => (
          <g key={m}>
            <line className="oi-axis" x1={geo.x(m)} x2={geo.x(m)} y1={h - M.b} y2={h - M.b + 4} />
            {/* Every second label on narrow screens so they never collide. */}
            {(w >= 520 || i % 2 === 0 || i === minutes.length - 1) && (
              <text x={geo.x(m)} y={h - M.b + 17} textAnchor="middle">
                {durationLabel(m).replace(" min", "m").replace(" h", "h")}
              </text>
            )}
          </g>
        ))}
        <line className="oi-axis" x1={M.l} x2={w - M.r} y1={h - M.b} y2={h - M.b} />
        <line className="oi-axis" x1={M.l} x2={M.l} y1={M.t} y2={h - M.b} />
        <text x={M.l} y={h - 2} textAnchor="start">
          duration, log scale
        </text>
        <text x={4} y={12}>
          {unit}
        </text>
        {band && series.length === 2 && (
          <polygon
            fill={series[1].color}
            opacity={0.12}
            points={[0, 1]
              .flatMap((n) => {
                const both = minutes.flatMap((m, i) => {
                  const a = series[0].values[i];
                  const b = series[1].values[i];
                  return a !== null && b !== null && a > 0 && b > 0 ? [`${geo.x(m)},${geo.y(n === 0 ? a : b)}`] : [];
                });
                return n === 0 ? both : both.reverse();
              })
              .join(" ")}
          />
        )}
        {active !== null && active !== pick?.d && <line x1={geo.x(minutes[active])} x2={geo.x(minutes[active])} y1={M.t} y2={h - M.b} stroke="var(--text)" strokeWidth={1} opacity={0.35} />}
        {series.map((s, si) => {
          const on = !pick || pick.k === si;
          const runs: { m: number; v: number }[][] = [];
          let cur: { m: number; v: number }[] = [];
          s.values.forEach((v, i) => {
            if (v === null || v <= 0) {
              if (cur.length) runs.push(cur);
              cur = [];
            } else cur.push({ m: minutes[i], v });
          });
          if (cur.length) runs.push(cur);
          return (
            <g key={s.key} stroke={s.color} fill={s.color}>
              {runs.map((r, ri) => (
                <polyline
                  key={ri}
                  fill="none"
                  strokeWidth={!pick || !on ? 2 : 4}
                  strokeDasharray={s.dashed ? "6 4" : undefined}
                  points={r.map((p) => `${geo.x(p.m).toFixed(1)},${geo.y(p.v).toFixed(1)}`).join(" ")}
                />
              ))}
              {runs.flat().map((p) => (
                <circle key={p.m} cx={geo.x(p.m)} cy={geo.y(p.v)} r={pick ? (on ? 3 : 2) : active !== null && minutes[active] === p.m ? 4 : 2.5} stroke="none" />
              ))}
            </g>
          );
        })}
        {(() => {
          const v = pick ? series[pick.k]?.values[pick.d] : null;
          if (!pick || v === null || v === undefined || v <= 0) return null;
          const px = geo.x(minutes[pick.d]);
          const py = geo.y(v);
          return (
            <g>
              <path d={`M${M.l} ${py}H${px}V${h - M.b}`} fill="none" stroke="var(--muted)" strokeDasharray="2 4" />
              <circle cx={px} cy={py} r={11} fill={series[pick.k].color} opacity={0.25} />
              <circle cx={px} cy={py} r={5.5} fill={series[pick.k].color} stroke="var(--panel)" strokeWidth={2} />
            </g>
          );
        })()}
        {labels.map((l) => (
          <text key={l.key} x={w - M.r + 8} y={l.y + 4} style={pick && series[pick.k]?.key === l.key ? { fill: "var(--text)", fontWeight: 600 } : undefined}>
            {l.label}
          </text>
        ))}
      </svg>
      <figcaption id={descId} className="oi-readout tnum" aria-live="polite">
        {readout}
      </figcaption>
    </figure>
  );
}

export function Legend({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  return (
    <ul className="oi-legend">
      {items.map((i) => (
        <li key={i.label} style={{ color: i.color }}>
          <span className="oi-swatch" data-dash={i.dashed ? "" : undefined} />
          <span style={{ color: "var(--text)" }}>{i.label}</span>
        </li>
      ))}
    </ul>
  );
}
