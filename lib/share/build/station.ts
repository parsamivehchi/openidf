// Share pictures: one ECCC station. Curves and depth table, every number the page shows, formatted the
// way the page formats it (one decimal, "n/a" for a value ECCC does not publish).
import type { IdfMeta, IdfStation } from "../../idf/types.ts";
import { num } from "../../num.ts";
import { titleCase } from "../format.ts";
import type { BentoSpec, Tile } from "../types.ts";
import { ecccSourceLine, ecccVersionLine } from "./common.ts";

export type StationView = "intensity" | "depth";

export function buildStationSpec(meta: IdfMeta, st: IdfStation, view: StationView, url: string): BentoSpec {
  const table = view === "depth" ? st.depth : st.rate;
  const unit = view === "depth" ? "mm" : "mm/h";
  const tiles: Tile[] = [];
  tiles.push({
    id: "curves",
    kind: "curves",
    label: `Rain ${view === "depth" ? "depth" : "intensity"} by duration, one line per return period`,
    unit,
    minutes: meta.durationsMin,
    series: meta.returnPeriods.map((rp, k) => ({ label: `${rp} y`, color: k, values: meta.durationsMin.map((_, i) => table[i]?.[k] ?? null) })),
    first: meta.durations[0],
    last: meta.durations[meta.durations.length - 1],
    w: 2,
    h: 2,
    narrowH: 4,
    fullRowIn: ["square", "tall"],
    og: { w: 4, h: 2 },
  });
  tiles.push({
    id: "table",
    kind: "table",
    label: "Rainfall depth (mm) by duration and return period",
    head: ["", ...meta.returnPeriods.map((rp) => `${rp} y`)],
    rows: meta.durations.map((d, i) => [d, ...meta.returnPeriods.map((_, k) => num(st.depth[i]?.[k] ?? null, 1))]),
    note: "n/a = not published",
    w: 2,
    h: 2,
    narrowH: 5,
    hideIn: ["square"],
    fullRowIn: ["square", "tall"],
  });
  tiles.push({
    id: "record",
    kind: "text",
    label: "The record",
    lines: [
      `Station ${st.id}, ${st.prov}. Record ${st.firstYear ?? "n/a"} to ${st.lastYear ?? "n/a"}, ${st.nYears ?? "n/a"} years. Fitting method: ${st.method ?? "not published"}.`,
      `Position ${st.lat}, ${st.lon} (whole minutes, about 1 to 2 km). Elevation ${st.elevationM === null ? "not published" : `${st.elevationM} m`}.`,
    ],
    w: 4,
    h: 1,
    narrowH: 1,
    hideIn: ["square"],
    fullRowIn: ["square", "tall"],
  });
  return {
    kind: "Station curves",
    title: `${titleCase(st.name)}, ${st.prov}`,
    where: `Environment and Climate Change Canada IDF station ${st.id}`,
    when: `Published values, version ${meta.version}, released ${meta.released}. Unit: ${unit}`,
    tiles,
    source: ecccSourceLine(meta, st),
    retrieved: ecccVersionLine(meta),
    url,
    fileStem: `station-${st.name}-${st.id}-${view}`,
  };
}
