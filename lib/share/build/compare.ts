// Share pictures: an ECCC station beside a GHD zone. Same comparison as the page.
import { compareGrids, durationLabel, type Comparison } from "../../compare.ts";
import { currentGrid, type Metric } from "../../ghd/ghd-idf.ts";
import type { IdfMeta, IdfStation } from "../../idf/types.ts";
import { num } from "../../num.ts";
import { clean, titleCase } from "../format.ts";
import type { BentoSpec, Tile } from "../types.ts";
import { ecccVersionLine, ghdSourceLine, ghdVersionLine } from "./common.ts";

export interface CompareChoice {
  zone: string;
  metric: Metric;
  /** Requested return period; the page falls back to 100, then the first shared one. */
  rp: number | null;
}

/** The comparison the page draws, and the return period it settles on. */
export function compareFor(meta: IdfMeta, st: IdfStation, c: CompareChoice): { cmp: Comparison; rp: number; k: number } {
  const g = currentGrid(c.zone, c.metric);
  const cmp = compareGrids({ minutes: meta.durationsMin, returnPeriods: meta.returnPeriods, values: c.metric === "depth" ? st.depth : st.rate }, { minutes: g.minutes, returnPeriods: g.returnPeriods, values: g.values });
  const rps = cmp.returnPeriods;
  const rp = c.rp !== null && rps.includes(c.rp) ? c.rp : rps.includes(100) ? 100 : (rps[0] ?? 100);
  return { cmp, rp, k: rps.indexOf(rp) };
}

export function buildCompareSpec(meta: IdfMeta, st: IdfStation, c: CompareChoice, url: string): BentoSpec {
  const unit = c.metric === "depth" ? "mm" : "mm/h";
  const { cmp, rp, k } = compareFor(meta, st, c);
  const name = titleCase(st.name);
  // The longest duration where both sides publish a value, for the two big numbers.
  let last = -1;
  cmp.rows.forEach((r, i) => {
    if (r.eccc[k] !== null && r.ghd[k] !== null) last = i;
  });
  const tiles: Tile[] = [];
  tiles.push({
    id: "eccc",
    kind: "stat",
    label: `ECCC station${last >= 0 ? `, ${durationLabel(cmp.rows[last].minutes)}` : ""}`,
    value: last >= 0 ? num(cmp.rows[last].eccc[k], 1) : "n/a",
    unit,
    note: `Station ${st.id}, ${rp} year`,
    tone: "accent",
    w: 1,
    h: 1,
    narrowH: 3,
    og: { w: 1, h: 2 },
  });
  tiles.push({
    id: "ghd",
    kind: "stat",
    label: `GHD zone ${c.zone}${last >= 0 ? `, ${durationLabel(cmp.rows[last].minutes)}` : ""}`,
    value: last >= 0 ? num(cmp.rows[last].ghd[k], 2) : "n/a",
    unit,
    note: `Zone ${c.zone}, ${rp} year`,
    note2: last >= 0 && cmp.rows[last].ratio[k] !== null ? `GHD / ECCC = ${num(cmp.rows[last].ratio[k], 2)}` : "No ratio: not published",
    w: 1,
    h: 1,
    narrowH: 3,
    og: { w: 1, h: 2 },
  });
  tiles.push({
    id: "curves",
    kind: "curves",
    label: `${c.metric === "depth" ? "Rainfall depth" : "Rainfall intensity"} by duration, ${rp} year`,
    unit,
    minutes: cmp.rows.map((r) => r.minutes),
    series: [
      { label: "ECCC", color: 7, values: cmp.rows.map((r) => r.eccc[k]) },
      { label: "GHD", color: 8, dashed: true, values: cmp.rows.map((r) => r.ghd[k]) },
    ],
    first: durationLabel(cmp.rows[0].minutes),
    last: durationLabel(cmp.rows[cmp.rows.length - 1].minutes),
    w: 2,
    h: 2,
    narrowH: 4,
    fullRowIn: ["square", "tall"],
    og: { w: 2, h: 2 },
  });
  tiles.push({
    id: "table",
    kind: "table",
    label: `Side by side at ${rp} years (${unit})`,
    head: ["", "ECCC", "GHD", "GHD / ECCC"],
    rows: cmp.rows.map((r) => [durationLabel(r.minutes), num(r.eccc[k], 1), num(r.ghd[k], 2), num(r.ratio[k], 2)]),
    note: "n/a = not published on a side",
    w: 2,
    h: 2,
    narrowH: 5,
    hideIn: ["square"],
    fullRowIn: ["square", "tall"],
  });
  return {
    kind: "ECCC beside GHD",
    title: `${name}, ${st.prov} beside Metro Vancouver zone ${c.zone}`,
    where: `ECCC station ${st.id} and GHD rainfall zone ${c.zone}, ${rp} year return period`,
    when: `ECCC version ${meta.version}, released ${meta.released}. GHD (2025). Ratio is GHD divided by ECCC`,
    tiles,
    source: clean(`Source (ECCC): ${meta.source}, version ${meta.version}, released ${meta.released}. File: ${st.file}. ${ghdSourceLine(false).replace(/^Source: /, "Source (GHD): ")}`),
    retrieved: `${ecccVersionLine(meta)}; ${ghdVersionLine()}`,
    url,
    fileStem: `compare-${st.name}-${st.id}-zone-${c.zone}-${c.metric}`,
  };
}
