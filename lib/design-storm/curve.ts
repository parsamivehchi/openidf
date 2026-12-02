// A depth curve: rainfall depth (mm) for a duration (minutes), from one source and one return period.
// Two kinds, both built from the source's own numbers and nothing else:
//
//   published   The published depths joined in log-log (straight lines on a log-log plot), so the
//               curve passes exactly through every published value. A duration with no published
//               value (null) is simply not a join point. Outside the published range there is no
//               value; the one exception is the part of a Chicago storm nearest its peak, which
//               needs the curve below the shortest duration, and there the first segment's slope
//               is carried down (reported through `extendedBelowMin`).
//   fit         ECCC's own relation R = A * T^B (Table 3 of the published IDF file; R in mm/h, T in
//               hours), so depth = A * T^(1+B). It is a regression over all durations and can sit
//               well away from the published depth at a given duration; the page shows the gap.
//
// Plain module (relative imports with the .ts extension) so node --test runs it.

export interface DepthCurve {
  kind: "published" | "fit";
  /** Shortest and longest duration (minutes) with a published value. Storms stay inside this range. */
  minMin: number;
  maxMin: number;
  /** Depth in mm for a duration in minutes (> 0). 0 gives 0. */
  depth(minutes: number): number;
  /** True when `depth` was asked for a duration below minMin since the last reset (published kind only). */
  extendedBelowMin(): boolean;
  resetExtended(): void;
}

export interface PublishedPoints {
  minutes: number[];
  /** One entry per `minutes`; null = not published. */
  depths: (number | null)[];
}

/** Throws a plain-words Error when the points cannot make a usable curve. */
export function publishedCurve(p: PublishedPoints): DepthCurve {
  const pts: { m: number; d: number }[] = [];
  p.minutes.forEach((m, i) => {
    const d = p.depths[i];
    if (d !== null && d !== undefined && Number.isFinite(d)) pts.push({ m, d });
  });
  if (pts.length < 2) throw new Error("Fewer than two published depths for this return period, so there is no curve to build a storm from.");
  for (let i = 0; i < pts.length; i++) {
    if (!(pts[i].d > 0) || !(pts[i].m > 0)) throw new Error("A published depth is zero or negative, so the curve cannot be joined.");
    if (i > 0) {
      if (!(pts[i].m > pts[i - 1].m)) throw new Error("Durations are not in increasing order.");
      if (!(pts[i].d > pts[i - 1].d)) throw new Error("Published depth does not increase with duration, so no storm is built from it.");
      // Intensity (depth over duration) must not rise with duration, or the Chicago and block methods turn nonsensical.
      if (pts[i].d / pts[i].m > (pts[i - 1].d / pts[i - 1].m) * (1 + 1e-9)) throw new Error("Published intensity rises with duration, so no storm is built from it.");
    }
  }
  const slope = (a: { m: number; d: number }, b: { m: number; d: number }) => Math.log(b.d / a.d) / Math.log(b.m / a.m);
  let extended = false;
  const curve: DepthCurve = {
    kind: "published",
    minMin: pts[0].m,
    maxMin: pts[pts.length - 1].m,
    depth(minutes) {
      if (!(minutes > 0)) return 0;
      if (minutes <= pts[0].m) {
        if (minutes < pts[0].m) extended = true;
        return pts[0].d * (minutes / pts[0].m) ** slope(pts[0], pts[1]);
      }
      for (let i = 1; i < pts.length; i++) {
        if (minutes <= pts[i].m) {
          if (minutes === pts[i].m) return pts[i].d;
          return pts[i - 1].d * (minutes / pts[i - 1].m) ** slope(pts[i - 1], pts[i]);
        }
      }
      throw new Error(`No published depth reaches ${minutes} minutes.`);
    },
    extendedBelowMin: () => extended,
    resetExtended: () => {
      extended = false;
    },
  };
  return curve;
}

/** ECCC Table 3: R = A * T^B, R in mm/h, T in hours. Depth in mm for minutes. Needs -1 < B < 0 (intensity falls, depth rises). */
export function fitCurve(A: number | null, B: number | null, minMin: number, maxMin: number): DepthCurve {
  if (A === null || B === null || !Number.isFinite(A) || !Number.isFinite(B)) throw new Error("This station publishes no fitted relation for this return period.");
  if (!(A > 0) || !(B > -1) || !(B < 0)) throw new Error("The published fitted relation does not give falling intensity and rising depth, so no storm is built from it.");
  return {
    kind: "fit",
    minMin,
    maxMin,
    depth: (minutes) => (minutes > 0 ? A * (minutes / 60) ** (1 + B) : 0),
    extendedBelowMin: () => false,
    resetExtended: () => undefined,
  };
}
