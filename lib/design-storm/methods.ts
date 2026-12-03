// Design storm methods. Pure functions over a DepthCurve. Depths are mm, times minutes from the
// start of the storm, intensities mm/h.
//
// Chicago (Keifer and Chu, 1957): the storm is cut at the peak, at time r * D from the start (r is
// the peak position, 0 = start, 1 = end). Rain before the peak is the IDF curve read backwards from
// the peak with every duration stretched by 1/r, and after the peak read forwards with every
// duration stretched by 1/(1 - r). With P(d) the depth the source gives for duration d:
//     depth from time t to the peak (t before the peak)  =  r       * P((tp - t) / r)
//     depth from the peak to time t (t after the peak)   =  (1 - r) * P((t - tp) / (1 - r))
// The two sides add to P(D), so the storm total equals the IDF depth for the storm duration exactly.
// Block depths are differences of this cumulative function, so no intensity is ever sampled at a
// point (a relation like R = A * T^B is infinite at T = 0).
//
// Alternating block: block k is P(k * dt) - P((k - 1) * dt), k = 1..n. Blocks are sorted largest
// first and placed with the largest in the middle, the next to its right, the next to its left, and
// so on outward. The largest block is P(dt), the IDF depth for the step duration.
//
// References: Chicago, Keifer and Chu (1957); alternating block, Chow, Maidment and Mays (1988),
// Applied Hydrology (full records in references.ts; no section number is given because the book
// could not be opened to check one).
import type { DepthCurve } from "./curve.ts";

export type Method = "chicago" | "alternating-block";

export interface StormStep {
  index: number;
  startMin: number;
  endMin: number;
  depthMm: number;
  intensityMmH: number;
  cumMm: number;
}

export interface Storm {
  method: Method;
  durationMin: number;
  stepMin: number;
  /** Peak position for Chicago, as a fraction of the duration. Null for the block method. */
  peakR: number | null;
  steps: StormStep[];
  totalMm: number;
  peakStep: StormStep;
  /** True when the curve was used below its shortest published duration (Chicago, near the peak). */
  extendedBelowMin: boolean;
}

const TOL = 1e-9;

export function stepCount(durationMin: number, stepMin: number): number {
  const n = durationMin / stepMin;
  if (!(stepMin > 0) || !(durationMin > 0) || Math.abs(n - Math.round(n)) > TOL) throw new Error("The step must divide the storm duration exactly.");
  return Math.round(n);
}

function finish(method: Method, durationMin: number, stepMin: number, peakR: number | null, depths: number[], extended: boolean): Storm {
  let cum = 0;
  const steps: StormStep[] = depths.map((d, i) => {
    cum += d;
    return { index: i, startMin: i * stepMin, endMin: (i + 1) * stepMin, depthMm: d, intensityMmH: d / (stepMin / 60), cumMm: cum };
  });
  let peak = steps[0];
  for (const s of steps) if (s.depthMm > peak.depthMm) peak = s;
  return { method, durationMin, stepMin, peakR, steps, totalMm: cum, peakStep: peak, extendedBelowMin: extended };
}

function check(curve: DepthCurve, durationMin: number, stepMin: number): number {
  const n = stepCount(durationMin, stepMin);
  if (n < 2) throw new Error("A storm needs at least two steps.");
  if (durationMin > curve.maxMin + TOL) throw new Error("The storm is longer than the longest published duration.");
  if (durationMin < curve.minMin - TOL) throw new Error("The storm is shorter than the shortest published duration.");
  return n;
}

export function chicago(curve: DepthCurve, durationMin: number, stepMin: number, r: number): Storm {
  const n = check(curve, durationMin, stepMin);
  if (!(r > 0 && r < 1)) throw new Error("The peak position must be between 0 and 1.");
  if (stepMin < curve.minMin - TOL) throw new Error("The step is shorter than the shortest published duration.");
  curve.resetExtended();
  const total = curve.depth(durationMin);
  const tp = r * durationMin;
  const cumAt = (t: number): number => {
    if (t <= 0) return 0;
    if (t >= durationMin) return total;
    if (t <= tp) return r * total - r * curve.depth((tp - t) / r);
    return r * total + (1 - r) * curve.depth((t - tp) / (1 - r));
  };
  const depths: number[] = [];
  let prev = 0;
  for (let k = 1; k <= n; k++) {
    const c = cumAt(k * stepMin);
    depths.push(c - prev);
    prev = c;
  }
  return finish("chicago", durationMin, stepMin, r, depths, curve.extendedBelowMin());
}

export function alternatingBlock(curve: DepthCurve, durationMin: number, stepMin: number): Storm {
  const n = check(curve, durationMin, stepMin);
  if (stepMin < curve.minMin - TOL) throw new Error("The step is shorter than the shortest published duration, so the first block has no published depth.");
  curve.resetExtended();
  const inc: number[] = [];
  let prev = 0;
  for (let k = 1; k <= n; k++) {
    const c = curve.depth(k * stepMin);
    inc.push(c - prev);
    prev = c;
  }
  const sorted = [...inc].sort((a, b) => b - a);
  const placed: number[] = [sorted[0]];
  for (let k = 1; k < n; k++) {
    if (k % 2 === 1) placed.push(sorted[k]);
    else placed.unshift(sorted[k]);
  }
  return finish("alternating-block", durationMin, stepMin, null, placed, curve.extendedBelowMin());
}

export function buildStorm(curve: DepthCurve, method: Method, durationMin: number, stepMin: number, r: number): Storm {
  return method === "chicago" ? chicago(curve, durationMin, stepMin, r) : alternatingBlock(curve, durationMin, stepMin);
}

/**
 * Steps where the rain rises after the peak or falls before it (a Chicago storm should only fall away from
 * the peak). Returns the step indexes. Always empty for the alternating block method, which is not a
 * monotonic design.
 */
export function reversals(storm: Storm): number[] {
  if (storm.method !== "chicago") return [];
  const d = storm.steps.map((s) => s.depthMm);
  const p = storm.peakStep.index;
  const out: number[] = [];
  for (let i = 1; i <= p; i++) if (d[i] < d[i - 1] - 1e-9) out.push(i);
  for (let i = p + 1; i < d.length; i++) if (d[i] > d[i - 1] + 1e-9) out.push(i);
  return out;
}
