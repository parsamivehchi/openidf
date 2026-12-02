// The design storm page's choices, resolved from the address and the loaded data. The page and the
// share picture both call this, so they can never disagree about the storm. Plain module.
import { RETURN_PERIODS, isHorizon, isScenario, isZone, type Horizon, type Scenario } from "../ghd/ghd-idf.ts";
import { STEPS_MIN, alternatingBlock, chicago, ecccSource, ghdSource } from "./index.ts";
import type { Method, Storm, StormSource } from "./index.ts";
import type { DepthCurve } from "./curve.ts";
import type { IdfMeta, IdfStation } from "../idf/types.ts";

export const DURATIONS_H = [1, 2, 3, 6, 12, 24, 48, 72];

export function pick<T extends number>(raw: string | null, allowed: readonly T[], fallback: T): T {
  const n = Number(raw);
  return (allowed as readonly number[]).includes(n) ? (n as T) : fallback;
}

export interface StormChoice {
  source: StormSource | null;
  sourceError: string | null;
  rp: number;
  scen: Scenario | null;
  hor: Horizon;
  method: Method;
  r: number;
  curveKind: "published" | "fit";
  curve: DepthCurve | null;
  durations: number[];
  dur: number;
  durMin: number;
  steps: number[];
  step: number;
  storm: Storm | null;
  stormError: string | null;
  referenceMm: number;
  publishedMm: number;
  exact: boolean;
  sum: number;
}

/**
 * `get` reads a query value. `kind` is "eccc" when ?station= is present, "ghd" when ?zone= is. For
 * ECCC the station file must be loaded; pass it as `loaded`.
 */
export function resolveStorm(get: (k: string) => string | null, kind: "eccc" | "ghd", zoneRaw: string | null, loaded: { meta: IdfMeta; station: IdfStation } | null): StormChoice {
  const rps = kind === "eccc" && loaded ? loaded.meta.returnPeriods : RETURN_PERIODS;
  const rp = pick(get("rp"), rps, 100 as number);
  const scenRaw = get("scen");
  const scen: Scenario | null = isScenario(scenRaw) ? scenRaw : null;
  const horRaw = get("hor");
  const hor: Horizon = isHorizon(horRaw) ? horRaw : "midterm";
  const method: Method = get("method") === "block" ? "alternating-block" : "chicago";
  const rRaw = Number(get("r"));
  const r = get("r") !== null && rRaw >= 0.1 && rRaw <= 0.9 ? rRaw : 0.4;
  const wantFit = get("curve") === "fit";

  let source: StormSource | null = null;
  let sourceError: string | null = null;
  try {
    if (kind === "eccc" && loaded) source = ecccSource(loaded.meta, loaded.station, rp);
    else if (kind === "ghd") {
      if (!isZone(zoneRaw)) sourceError = "That is not one of the six GHD zones (1 to 6).";
      else source = ghdSource(zoneRaw, rp, { scenario: scen, horizon: scen ? hor : null });
    }
  } catch (e) {
    sourceError = e instanceof Error ? e.message : "The source could not be read.";
  }
  const base = { rp, scen, hor, method, r, source, sourceError };
  if (!source) {
    return { ...base, curveKind: "published", curve: null, durations: [], dur: 24, durMin: 1440, steps: [], step: 15, storm: null, stormError: null, referenceMm: 0, publishedMm: 0, exact: false, sum: 0 };
  }
  const useFit = wantFit && source.fit !== null;
  const curve = useFit ? source.fit! : source.published;
  const curveKind: "published" | "fit" = useFit ? "fit" : "published";
  const durations = DURATIONS_H.filter((h) => h * 60 <= source.published.maxMin + 1e-9 && h * 60 >= source.published.minMin);
  const dur = pick(get("dur"), durations, (durations.includes(24) ? 24 : durations[durations.length - 1]) as number);
  const durMin = dur * 60;
  const steps = STEPS_MIN.filter((s) => durMin % s === 0 && s >= source!.published.minMin && durMin / s >= 2) as number[];
  const step = pick(get("step"), steps, (steps.includes(15) ? 15 : steps[0]) as number);
  let storm: Storm | null = null;
  let stormError: string | null = null;
  try {
    storm = method === "chicago" ? chicago(curve, durMin, step, r) : alternatingBlock(curve, durMin, step);
  } catch (e) {
    stormError = e instanceof Error ? e.message : "The storm could not be built.";
  }
  const referenceMm = curve.depth(durMin);
  const publishedMm = source.published.depth(durMin);
  const exact = source.published.minMin <= durMin && source.publishedMinutes.includes(durMin);
  const sum = storm ? storm.steps.reduce((a, s) => a + s.depthMm, 0) : 0;
  return { ...base, curveKind, curve, durations, dur, durMin, steps, step, storm, stormError, referenceMm, publishedMm, exact, sum };
}
