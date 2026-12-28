"use client";

// The start page card: one published value, read from two sliders or from the drawing itself. The
// drawing comes from the server (same geometry as the link preview) and rests on 1 h, 100 years.
// Only the published durations and return periods can be picked: nothing is read in between.

import Link from "next/link";
import { useState, type PointerEvent, type Ref } from "react";
import { useWideDrawing } from "@/components/home/useWideDrawing";
import type { HomePicture } from "@/lib/home/curves";
import { durationLabel } from "@/lib/compare";
import { Slider } from "@/components/Slider";
import { usePress } from "@/components/usePress";

interface Props {
  pic: HomePicture;
  /** The same curves laid out for the wide card from 1200 px, so the first frame needs no script. */
  wide: HomePicture;
  pad: { l: number; r: number; t: number; b: number };
  minutes: number[];
  returnPeriods: number[];
  /** Rows are durations, columns return periods, as in the station file. */
  rate: (number | null)[][];
  depth: (number | null)[][];
  label: string;
  note: string;
}

export function HeroCurves({ pic, wide, pad, minutes, returnPeriods, rate, depth, label, note }: Props) {
  const [at, setAt] = useState({ d: minutes.indexOf(60), k: returnPeriods.indexOf(100) });
  const { d, k } = at;
  const [wideRef, wideShown] = useWideDrawing(wide, pad);
  const dur = durationLabel(minutes[d]);
  const mmh = rate[d][k];
  const mm = depth[d][k];
  const spoken = `${dur}, ${returnPeriods[k]} years: ${mmh === null ? "not published" : `${mmh.toFixed(1)} mm/h`}`;

  function point(e: PointerEvent<SVGSVGElement>) {
    // The drawing under the pointer carries its own size.
    const { width: w, height: h } = e.currentTarget.viewBox.baseVal;
    const { curves } = w === pic.w && h === pic.h ? pic : wideShown;
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * w;
    const y = ((e.clientY - box.top) / box.height) * h;
    const nearest = (n: number, far: (i: number) => number) => Array.from({ length: n }, (_, i) => i).reduce((best, i) => (far(i) < far(best) ? i : best), 0);
    const nd = nearest(minutes.length, (i) => Math.abs(curves[0].points[i][0] - x));
    const nk = nearest(curves.length, (i) => Math.abs(curves[i].points[nd][1] - y));
    if (nd !== d || nk !== k) setAt({ d: nd, k: nk });
  }

  // A mouse reads as it passes, as before; a finger only on a tap, so scrolling changes nothing.
  const press = usePress<SVGSVGElement>(point, (e) => e.pointerType === "mouse" && point(e));

  function drawing(shape: HomePicture, className: string, ref?: Ref<SVGSVGElement>) {
    const { w, h, curves, guides } = shape;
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
      <svg ref={ref} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} className={className} {...press}>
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
      {drawing(pic, "oi-home-chart")}
      {drawing(wideShown, "oi-home-chart oi-home-chart-wide", wideRef)}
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
