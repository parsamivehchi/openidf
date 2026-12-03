// Where a storm's depth curve comes from: one ECCC station or one GHD (2025) Metro Vancouver zone,
// at one of the return periods that source publishes. Nothing is refitted and no return period
// between the published ones is offered.
import { AEP_LABELS, DELTA_DURATIONS, DURATION_MINUTES, HORIZON_YEARS, RETURN_PERIODS, aepLabelFor, delta, futureCell, idfCell, isHorizon, isScenario, isZone, GHD_CITATION } from "../ghd/ghd-idf.ts";
import type { Horizon, Scenario } from "../ghd/ghd-idf.ts";
import type { IdfMeta, IdfStation } from "../idf/types.ts";
import { fitCurve, publishedCurve } from "./curve.ts";
import type { DepthCurve } from "./curve.ts";

export interface StormSource {
  kind: "eccc" | "ghd";
  /** Short label for the page and file names, e.g. "HOPE AIRPORT (1113543)" or "GHD zone 1". */
  label: string;
  /** Slug safe for file names and SWMM gauge names. */
  slug: string;
  returnPeriod: number;
  /** One or two lines for export headers: where the numbers come from. */
  provenance: string[];
  /** The published depths joined in log-log. Always present. */
  published: DepthCurve;
  /** ECCC's fitted relation (Table 3), or the reason there is none. ECCC stations only. */
  fit: DepthCurve | null;
  fitGap: string | null;
  /** The published duration values (minutes) that have a depth, for the page. */
  publishedMinutes: number[];
  /** Mean percent error of the fit at this return period, as ECCC publishes it. */
  fitMeanPctError: number | null;
  /** Set for a GHD climate-adjusted curve: the scenario, the horizon with its years, and GHD's multiplier per delta duration (24, 48, 72 h). */
  climate: { scenario: string; horizon: string; years: string; multipliers: { duration: string; value: number | null }[] } | null;
}

/** Horizon name as the page and files print it: "Mid-term (2050s)". Years come from the GHD data. */
export function horizonLabel(horizon: string): string {
  const name = horizon === "midterm" ? "Mid-term" : horizon === "longterm" ? "Long-term" : horizon;
  const years = HORIZON_YEARS[horizon];
  return years ? `${name} (${years})` : name;
}

/** "Moderate", "High". */
export function scenarioLabel(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function ecccSource(meta: IdfMeta, st: IdfStation, returnPeriod: number): StormSource {
  const k = meta.returnPeriods.indexOf(returnPeriod);
  if (k < 0) throw new Error(`ECCC publishes no ${returnPeriod} year return period.`);
  const depths = meta.durationsMin.map((_, i) => st.depth[i]?.[k] ?? null);
  const published = publishedCurve({ minutes: meta.durationsMin, depths });
  let fit: DepthCurve | null = null;
  let fitGap: string | null = null;
  try {
    fit = fitCurve(st.fit?.A[k] ?? null, st.fit?.B[k] ?? null, published.minMin, published.maxMin);
  } catch (e) {
    fitGap = e instanceof Error ? e.message : "No fitted relation.";
  }
  return {
    kind: "eccc",
    label: `${st.name} (${st.id})`,
    slug: `eccc_${st.id}`,
    returnPeriod,
    provenance: [
      `ECCC rainfall IDF, version ${meta.version}, released ${meta.released}, station ${st.name} (${st.id}), ${st.prov}`,
      `Licence: ${meta.licence}`,
    ],
    published,
    fit,
    fitGap,
    publishedMinutes: meta.durationsMin.filter((_, i) => depths[i] !== null),
    fitMeanPctError: st.fit?.meanPctError?.[k] ?? null,
    climate: null,
  };
}

export interface GhdChoice {
  scenario: Scenario | null;
  horizon: Horizon | null;
}

export function ghdSource(zone: string, returnPeriod: number, choice: GhdChoice): StormSource {
  if (!isZone(zone)) throw new Error("That is not one of the six GHD zones.");
  const aep = aepLabelFor(returnPeriod);
  if (aep === null) throw new Error(`GHD publishes no ${returnPeriod} year return period.`);
  const future = choice.scenario !== null && choice.horizon !== null && isScenario(choice.scenario) && isHorizon(choice.horizon);
  const depths = DURATION_MINUTES.map((_, i) => {
    if (!future) return idfCell(zone, i, aep).depth_mm;
    return futureCell(zone, i, aep, choice.horizon as Horizon, choice.scenario as Scenario)?.depth_mm ?? null;
  });
  const published = publishedCurve({ minutes: DURATION_MINUTES, depths });
  const climate = future ? `climate-adjusted, ${choice.scenario} scenario, ${choice.horizon} (${HORIZON_YEARS[choice.horizon as string]})` : "current climate";
  return {
    kind: "ghd",
    label: `GHD zone ${zone}${future ? `, ${scenarioLabel(choice.scenario as string)}, ${horizonLabel(choice.horizon as string)}` : ""}`,
    slug: `ghd_zone${zone}${future ? `_${choice.scenario}_${choice.horizon}` : ""}`,
    returnPeriod,
    provenance: [`${GHD_CITATION}`, `Zone ${zone}, ${climate}; depth = quantile x weighted-average mean, each depth rounded to two decimals`],
    published,
    fit: null,
    fitGap: "GHD publishes depths, not a fitted relation.",
    publishedMinutes: DURATION_MINUTES.filter((_, i) => depths[i] !== null),
    fitMeanPctError: null,
    climate: future
      ? {
          scenario: choice.scenario as string,
          horizon: choice.horizon as string,
          years: HORIZON_YEARS[choice.horizon as string] ?? "",
          multipliers: DELTA_DURATIONS.map((dd) => ({ duration: dd, value: delta(zone, dd, aep, choice.horizon as Horizon, choice.scenario as Scenario) })),
        }
      : null,
  };
}

export { AEP_LABELS, RETURN_PERIODS };
