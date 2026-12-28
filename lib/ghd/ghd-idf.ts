// Copied from the repository parsamivehchi/water-mivehchi (src/lib/hydro/ghd-idf.ts) at commit 87297cd.
// The only edits: the two JSON imports below are relative paths with import attributes, so that
// `node --test` can load this file without a bundler, and two comments name the earlier tool in
// plain words. Everything else is unchanged, including the citation text. The data files in data/ghd/ are byte for byte copies of src/data in that repository.
// GHD (2025) Metro Vancouver IDF Curve Update: pure computation over the two verbatim data files in
// src/data. Ported from an earlier Python tool (calculators/idf_calculator.py and
// climate_factors.py) so the numbers match that tool, including its rounding order:
//   depth     = round2(quantile * weighted_average_mm)            (mm)
//   intensity = round2(quantile * weighted_average_mm / (minutes / 60))   (mm/h, from the unrounded depth)
//   future depth     = round2(round2(depth) * dP)
//   future intensity = round2(round2(depth) * dP / (minutes / 60))
// dP is the GHD 24 h / 48 h / 72 h delta; every duration up to 24 h uses the 24 h delta (that tool's
// rule). Unlike that tool, a missing delta returns null (shown as n/a), never a silent 1.0.
import idfRaw from "../../data/ghd/ghd-dimensionless-idf.json" with { type: "json" };
import deltaRaw from "../../data/ghd/ghd-climate-deltas.json" with { type: "json" };

interface IdfFile {
  description: string;
  source: string;
  aep_labels: string[];
  return_periods: number[];
  durations: string[];
  duration_minutes: number[];
  zones: Record<string, { weighted_average_mm: number[]; quantiles: Record<string, number[]> }>;
}
interface DeltaFile {
  description: string;
  source: string;
  horizon_years: Record<string, string>;
  deltas: Record<string, Record<string, Record<string, Record<string, Record<string, number>>>>>;
}

const IDF = idfRaw as IdfFile;
const DELTAS = deltaRaw as DeltaFile;

export type Horizon = "midterm" | "longterm";
export type Scenario = "moderate" | "high";
export type Metric = "depth" | "intensity";

export const ZONES: string[] = Object.keys(IDF.zones);
export const AEP_LABELS: string[] = IDF.aep_labels;
export const RETURN_PERIODS: number[] = IDF.return_periods;
export const DURATION_LABELS: string[] = IDF.durations;
export const DURATION_MINUTES: number[] = IDF.duration_minutes;
export const HORIZONS: Horizon[] = ["midterm", "longterm"];
export const SCENARIOS: Scenario[] = ["moderate", "high"];
export const HORIZON_YEARS: Record<string, string> = DELTAS.horizon_years;
export const IDF_SOURCE = { description: IDF.description, pages: IDF.source };
export const DELTA_SOURCE = { description: DELTAS.description, pages: DELTAS.source };
export const DELTA_DURATIONS = ["24hr", "48hr", "72hr"] as const;

/** Two-decimal rounding the way the earlier Python tool does it. */
export function round2(x: number): number {
  // toFixed rounds an exact tie (a value whose binary expansion ends in 5 at the third decimal,
  // e.g. 282.625) up; Python rounds it to even. Match Python so the numbers equal that tool.
  const exact = Math.abs(x).toFixed(40);
  const dot = exact.indexOf(".");
  if (/^50*$/.test(exact.slice(dot + 3))) {
    const down = Number(exact.slice(0, dot + 3));
    const lastDigit = Number(exact[dot + 2]);
    const r = lastDigit % 2 === 0 ? down : Number((down + 0.01).toFixed(2));
    return x < 0 ? -r : r;
  }
  return Number(x.toFixed(2));
}

export function isZone(v: unknown): v is string {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(IDF.zones, v);
}
export function isHorizon(v: unknown): v is Horizon {
  return v === "midterm" || v === "longterm";
}
export function isScenario(v: unknown): v is Scenario {
  return v === "moderate" || v === "high";
}

/** Return period (years) to the AEP label used as the data key, e.g. 100 -> "1%". */
export function aepLabelFor(rp: number): string | null {
  const i = RETURN_PERIODS.indexOf(rp);
  return i < 0 ? null : AEP_LABELS[i];
}

/** Weighted-average mean annual maximum (mm), one per duration, verbatim from the data. */
export function indexRain(zone: string): number[] {
  return IDF.zones[zone].weighted_average_mm;
}
/** Dimensionless quantile, verbatim from the data. */
export function quantile(zone: string, aep: string, durationIndex: number): number {
  return IDF.zones[zone].quantiles[aep][durationIndex];
}

export interface IdfCell {
  depth_mm: number;
  intensity_mmhr: number;
}

export function idfCell(zone: string, durationIndex: number, aep: string): IdfCell {
  const depth = quantile(zone, aep, durationIndex) * indexRain(zone)[durationIndex];
  return {
    depth_mm: round2(depth),
    intensity_mmhr: round2(depth / (DURATION_MINUTES[durationIndex] / 60)),
  };
}

/** Which GHD delta duration applies to a duration in minutes. */
export function deltaDurationFor(minutes: number): (typeof DELTA_DURATIONS)[number] {
  if (minutes <= 1440) return "24hr";
  if (minutes <= 2880) return "48hr";
  return "72hr";
}

/** dP verbatim from the data, or null when the data has no such entry. */
export function delta(zone: string, deltaDuration: string, aep: string, horizon: Horizon, scenario: Scenario): number | null {
  const v = DELTAS.deltas[deltaDuration]?.[scenario]?.[horizon]?.[zone]?.[aep];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

export interface FutureCell {
  delta: number;
  depth_mm: number;
  intensity_mmhr: number;
}

export function futureCell(zone: string, durationIndex: number, aep: string, horizon: Horizon, scenario: Scenario): FutureCell | null {
  const minutes = DURATION_MINUTES[durationIndex];
  const d = delta(zone, deltaDurationFor(minutes), aep, horizon, scenario);
  if (d === null) return null;
  const base = idfCell(zone, durationIndex, aep).depth_mm;
  const fut = base * d;
  return { delta: d, depth_mm: round2(fut), intensity_mmhr: round2(fut / (minutes / 60)) };
}

/** Rows are durations, columns follow RETURN_PERIODS. null marks a value the data does not give. */
export interface IdfGrid {
  durations: string[];
  minutes: number[];
  returnPeriods: number[];
  values: (number | null)[][];
}

export function currentGrid(zone: string, metric: Metric): IdfGrid {
  return {
    durations: DURATION_LABELS,
    minutes: DURATION_MINUTES,
    returnPeriods: RETURN_PERIODS,
    values: DURATION_LABELS.map((_, i) =>
      AEP_LABELS.map((aep) => {
        const c = idfCell(zone, i, aep);
        return metric === "depth" ? c.depth_mm : c.intensity_mmhr;
      }),
    ),
  };
}

export function futureGrid(zone: string, metric: Metric, horizon: Horizon, scenario: Scenario): IdfGrid {
  return {
    durations: DURATION_LABELS,
    minutes: DURATION_MINUTES,
    returnPeriods: RETURN_PERIODS,
    values: DURATION_LABELS.map((_, i) =>
      AEP_LABELS.map((aep) => {
        const f = futureCell(zone, i, aep, horizon, scenario);
        if (!f) return null;
        return metric === "depth" ? f.depth_mm : f.intensity_mmhr;
      }),
    ),
  };
}

/** dP for the three GHD delta durations (rows) by return period (columns). */
export function deltaGrid(zone: string, horizon: Horizon, scenario: Scenario): (number | null)[][] {
  return DELTA_DURATIONS.map((dd) => AEP_LABELS.map((aep) => delta(zone, dd, aep, horizon, scenario)));
}

export const GHD_CITATION = "GHD. (2025). Metro Vancouver IDF Curve Update - Regional Rainfall Frequency Analysis. Prepared for Metro Vancouver.";

function csvField(v: string | number | null): string {
  if (v === null) return "";
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function gridRows(g: IdfGrid): string[] {
  // Two decimals as shown on the page (11.00, not 11); the values are already round2 results.
  return g.durations.map((d, i) => [d, ...g.values[i].map((v) => (v === null ? null : v.toFixed(2)))].map(csvField).join(","));
}

export interface CsvOptions {
  zone: string;
  metric: Metric;
  build: string;
  horizon?: Horizon;
  scenario?: Scenario;
}

/** CSV with comment header lines (source, zone, units, build), then the table(s) shown on the page. */
export function buildCsv(o: CsvOptions): string {
  const unit = o.metric === "depth" ? "mm" : "mm/h";
  const head = (g: IdfGrid) => ["Duration", ...g.returnPeriods.map((rp) => `${rp}-yr ${unit}`)].map(csvField).join(",");
  const lines: string[] = [
    `# Source: ${GHD_CITATION}`,
    `# Data: dimensionless IDF ${IDF.source} (weighted-average mean x quantile)`,
    `# Zone: ${o.zone}`,
    `# Units: ${o.metric === "depth" ? "rainfall depth in mm" : "rainfall intensity in mm/h"}`,
    `# Build: ${o.build}`,
    "# Not a design value: check with a qualified professional.",
  ];
  const cur = currentGrid(o.zone, o.metric);
  lines.push("# Table: current climate", head(cur), ...gridRows(cur));
  if (o.horizon && o.scenario) {
    const fut = futureGrid(o.zone, o.metric, o.horizon, o.scenario);
    lines.push(
      `# Table: climate-adjusted, ${o.scenario} scenario, ${o.horizon} (${HORIZON_YEARS[o.horizon]}); GHD delta ${DELTAS.source}`,
      head(fut),
      ...gridRows(fut),
    );
  }
  return lines.join("\r\n") + "\r\n";
}
