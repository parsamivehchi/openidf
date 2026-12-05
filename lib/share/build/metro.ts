// Share pictures: the Metro Vancouver (GHD 2025) zone view. Same grids as the page, same decimals.
import { AEP_LABELS, DURATION_MINUTES, HORIZON_YEARS, RETURN_PERIODS, ZONES, currentGrid, futureGrid, type Horizon, type Metric, type Scenario } from "../../ghd/ghd-idf.ts";
import { durationLabel } from "../../compare.ts";
import { num } from "../../num.ts";
import type { BentoSpec, Tile } from "../types.ts";
import { climateText, ghdSourceLine, ghdVersionLine } from "./common.ts";

export interface MetroChoice {
  zone: string;
  metric: Metric;
  /** One return period, or null for all. */
  rp: number | null;
  scen: Scenario | null;
  hor: Horizon;
}

export function buildMetroSpec(c: MetroChoice, url: string): BentoSpec {
  const unit = c.metric === "depth" ? "mm" : "mm/h";
  const name = c.metric === "depth" ? "Rainfall depth" : "Rainfall intensity";
  const cur = currentGrid(c.zone, c.metric);
  const fut = c.scen ? futureGrid(c.zone, c.metric, c.hor, c.scen) : null;
  const shown = c.rp ? [c.rp] : RETURN_PERIODS;
  const colIdx = (r: number) => RETURN_PERIODS.indexOf(r);
  const rows = cur.durations.map((_, i) => durationLabel(DURATION_MINUTES[i]));
  const series = shown.map((r) => ({ label: `${r} y`, color: colIdx(r), values: cur.values.map((row) => row[colIdx(r)]) }));
  if (fut) for (const r of shown) series.push({ label: `${r} y ${c.scen}`, color: colIdx(r), values: fut.values.map((row) => row[colIdx(r)]), dashed: true } as (typeof series)[number]);
  const tiles: Tile[] = [];
  tiles.push({
    id: "curves",
    kind: "curves",
    label: `${name} by duration, zone ${c.zone}${fut ? " (dashed: climate-adjusted)" : ""}`,
    unit,
    minutes: DURATION_MINUTES,
    series,
    first: durationLabel(DURATION_MINUTES[0]),
    last: durationLabel(DURATION_MINUTES[DURATION_MINUTES.length - 1]),
    w: 2,
    h: 2,
    narrowH: 4,
    fullRowIn: ["square", "tall"],
    og: { w: 4, h: 2 },
  });
  // The table shows the climate-adjusted grid when a scenario is chosen (the chart carries both), else the current climate.
  const grid = fut ?? cur;
  const cols = c.rp ? [c.rp] : RETURN_PERIODS;
  tiles.push({
    id: "table",
    kind: "table",
    label: `${name} (${unit}), ${climateText(c.scen, c.hor)}`,
    head: ["", ...cols.map((r) => `${r} y`)],
    rows: rows.map((lab, i) => [lab, ...cols.map((r) => num(grid.values[i][colIdx(r)], 2))]),
    note: "n/a = the data gives no value",
    w: 2,
    h: 2,
    narrowH: 5,
    hideIn: ["square"],
    fullRowIn: ["square", "tall"],
  });
  tiles.push({
    id: "choice",
    kind: "text",
    label: "What this shows",
    lines: [
      `GHD rainfall zone ${c.zone} of ${ZONES.length}. ${name} in ${unit}. ${c.rp ? `Return period ${c.rp} years (${AEP_LABELS[colIdx(c.rp)]} AEP).` : "All seven return periods."}`,
      c.scen ? `Climate: ${c.scen} scenario, ${c.hor === "midterm" ? "mid-term" : "long-term"} (${HORIZON_YEARS[c.hor]}). Solid lines are the current climate, dashed lines the GHD climate-adjusted values.` : "Climate: current. No climate scenario chosen.",
    ],
    w: 4,
    h: 1,
    narrowH: 2,
    hideIn: ["square"],
    fullRowIn: ["square", "tall"],
  });
  return {
    kind: "Metro Vancouver IDF",
    title: `Metro Vancouver zone ${c.zone}`,
    where: `${name}, ${climateText(c.scen, c.hor)}`,
    when: `GHD (2025) regional curves, ${c.rp ? `${c.rp} year` : "all return periods"}`,
    tiles,
    source: ghdSourceLine(!!c.scen),
    retrieved: ghdVersionLine(),
    url,
    fileStem: `metro-zone-${c.zone}-${c.metric}${c.scen ? `-${c.scen}-${c.hor}` : ""}`,
  };
}
