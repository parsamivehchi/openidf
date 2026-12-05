// Share pictures: a design storm. The storm is the one the page built (lib/design-storm/resolve.ts);
// every number here is read from it and formatted the way the page formats it.
import type { Storm, StormSource } from "../../design-storm/index.ts";
import { CHOW, KEIFER_CHU } from "../../design-storm/references.ts";
import { clean, titleCase } from "../format.ts";
import type { BentoSpec, Tile } from "../types.ts";
import { ECCC_LICENCE_LINE, ecccSourceLine, ghdVersionLine } from "./common.ts";
import type { IdfMeta } from "../../idf/types.ts";

export interface StormShare {
  source: StormSource;
  storm: Storm;
  curveKind: "published" | "fit";
  referenceMm: number;
  rp: number;
  dur: number;
  step: number;
  /** ECCC file meta when the source is a station (for the version line), else null. */
  meta: IdfMeta | null;
  /** The ECCC archive file name, for a station. */
  file: string | null;
}

export function buildStormSpec(s: StormShare, url: string): BentoSpec {
  const { source, storm } = s;
  const chicagoM = storm.method === "chicago";
  const methodName = chicagoM ? `Chicago (${KEIFER_CHU.short})` : "Alternating block";
  const tiles: Tile[] = [];
  tiles.push({
    id: "hyeto",
    kind: "hyeto",
    label: `Rain depth per ${s.step} minutes (bars) and running total (line)`,
    stepMm: storm.steps.map((x) => x.depthMm),
    cumMm: storm.steps.map((x) => x.cumMm),
    peakIndex: storm.peakStep.index,
    first: "0 h",
    last: `${s.dur} h`,
    w: 4,
    h: 2,
    narrowH: 3,
    fullRowIn: ["square", "tall"],
    og: { w: 3, h: 2 },
  });
  tiles.push({
    id: "total",
    kind: "stat",
    label: "Storm total",
    value: storm.totalMm.toFixed(2),
    unit: "mm",
    note: `IDF depth for ${s.dur} h: ${s.referenceMm.toFixed(2)} mm`,
    tone: "accent",
    w: 1,
    h: 1,
    narrowH: 2,
    og: { w: 1, h: 1 },
  });
  tiles.push({
    id: "peak",
    kind: "stat",
    label: "Peak step",
    value: storm.peakStep.depthMm.toFixed(2),
    unit: "mm",
    note: `in ${s.step} min, ${storm.peakStep.intensityMmH.toFixed(1)} mm/h, from ${(storm.peakStep.startMin / 60).toFixed(2)} h`,
    w: 1,
    h: 1,
    narrowH: 2,
    og: { w: 1, h: 1 },
  });
  tiles.push({
    id: "params",
    kind: "text",
    label: "Method and parameters",
    lines: [
      `${methodName}${storm.peakR === null ? "" : `, peak position r = ${storm.peakR.toFixed(2)} (0 = start, 1 = end)`}.`,
      `${s.rp} year return period, ${s.dur} hour storm, ${s.step} minute steps, ${storm.steps.length} steps.`,
      `Curve: ${s.curveKind === "published" ? "published depths joined in log-log" : "ECCC fitted relation R = A T^B"}.`,
    ],
    w: 2,
    h: 1,
    narrowH: 2,
    fullRowIn: ["square", "tall"],
  });
  return {
    kind: "Design storm",
    title: `${source.kind === "eccc" ? titleCase(source.label) : source.label}: ${s.rp} year, ${s.dur} hour storm`,
    where: `${methodName}, ${s.step} minute steps`,
    when: s.meta ? "ECCC rainfall IDF data" : "GHD (2025) data files",
    tiles,
    // An ECCC storm names the agency, the data set and its version once; the licence is its own line. A GHD storm cites GHD.
    source: clean(`${s.meta ? ecccSourceLine(s.meta) : `Source: ${source.provenance.map((x) => x.replace(/\.$/, "")).join(". ")}.`} Method: ${chicagoM ? KEIFER_CHU.full : CHOW.full}`),
    ...(s.meta ? { licence: ECCC_LICENCE_LINE } : {}),
    retrieved: s.meta ? "" : ghdVersionLine(),
    url,
    fileStem: `storm-${source.slug}-${s.rp}y-${s.dur}h-${chicagoM ? "chicago" : "block"}`,
  };
}
