// Design storm tests. Totals must equal the IDF depth to 0.1 mm; the block peak equals the step
// depth; the SWMM file reads back to the same depths; a GHD zone example is hand-checked against the
// numbers in the water tool's own test file (apps/water tests/ghd-idf.spec.ts: zone 1, 10 %, 24 h =
// 1.3926 x 55.48 = 77.261448 mm -> 77.26; zone 1, 1 %, 5 min = 8.07534 -> 8.08).
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { alternatingBlock, chicago, ecccSource, files, fitCurve, ghdSource, publishedCurve, reversals } from "../lib/design-storm/index.ts";
import { parseStationFile } from "../lib/idf/data.ts";

const f = parseStationFile(JSON.parse(readFileSync(new URL("./fixtures/idf/v3-40/stations/1113543.json", import.meta.url), "utf8")));
const { station, ...meta } = f;
const near = (a: number, b: number, tol: number, msg?: string) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ""} ${a} vs ${b}`);

describe("ECCC Hope Airport, 100 year", () => {
  const src = ecccSource(meta, station, 100);
  it("published depth for 24 h is the file's 194.5 mm", () => near(src.published.depth(1440), 194.5, 1e-9));
  it("curve passes through every published value", () => {
    meta.durationsMin.forEach((m, i) => near(src.published.depth(m), station.depth[i]![5]!, 1e-9, String(m)));
  });
  for (const step of [5, 10, 15, 30, 60]) {
    it(`Chicago total over 24 h equals the IDF depth (step ${step})`, () => {
      for (const r of [0.25, 0.4, 0.5, 0.75]) near(chicago(src.published, 1440, step, r).totalMm, 194.5, 0.1, `r=${r}`);
    });
    it(`alternating block total equals the IDF depth and peak equals the step depth (step ${step})`, () => {
      const s = alternatingBlock(src.published, 1440, step);
      near(s.totalMm, 194.5, 0.1);
      near(s.peakStep.depthMm, src.published.depth(step), 1e-9);
    });
  }
  it("Chicago peak sits at the requested position and blocks are positive", () => {
    const s = chicago(src.published, 1440, 15, 0.4);
    assert.ok(s.steps.every((b) => b.depthMm > 0));
    near((s.peakStep.startMin + s.peakStep.endMin) / 2 / 1440, 0.4, 15 / 1440);
  });
  it("alternating block peak is central", () => {
    const s = alternatingBlock(src.published, 60, 5);
    assert.equal(s.steps.length, 12);
    assert.ok(s.peakStep.index === 5 || s.peakStep.index === 6);
  });
  it("hand check: 1 h alternating block at 15 min peaks at the 15 min depth 17.3 and sums to 27.2", () => {
    // Published: 15 min 17.3, 30 min 21.0, 60 min 27.2. Blocks 17.3, 3.7, then 60 min minus 30 min (6.2) split in
    // log-log across 45 min: sum must be 27.2 and the peak 17.3.
    const s = alternatingBlock(src.published, 60, 15);
    near(s.peakStep.depthMm, 17.3, 1e-9);
    near(s.totalMm, 27.2, 1e-9);
    near(s.steps[1].depthMm, 17.3, 1e-9);
  });
  it("a step shorter than the shortest published duration is refused", () => {
    assert.throws(() => alternatingBlock(src.published, 60, 1), /step/i);
  });
  it("a step that does not divide the duration is refused", () => {
    assert.throws(() => chicago(src.published, 100, 30, 0.4), /divide/);
  });
  it("fitted relation gives its own total and the page can show the gap", () => {
    const fit = src.fit!;
    near(chicago(fit, 1440, 15, 0.4).totalMm, 33.5 * 24 ** (1 - 0.524), 0.1);
  });
});

describe("GHD zone 1 against the water tool", () => {
  it("10 year, 24 h total is 77.26 mm (1.3926 x 55.48 = 77.261448)", () => {
    const s = ghdSource("1", 10, { scenario: null, horizon: null });
    near(s.published.depth(1440), 77.26, 1e-9);
    near(chicago(s.published, 1440, 60, 0.4).totalMm, 77.26, 0.1);
    near(alternatingBlock(s.published, 1440, 60).totalMm, 77.26, 0.1);
  });
  it("100 year 5 min block is 8.08 mm", () => {
    const s = ghdSource("1", 100, { scenario: null, horizon: null });
    near(alternatingBlock(s.published, 60, 5).peakStep.depthMm, 8.08, 1e-9);
  });
  it("moderate mid-term, 10 year, 24 h is 85.76 mm (77.26 x 1.11 = 85.7586)", () => {
    const s = ghdSource("1", 10, { scenario: "moderate", horizon: "midterm" });
    near(s.published.depth(1440), 85.76, 1e-9);
  });
  it("a bad zone or return period is refused", () => {
    assert.throws(() => ghdSource("7", 10, { scenario: null, horizon: null }));
    assert.throws(() => ghdSource("1", 3, { scenario: null, horizon: null }));
  });
});

describe("curves", () => {
  it("refuses depth that does not rise", () => assert.throws(() => publishedCurve({ minutes: [5, 10], depths: [10, 9] })));
  it("refuses intensity that rises", () => assert.throws(() => publishedCurve({ minutes: [5, 10], depths: [5, 20] })));
  it("refuses a fit with B outside -1..0", () => assert.throws(() => fitCurve(30, 0.2, 5, 1440)));
});

describe("exports", () => {
  const src = ecccSource(meta, station, 100);
  const storm = chicago(src.published, 360, 15, 0.4);
  const ctx = { source: src, curveKind: "published" as const, referenceMm: src.published.depth(360), publishedMm: src.published.depth(360), build: "openidf v0.2.0 (test)" };
  it("SWMM file round-trips: same number of lines, same depths, start-of-step stamps", () => {
    const text = files.swmmDat(storm, ctx);
    const back = files.parseSwmmDat(text);
    assert.equal(back.gauge, "eccc_1113543");
    assert.equal(back.stamps.length, storm.steps.length);
    back.stamps.forEach((s, i) => {
      assert.equal(s.minutes, storm.steps[i].startMin);
      near(s.depthMm, storm.steps[i].depthMm, 5e-5);
    });
    near(back.stamps.reduce((a, s) => a + s.depthMm, 0), storm.totalMm, 0.01);
  });
  it("every file opens with source, method, return period, duration, step, units, build and the warning", () => {
    for (const text of [files.swmmDat(storm, ctx), files.csv(storm, ctx), files.json(storm, ctx)]) {
      for (const w of ["HOPE AIRPORT", "Chicago", "100", "Not a design value", "openidf v0.2.0"]) assert.ok(text.toLowerCase().includes(w.toLowerCase()), w);
    }
    const head = files.csv(storm, ctx).split("\r\n").filter((l) => l.startsWith("#")).join("\n");
    for (const w of ["Return period", "Duration", "Step", "Units", "Build"]) assert.ok(head.includes(w), w);
  });
  it("only the first provenance line says Source, and each file names its method reference", () => {
    const head = files.csv(storm, ctx).split("\r\n").filter((l) => l.startsWith("#"));
    assert.equal(head.filter((l) => l.startsWith("# Source:")).length, 1);
    assert.ok(!head.some((l) => l.includes("Source: Licence")));
    assert.ok(head.some((l) => l.startsWith("# Licence:")));
    assert.ok(head.some((l) => l.includes("Keifer, C. J.") && l.includes("doi.org/10.1061/JYCEAJ.0000104")));
    const ab = files.csv(alternatingBlock(src.published, 360, 15), ctx);
    assert.ok(ab.includes("Chow, V. T., Maidment, D. R., and Mays, L. W. (1988)"));
    assert.ok(!files.swmmDat(storm, ctx).includes("water tool"));
  });
  it("JSON parses and carries the steps", () => {
    const j = JSON.parse(files.json(storm, ctx));
    assert.equal(j.steps.length, 24);
    assert.equal(j.returnPeriodYears, 100);
  });
  it("no en or em dashes in any file", () => {
    const re = new RegExp("[\\u2013\\u2014]");
    for (const text of [files.swmmDat(storm, ctx), files.csv(storm, ctx), files.json(storm, ctx)]) assert.ok(!re.test(text));
  });
});

describe("Chicago reversals", () => {
  const src = ecccSource(meta, station, 100);
  const r = 0.4;
  const D = 1440;
  it("the fitted curve gives a storm that only falls away from the peak, at every step", () => {
    assert.ok(src.fit);
    for (const step of [5, 10, 15, 30, 60]) assert.deepEqual(reversals(chicago(src.fit!, D, step, r)), [], `step ${step}`);
  });
  it("on the published curve each reversal sits where the stretched duration crosses a published duration", () => {
    let total = 0;
    for (const step of [5, 15]) {
      const s = chicago(src.published, D, step, r);
      const tp = r * D;
      for (const i of reversals(s)) {
        const t = s.steps[i].startMin;
        const stretched = t <= tp ? (tp - t) / r : (t - tp) / (1 - r);
        const slack = step / Math.min(r, 1 - r) + 1e-6;
        assert.ok(src.publishedMinutes.some((m) => Math.abs(m - stretched) <= slack), `step ${step}, t=${t}, stretched=${stretched}`);
        total++;
      }
    }
    assert.ok(total > 0, "the published curve is expected to show reversals for this station");
  });
  it("the export carries the sentence only for a published Chicago storm that has reversals", () => {
    const s = chicago(src.published, D, 5, r);
    const ctx = { source: src, curveKind: "published" as const, referenceMm: 1, publishedMm: 1, build: "t" };
    assert.ok(files.csv(s, ctx).includes("Small steps away from the peak"));
    assert.ok(files.json(s, ctx).includes("Small steps away from the peak"));
    const sf = chicago(src.fit!, D, 5, r);
    assert.ok(!files.csv(sf, { ...ctx, curveKind: "fit" }).includes("Small steps away"));
  });
});

describe("climate scenario export", () => {
  const g = ghdSource("1", 100, { scenario: "high", horizon: "midterm" });
  const s = chicago(g.published, 1440, 15, 0.4);
  const ctx = { source: g, curveKind: "published" as const, referenceMm: g.published.depth(1440), publishedMm: g.published.depth(1440), build: "t" };
  it("says what happens under 24 h in every file and lists the multipliers from the data", () => {
    for (const text of [files.swmmDat(s, ctx), files.csv(s, ctx), files.json(s, ctx)]) assert.ok(text.includes("Under 24 h, OpenIDF applies the GHD 24 h multiplier"));
    const j = JSON.parse(files.json(s, ctx));
    assert.equal(j.climate.scenario, "high");
    assert.equal(typeof j.climate.multipliers["24hr"], "number");
    assert.ok(g.climate && g.climate.multipliers.length === 3);
  });
  it("a current-climate source has none of it", () => {
    const c = ghdSource("1", 100, { scenario: null, horizon: null });
    assert.ok(!files.csv(chicago(c.published, 1440, 15, 0.4), { ...ctx, source: c }).includes("Under 24 h"));
  });
});
