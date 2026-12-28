"use client";

// The start page card: one published value, read from two sliders or from the drawing itself. The
// drawing comes from the server (same geometry as the link preview) and rests on 1 h, 100 years.
// Only the published durations and return periods can be picked: nothing is read in between.

import Link from "next/link";
import { useRef, useState, type PointerEvent } from "react";
import type { HomePicture, PlotShares } from "@/lib/home/curves";
import { durationLabel } from "@/lib/compare";
import { Slider } from "@/components/Slider";
import { usePress } from "@/components/usePress";

/** The wide plot's width at 1200 px, its narrowest, in px: which axis labels fit is decided there. */
const WIDE_MIN = 396;

interface Props {
  pic: HomePicture;
  /** The same points as shares of the plot, for the wide drawing. */
  shares: PlotShares;
  pad: { l: number; r: number; t: number; b: number };
  minutes: number[];
  returnPeriods: number[];
  /** Rows are durations, columns return periods, as in the station file. */
  rate: (number | null)[][];
  depth: (number | null)[][];
  label: string;
  note: string;
}

export function HeroCurves({ pic, shares, pad, minutes, returnPeriods, rate, depth, label, note }: Props) {
  const [at, setAt] = useState({ d: minutes.indexOf(60), k: returnPeriods.indexOf(100) });
  const { d, k } = at;
  const area = useRef<HTMLDivElement>(null);
  const dur = durationLabel(minutes[d]);
  const mmh = rate[d][k];
  const mm = depth[d][k];
  const spoken = `${dur}, ${returnPeriods[k]} years: ${mmh === null ? "not published" : `${mmh.toFixed(1)} mm/h`}`;

  function pick(points: [number, number][][], x: number, y: number) {
    const nearest = (n: number, far: (i: number) => number) => Array.from({ length: n }, (_, i) => i).reduce((best, i) => (far(i) < far(best) ? i : best), 0);
    const nd = nearest(minutes.length, (i) => Math.abs(points[0][i][0] - x));
    const nk = nearest(points.length, (i) => Math.abs(points[i][nd][1] - y));
    if (nd !== d || nk !== k) setAt({ d: nd, k: nk });
  }

  function point(e: PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * pic.w;
    const y = ((e.clientY - box.top) / box.height) * pic.h;
    pick(pic.curves.map((c) => c.points), x, y);
  }

  function pointWide(e: PointerEvent<HTMLDivElement>) {
    const box = area.current?.getBoundingClientRect();
    if (box) pick(shares.points, (e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
  }

  // A mouse reads as it passes, as before; a finger only on a tap, so scrolling changes nothing.
  const press = usePress<SVGSVGElement>(point, (e) => e.pointerType === "mouse" && point(e));
  const pressWide = usePress<HTMLDivElement>(pointWide, (e) => e.pointerType === "mouse" && pointWide(e));

  function drawing() {
    const { w, h, curves, guides } = pic;
    const [px, py] = curves[k].points[d];
    // Line-end labels: the outer two and the picked one, pushed apart so they never touch.
    const ends = [0, curves.length - 1, k]
      .filter((i, n, all) => all.indexOf(i) === n)
      .map((i) => ({ i, y: curves[i].points[minutes.length - 1][1] + 4 }))
      .sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 16) ends[i].y = ends[i - 1].y + 16;

    // The duration axis: its two ends, and the chosen duration under the point. An end gives way when
    // the chosen one comes near it.
    const axis = [
      { x: pad.l, text: durationLabel(minutes[0]), anchor: "start" as const, room: 66 },
      { x: w - pad.r, text: durationLabel(minutes[minutes.length - 1]), anchor: "end" as const, room: 54 },
    ].filter((a) => Math.abs(a.x - px) > a.room);
    const chosen: "start" | "middle" | "end" = d === 0 ? "start" : d === minutes.length - 1 ? "end" : "middle";

    return (
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} className="oi-home-chart" {...press}>
        {guides.map((g) => (
          <g key={g.label}>
            <line x1={pad.l} x2={w - pad.r} y1={g.y} y2={g.y} className="oi-home-guide" />
            <text x="0" y={g.y + 4}>
              {g.label}
            </text>
          </g>
        ))}
        {curves.map((c, i) => (
          <path key={c.years} d={c.d} pathLength={1} stroke={`var(--idf-${i})`} className="oi-home-curve" data-step={i} data-on={i === k ? "" : undefined} />
        ))}
        <path d={`M${pad.l} ${py}H${px}V${h - pad.b}`} fill="none" className="oi-home-cross" />
        <circle cx={px} cy={py} r="11" fill={`var(--idf-${k})`} opacity="0.25" />
        <circle cx={px} cy={py} r="5.5" fill={`var(--idf-${k})`} stroke="var(--panel)" strokeWidth="2" />
        {ends.map((e) => (
          <text key={e.i} x={w - pad.r + 8} y={e.y} data-on={e.i === k ? "" : undefined}>
            {returnPeriods[e.i]} y
          </text>
        ))}
        {axis.map((a) => (
          <text key={a.text} x={a.x} y={h - 4} textAnchor={a.anchor}>
            {a.text}
          </text>
        ))}
        <text x={px} y={h - 4} textAnchor={chosen} data-on="">
          {dur}
        </text>
      </svg>
    );
  }

  // From 1200 px the card is as wide as the room left, at a size the server cannot know. So nothing here is
  // drawn at a size: words and points are placed in percent of the plot, and only the curves stretch.
  function wideDrawing() {
    const pct = (share: number) => `${Math.round(share * 10000) / 100}%`;
    const [sx, sy] = shares.points[k][d];
    // Line-end labels, top to bottom; CSS keeps each at least 16 px under the one above, at any height.
    const ends = [0, shares.points.length - 1, k]
      .filter((i, n, all) => all.indexOf(i) === n)
      .map((i) => ({ i, y: shares.points[i][minutes.length - 1][1] }))
      .sort((a, b) => a.y - b.y)
      .reduce<{ i: number; top: string }[]>((out, e) => {
        const above = out[out.length - 1];
        return [...out, { i: e.i, top: above ? `max(${pct(e.y)}, calc(${above.top} + 16px))` : pct(e.y) }];
      }, []);
    const chosen = d === 0 ? "start" : d === minutes.length - 1 ? "end" : "middle";

    return (
      <div role="img" aria-label={label} className="oi-home-plot" {...pressWide}>
        <div ref={area} className="oi-home-area">
          <svg>
            {shares.guides.map((g) => (
              <line key={g.label} x1="0" x2="100%" y1={pct(g.y)} y2={pct(g.y)} className="oi-home-guide" />
            ))}
          </svg>
          <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="oi-home-lines">
            {shares.points.map((c, i) => (
              <path key={returnPeriods[i]} d={c.map(([x, y], n) => `${n === 0 ? "M" : "L"}${Math.round(x * 10000) / 10} ${Math.round(y * 10000) / 10}`).join(" ")} vectorEffect="non-scaling-stroke" stroke={`var(--idf-${i})`} className="oi-home-curve" data-on={i === k ? "" : undefined} />
            ))}
          </svg>
          <svg>
            <line x1="0" x2={pct(sx)} y1={pct(sy)} y2={pct(sy)} className="oi-home-cross" />
            <line x1={pct(sx)} x2={pct(sx)} y1={pct(sy)} y2="100%" className="oi-home-cross" />
            <circle cx={pct(sx)} cy={pct(sy)} r="11" fill={`var(--idf-${k})`} opacity="0.25" />
            <circle cx={pct(sx)} cy={pct(sy)} r="5.5" fill={`var(--idf-${k})`} stroke="var(--panel)" strokeWidth="2" />
          </svg>
          {shares.guides.map((g) => (
            <span key={g.label} className="oi-home-tick" data-at="guide" style={{ top: pct(g.y) }}>
              {g.label}
            </span>
          ))}
          {ends.map((e) => (
            <span key={e.i} className="oi-home-tick" data-at="line" style={{ top: e.top }} data-on={e.i === k ? "" : undefined}>
              {returnPeriods[e.i]} y
            </span>
          ))}
          {sx * WIDE_MIN > 66 && (
            <span className="oi-home-tick" data-at="start" style={{ left: 0 }}>
              {durationLabel(minutes[0])}
            </span>
          )}
          {(1 - sx) * WIDE_MIN > 54 && (
            <span className="oi-home-tick" data-at="end" style={{ left: "100%" }}>
              {durationLabel(minutes[minutes.length - 1])}
            </span>
          )}
          <span className="oi-home-tick" data-at={chosen} style={{ left: pct(sx) }} data-on="">
            {dur}
          </span>
        </div>
      </div>
    );
  }

  return (
    <figure className="oi-home-card">
      <div>
        <p className="oi-read-what">
          {dur}, {returnPeriods[k]} year return period
        </p>
        <p className="oi-read-value">
          {mmh === null ? "Not published" : mmh.toFixed(1)}
          {mmh !== null && <small>mm/h</small>}
        </p>
        <p className="oi-read-what">{mm === null ? "No depth published" : `${mm.toFixed(1)} mm in ${dur}`}</p>
      </div>
      {drawing()}
      {wideDrawing()}
      <div className="oi-home-sliders">
        <Slider id="hero-d" name="Duration" max={minutes.length - 1} value={d} text={dur} spoken={spoken} ticks={["5 min", "1 h", "24 h"]} onChange={(v) => setAt({ d: v, k })} />
        <Slider id="hero-k" name="Return period" max={returnPeriods.length - 1} value={k} text={`${returnPeriods[k]} years`} spoken={spoken} ticks={["2 y", "25 y", "200 y"]} onChange={(v) => setAt({ d, k: v })} />
      </div>
      <figcaption>
        <Link href={`/station/${pic.stationId}`}>{pic.station}</Link>, ECCC version {pic.version}. {note}
      </figcaption>
    </figure>
  );
}
