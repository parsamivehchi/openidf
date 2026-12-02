// CSV of one station's published table, with the provenance a reader needs: source, version, release
// date, licence, station, units, and the "not a design value" line. Values are written as ECCC
// published them (null = empty cell). Plain module.
import type { IdfMeta, IdfStation } from "./types.ts";

export type StationMetric = "depth" | "intensity";

function field(v: string | number | null): string {
  if (v === null) return "";
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function buildStationCsv(meta: IdfMeta, st: IdfStation, metric: StationMetric, build: string): string {
  const table = metric === "depth" ? st.depth : st.rate;
  const unit = metric === "depth" ? "mm" : "mm/h";
  const lines = [
    `# Source: ${meta.source}, version ${meta.version}, released ${meta.released}`,
    `# URL: ${meta.url}`,
    `# Licence: ${meta.licence}`,
    `# Station: ${st.name} (${st.id}), ${st.prov}, ${st.lat}, ${st.lon}`,
    `# Units: ${metric === "depth" ? "rainfall depth in mm" : "rainfall intensity in mm/h"}`,
    "# Empty cell: not published",
    `# Build: ${build}`,
    "# Not a design value: check with a qualified professional.",
    ["Duration", ...meta.returnPeriods.map((rp) => `${rp}-yr ${unit}`)].map(field).join(","),
    ...meta.durations.map((d, i) => [d, ...meta.returnPeriods.map((_, k) => table[i]?.[k] ?? null)].map(field).join(",")),
  ];
  return lines.join("\r\n") + "\r\n";
}
