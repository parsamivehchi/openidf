// Files for a design storm: EPA SWMM 5 rain gauge time series, CSV and JSON. Every file opens with
// the source, method, return period, duration, step, units, build and "Not a design value".
// Plain module. Dashes are written as plain hyphens.
import { reversals } from "./methods.ts";
import type { Storm } from "./methods.ts";
import type { StormSource } from "./sources.ts";
import { CHOW, KEIFER_CHU } from "./references.ts";

export const NOT_DESIGN = "Not a design value: check with a qualified professional.";

/** Nominal start of every exported storm. A design storm has no calendar date; SWMM needs one. */
export const NOMINAL_START = { year: 2000, month: 1, day: 1, hour: 0, minute: 0 } as const;

export interface ExportContext {
  source: StormSource;
  /** Which curve the storm was built on. */
  curveKind: "published" | "fit";
  /** IDF depth for the storm duration on the curve the storm used, and on the published curve. */
  referenceMm: number;
  publishedMm: number;
  build: string;
}

/** Said on the page and in every file when a climate scenario is on. */
export const CLIMATE_NOTE = "Under 24 h, OpenIDF applies the GHD 24 h multiplier. GHD gives multipliers for 24, 48 and 72 h only.";

/** Said under the chart and in every file when a published-curve Chicago storm has small steps away from the peak. */
export const REVERSAL_NOTE = "Small steps away from the peak sit where the curve passes a published duration.";
export function reversalNote(storm: Storm, source: StormSource, curveKind: "published" | "fit"): string | null {
  if (curveKind !== "published" || reversals(storm).length === 0) return null;
  return `${REVERSAL_NOTE}${source.fit ? " Use Fitted for a smooth storm." : ""}`;
}

export function txt(s: string): string {
  return String(s).replace(new RegExp("[\\u2013\\u2014]", "g"), "-").replace(/\s+/g, " ").trim();
}

/** Up to 4 decimals, trailing zeros trimmed. */
export function fmt(v: number, d = 4): string {
  let s = v.toFixed(d);
  if (s.includes(".")) s = s.replace(/0+$/, "").replace(/\.$/, "");
  return s === "-0" ? "0" : s;
}

export function methodName(m: Storm["method"]): string {
  return m === "chicago" ? `Chicago (${KEIFER_CHU.short})` : "Alternating block";
}

/** Minutes from the start as a clock reading: 570 -> "9:30", 715 -> "11:55". Files keep minutes. */
export function hm(min: number): string {
  const t = Math.round(min);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

function hours(min: number): string {
  return `${fmt(min / 60, 3)} h`;
}

export function headerLines(storm: Storm, c: ExportContext): string[] {
  const L: string[] = [];
  c.source.provenance.forEach((p, i) => L.push(i === 0 ? `Source: ${txt(p)}` : txt(p)));
  L.push(`Curve: ${c.curveKind === "published" ? `${c.source.climate ? "climate-adjusted" : "published"} depths joined in log-log` : "ECCC fitted relation R = A * T^B (Table 3)"}`);
  const cl = c.source.climate;
  if (cl) {
    L.push(`Climate: ${cl.scenario} scenario, ${cl.horizon} horizon (${cl.years}); multipliers ${cl.multipliers.map((m) => `${m.duration.replace("hr", " h")} ${m.value === null ? "n/a" : fmt(m.value, 3)}`).join(", ")}`);
    L.push(CLIMATE_NOTE);
  }
  L.push(`Method: ${methodName(storm.method)}${storm.peakR === null ? "" : `, peak position r = ${fmt(storm.peakR, 3)} (0 = start, 1 = end)`}`);
  L.push(`Reference: ${storm.method === "chicago" ? `${KEIFER_CHU.full} ${KEIFER_CHU.url}` : CHOW.full}`);
  L.push(`Return period: ${c.source.returnPeriod} years`);
  L.push(`Duration: ${hours(storm.durationMin)}`);
  L.push(`Step: ${storm.stepMin} min`);
  L.push("Units: depth in mm per step, intensity in mm/h");
  L.push(`IDF depth for the duration on the curve used: ${fmt(c.referenceMm, 3)} mm; storm total: ${fmt(storm.totalMm, 3)} mm`);
  if (c.curveKind === "fit") L.push(`Published depth for the same duration: ${fmt(c.publishedMm, 3)} mm (the fitted relation does not reproduce it exactly)`);
  const rn = reversalNote(storm, c.source, c.curveKind);
  if (rn) L.push(rn);
  if (storm.extendedBelowMin) L.push("The curve's first published slope was carried below the shortest published duration for the part of the storm nearest the peak.");
  L.push(`Build: ${txt(c.build)}`);
  L.push(NOT_DESIGN);
  return L;
}

/** SWMM gauge name: letters, digits and underscores only. */
export function swmmStation(slug: string): string {
  const s = slug.replace(/[^A-Za-z0-9_]/g, "_");
  return s === "" ? "STORM" : s;
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * EPA SWMM 5 rain gauge file (user-prepared format): "<GAUGE> <YYYY> <MM> <DD> <HH> <mm> <depth mm>",
 * one line per step, stamped at the START of the step, depth in mm for that step. Use rain format
 * VOLUME and a recording interval equal to the step. Lines starting with ";" are comments.
 */
export function swmmDat(storm: Storm, c: ExportContext): string {
  const g = swmmStation(c.source.slug);
  const L = headerLines(storm, c).map((l) => `; ${l}`);
  L.push("; SWMM rain gauge file: gauge, year, month, day, hour, minute, rain depth in mm for the step.");
  L.push("; Each line is stamped at the START of its step. Set the gauge rain format to VOLUME and the recording interval to the step above.");
  L.push(`; The start ${NOMINAL_START.year}-${pad(NOMINAL_START.month)}-${pad(NOMINAL_START.day)} 00:00 is a nominal date: a design storm has no calendar date. Match your simulation start to it.`);
  const start = Date.UTC(NOMINAL_START.year, NOMINAL_START.month - 1, NOMINAL_START.day, NOMINAL_START.hour, NOMINAL_START.minute);
  for (const s of storm.steps) {
    const d = new Date(start + s.startMin * 60_000);
    L.push(`${g} ${d.getUTCFullYear()} ${pad(d.getUTCMonth() + 1)} ${pad(d.getUTCDate())} ${pad(d.getUTCHours())} ${pad(d.getUTCMinutes())} ${fmt(s.depthMm, 4)}`);
  }
  return L.join("\r\n") + "\r\n";
}

/** Reads the data lines of a SWMM rain file back: { gauge, startMin from the first line, depth per line }. */
export function parseSwmmDat(text: string): { gauge: string; stamps: { minutes: number; depthMm: number }[] } {
  const stamps: { minutes: number; depthMm: number }[] = [];
  let gauge = "";
  let first: number | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "" || line.startsWith(";")) continue;
    const p = line.split(/\s+/);
    if (p.length !== 7) throw new Error(`Not a SWMM rain line: ${line}`);
    const t = Date.UTC(Number(p[1]), Number(p[2]) - 1, Number(p[3]), Number(p[4]), Number(p[5])) / 60_000;
    if (first === null) first = t;
    gauge = gauge || p[0];
    if (p[0] !== gauge) throw new Error("More than one gauge in the file.");
    stamps.push({ minutes: t - first, depthMm: Number(p[6]) });
  }
  return { gauge, stamps };
}

function field(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function csv(storm: Storm, c: ExportContext): string {
  const L = headerLines(storm, c).map((l) => `# ${l}`);
  L.push(["step", "start_min", "end_min", "depth_mm", "intensity_mm_h", "cumulative_mm"].join(","));
  for (const s of storm.steps) L.push([s.index + 1, s.startMin, s.endMin, fmt(s.depthMm, 4), fmt(s.intensityMmH, 4), fmt(s.cumMm, 4)].map(field).join(","));
  return L.join("\r\n") + "\r\n";
}

export function json(storm: Storm, c: ExportContext): string {
  return (
    JSON.stringify(
      {
        tool: "OpenIDF design storm",
        build: txt(c.build),
        notDesignValue: NOT_DESIGN,
        source: c.source.provenance.map(txt),
        label: txt(c.source.label),
        curve: c.curveKind,
        climate: c.source.climate
          ? { scenario: c.source.climate.scenario, horizon: c.source.climate.horizon, horizonYears: c.source.climate.years, multipliers: Object.fromEntries(c.source.climate.multipliers.map((m) => [m.duration, m.value])), note: CLIMATE_NOTE }
          : null,
        method: storm.method,
        peakPosition: storm.peakR,
        returnPeriodYears: c.source.returnPeriod,
        durationMin: storm.durationMin,
        stepMin: storm.stepMin,
        units: { depth: "mm per step", intensity: "mm/h", time: "minutes from the start of the storm" },
        idfDepthMm: c.referenceMm,
        publishedDepthMm: c.publishedMm,
        totalMm: storm.totalMm,
        note: reversalNote(storm, c.source, c.curveKind),
        extendedBelowShortestPublished: storm.extendedBelowMin,
        steps: storm.steps.map((s) => ({ startMin: s.startMin, endMin: s.endMin, depthMm: Number(fmt(s.depthMm, 4)), intensityMmH: Number(fmt(s.intensityMmH, 4)), cumulativeMm: Number(fmt(s.cumMm, 4)) })),
      },
      null,
      1,
    ) + "\n"
  );
}

/** "openidf_storm_<source>_<rp>yr_<hours>h_<step>min_<method>.<ext>" */
export function fileName(storm: Storm, c: ExportContext, ext: "dat" | "csv" | "json"): string {
  return `openidf_storm_${c.source.slug}_${c.source.returnPeriod}yr_${fmt(storm.durationMin / 60, 2)}h_${storm.stepMin}min_${storm.method === "chicago" ? "chicago" : "altblock"}.${ext}`;
}
