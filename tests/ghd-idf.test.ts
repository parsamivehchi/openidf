// Ported from parsamivehchi/water-mivehchi tests/ghd-idf.spec.ts at commit 87297cd. Every assertion is
// kept. Edits: node:test instead of bun:test (a small expect() below maps the matchers used there to
// node:assert), relative imports, and the dash check written with escapes instead of the raw glyphs.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import idfRaw from "../data/ghd/ghd-dimensionless-idf.json" with { type: "json" };
import deltaRaw from "../data/ghd/ghd-climate-deltas.json" with { type: "json" };
import {
  ZONES, AEP_LABELS, RETURN_PERIODS, DURATION_MINUTES, DURATION_LABELS, DELTA_DURATIONS,
  idfCell, futureCell, currentGrid, futureGrid, deltaGrid, deltaDurationFor, delta, aepLabelFor,
  round2, isZone, buildCsv, GHD_CITATION,
} from "../lib/ghd/ghd-idf.ts";

function expect(actual: unknown) {
  const matchers = (negate: boolean) => ({
    toBe: (e: unknown) => (negate ? assert.notStrictEqual(actual, e) : assert.strictEqual(actual, e)),
    toEqual: (e: unknown) => (negate ? assert.notDeepStrictEqual(actual, e) : assert.deepStrictEqual(actual, e)),
    toBeNull: () => (negate ? assert.notStrictEqual(actual, null) : assert.strictEqual(actual, null)),
    toHaveLength: (n: number) => assert.strictEqual((actual as { length: number }).length, n),
    toContain: (e: unknown) => {
      const has = typeof actual === "string" ? actual.includes(e as string) : (actual as unknown[]).includes(e);
      assert.ok(negate ? !has : has);
    },
    toMatch: (re: RegExp) => assert.ok(negate ? !re.test(actual as string) : re.test(actual as string)),
    toBeGreaterThan: (n: number) => assert.ok((actual as number) > n),
  });
  return { ...matchers(false), not: matchers(true) };
}

describe("GHD data shape", () => {
  it("has six zones, seven AEPs, eleven durations, and complete deltas", () => {
    expect(ZONES).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(AEP_LABELS).toEqual(["50%", "20%", "10%", "4%", "2%", "1%", "0.5%"]);
    expect(RETURN_PERIODS).toEqual([2, 5, 10, 25, 50, 100, 200]);
    expect(DURATION_LABELS).toHaveLength(11);
    for (const z of ZONES) {
      for (const dd of DELTA_DURATIONS) {
        for (const s of ["moderate", "high"] as const) {
          for (const h of ["midterm", "longterm"] as const) {
            for (const a of AEP_LABELS) expect(delta(z, dd, a, h, s)).not.toBeNull();
          }
        }
      }
    }
  });
  it("is the verbatim data (quantile and mean lookups)", () => {
    expect(idfRaw.zones["1"].weighted_average_mm[0]).toBe(3.06);
    expect(deltaRaw.deltas["24hr"].moderate.midterm["1"]["10%"]).toBe(1.11);
  });
  it("rises with return period for every zone and duration", () => {
    for (const z of ZONES) {
      const g = currentGrid(z, "depth");
      for (const row of g.values) {
        const nums = row as number[];
        expect([...nums].sort((a, b) => a - b)).toEqual(nums);
      }
    }
  });
});

describe("current IDF, computed by hand from the JSON", () => {
  it("zone 1, 5 min, 1%: 2.6390 x 3.06 = 8.07534 mm, over 1/12 h = 96.90 mm/h", () => {
    expect(idfCell("1", 0, "1%")).toEqual({ depth_mm: 8.08, intensity_mmhr: 96.9 });
  });
  it("zone 1, 24 hr, 10%: 1.3926 x 55.48 = 77.261448 mm, 3.22 mm/h", () => {
    expect(idfCell("1", 8, "10%")).toEqual({ depth_mm: 77.26, intensity_mmhr: 3.22 });
  });
  it("zone 6, 1 hr, 0.5%: 1.9282 x 13.39 = 25.818598 mm, 25.82 mm/h", () => {
    expect(idfCell("6", 4, "0.5%")).toEqual({ depth_mm: 25.82, intensity_mmhr: 25.82 });
  });
  it("zone 1, 72 hr, 10%: 1.4023 x 81.20 = 113.86676 mm", () => {
    expect(idfCell("1", 10, "10%").depth_mm).toBe(113.87);
  });
  it("grid agrees with the single-cell function", () => {
    const g = currentGrid("1", "depth");
    expect(g.values[8][aepIndex(10)]).toBe(77.26);
    expect(currentGrid("1", "intensity").values[0][aepIndex(100)]).toBe(96.9);
  });
});

describe("climate uplift, computed by hand", () => {
  it("24 hr uses the 24 hr delta: zone 1, 10%, moderate mid-term 1.11 -> 77.26 x 1.11 = 85.7586", () => {
    const f = futureCell("1", 8, "10%", "midterm", "moderate")!;
    expect(f).toEqual({ delta: 1.11, depth_mm: 85.76, intensity_mmhr: 3.57 });
  });
  it("durations under 24 hr use the 24 hr delta: zone 1, 5 min, 1%, 1.18 -> 8.08 x 1.18 = 9.5344", () => {
    const f = futureCell("1", 0, "1%", "midterm", "moderate")!;
    expect(f.delta).toBe(1.18);
    expect(f.depth_mm).toBe(9.53);
    expect(f.intensity_mmhr).toBe(114.41);
  });
  it("72 hr uses the 72 hr delta: zone 1, 10%, moderate mid-term 1.20 -> 113.87 x 1.2 = 136.644", () => {
    const f = futureCell("1", 10, "10%", "midterm", "moderate")!;
    expect(f).toEqual({ delta: 1.2, depth_mm: 136.64, intensity_mmhr: 1.9 });
  });
  it("48 hr uses the 48 hr delta: zone 3, 2%, high long-term 1.93 -> 202.61 x 1.93 = 391.0373", () => {
    const f = futureCell("3", 9, "2%", "longterm", "high")!;
    expect(f).toEqual({ delta: 1.93, depth_mm: 391.04, intensity_mmhr: 8.15 });
  });
  it("maps minutes to the delta duration", () => {
    expect(deltaDurationFor(5)).toBe("24hr");
    expect(deltaDurationFor(1440)).toBe("24hr");
    expect(deltaDurationFor(2880)).toBe("48hr");
    expect(deltaDurationFor(4320)).toBe("72hr");
  });
  it("delta grid reads the data verbatim and the future grid keeps nulls out of valid cells", () => {
    expect(deltaGrid("1", "midterm", "moderate")[0][2]).toBe(1.11);
    for (const row of futureGrid("2", "depth", "longterm", "high").values) for (const v of row) expect(v).not.toBeNull();
    expect(delta("9", "24hr", "10%", "midterm", "moderate")).toBeNull();
  });
});

describe("helpers", () => {
  it("rounds to two decimals", () => {
    expect(round2(8.07534)).toBe(8.08);
    expect(round2(96.904)).toBe(96.9);
  });
  it("validates zones and return periods", () => {
    expect(isZone("3")).toBe(true);
    expect(isZone("7")).toBe(false);
    expect(isZone("__proto__")).toBe(false);
    expect(aepLabelFor(100)).toBe("1%");
    expect(aepLabelFor(3)).toBeNull();
    expect(DURATION_MINUTES[10]).toBe(4320);
  });
  it("builds a CSV with header lines then the table", () => {
    const csv = buildCsv({ zone: "1", metric: "depth", build: "water-mivehchi v0.0.0" });
    const lines = csv.trim().split("\r\n");
    expect(lines[0]).toBe(`# Source: ${GHD_CITATION}`);
    expect(lines.some((l) => l === "# Zone: 1")).toBe(true);
    expect(lines.some((l) => l.startsWith("# Units: rainfall depth in mm"))).toBe(true);
    expect(lines.some((l) => l === "# Build: water-mivehchi v0.0.0")).toBe(true);
    expect(lines).toContain("Duration,2-yr mm,5-yr mm,10-yr mm,25-yr mm,50-yr mm,100-yr mm,200-yr mm");
    expect(lines).toContain("5min,2.76,3.98,4.86,6.07,7.05,8.08,9.17");
    expect(csv).not.toMatch(/[\u2013\u2014]/);
  });
  it("keeps two decimals in every CSV value, as the page shows them", () => {
    for (const metric of ["depth", "intensity"] as const) {
      const csv = buildCsv({ zone: "1", metric, build: "b", horizon: "midterm", scenario: "moderate" });
      const rows = csv.trim().split("\r\n").filter((l) => /^\d+(min|h|hr)/.test(l));
      expect(rows.length).toBeGreaterThan(0);
      for (const r of rows) for (const v of r.split(",").slice(1)) if (v !== "") expect(v).toMatch(/^-?\d+\.\d{2}$/);
    }
  });
  it("adds the climate table when a scenario is given", () => {
    const csv = buildCsv({ zone: "1", metric: "depth", build: "b", horizon: "midterm", scenario: "moderate" });
    expect(csv).toContain("climate-adjusted, moderate scenario, midterm (2041-2070)");
  });
});

function aepIndex(rp: number): number {
  return RETURN_PERIODS.indexOf(rp);
}

describe("round2 ties", () => {
  it("rounds an exact binary tie to even like Python (282.625 -> 282.62, 0.125 -> 0.12, 0.375 -> 0.38)", () => {
    expect(round2(282.625)).toBe(282.62);
    expect(round2(0.125)).toBe(0.12);
    expect(round2(0.375)).toBe(0.38);
    expect(round2(2.5)).toBe(2.5);
  });
});
