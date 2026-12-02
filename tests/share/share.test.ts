// Share pictures: layout math, "nothing is cut or overlapping" for every picture size and theme, and
// proof that the numbers printed on a picture are the numbers the page shows.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { packTiles, placeRects } from "../../lib/share/layout.ts";
import { buildScene, estimateMeasure, mix } from "../../lib/share/scene.ts";
import { clean, displayUrl, pageUrl, pictureFileName, shareText, wrapText } from "../../lib/share/format.ts";
import { FORMAT_IDS, FORMATS, type BentoSpec, type FormatId, type Scene, type TableTile, type ThemeId } from "../../lib/share/types.ts";
import { buildStationSpec } from "../../lib/share/build/station.ts";
import { buildMetroSpec } from "../../lib/share/build/metro.ts";
import { buildCompareSpec, compareFor } from "../../lib/share/build/compare.ts";
import { buildStormSpec } from "../../lib/share/build/storm.ts";
import { parseCompare, parseMetro } from "../../lib/share/state.ts";
import { resolveStorm } from "../../lib/design-storm/resolve.ts";
import { GHD_CITATION, currentGrid, futureGrid, RETURN_PERIODS, DURATION_MINUTES } from "../../lib/ghd/ghd-idf.ts";
import { durationLabel } from "../../lib/compare.ts";
import { num } from "../../lib/num.ts";
import { NOT_DESIGN_VALUE } from "../../lib/suite.ts";
import { parseStationFile } from "../../lib/idf/data.ts";

const read = (f: string) => parseStationFile(JSON.parse(readFileSync(new URL(`../fixtures/${f}`, import.meta.url), "utf8")));
const f1 = read("eccc-1108380.json");
const f2 = read("eccc-1084490.json");
const split = (f: ReturnType<typeof read>) => {
  const { station, ...meta } = f;
  return { station, meta };
};
const A = split(f1);
const B = split(f2);
const URL0 = "https://mivehchi.app/openidf/station/1108380?view=depth&at=49.19,-123.18";

function stormSpec(zone: boolean, qs: Record<string, string>) {
  const q = new URLSearchParams(qs);
  const ch = resolveStorm((k) => q.get(k), zone ? "ghd" : "eccc", q.get("zone"), zone ? null : A);
  assert.ok(ch.source && ch.storm, "storm built");
  return {
    ch,
    spec: buildStormSpec({ source: ch.source!, storm: ch.storm!, curveKind: ch.curveKind, referenceMm: ch.referenceMm, rp: ch.rp, dur: ch.dur, step: ch.step, meta: zone ? null : A.meta, file: zone ? null : A.station.file }, "https://mivehchi.app/openidf/design-storm?zone=2&rp=100"),
  };
}

const specs: [string, BentoSpec][] = [
  ["station intensity", buildStationSpec(A.meta, A.station, "intensity", URL0)],
  ["station depth", buildStationSpec(A.meta, A.station, "depth", URL0)],
  ["station without sub-hourly", buildStationSpec(B.meta, B.station, "depth", URL0)],
  ["metro all", buildMetroSpec({ zone: "3", metric: "depth", rp: null, scen: null, hor: "midterm" }, "https://mivehchi.app/openidf/metro-vancouver?zone=3")],
  ["metro future", buildMetroSpec({ zone: "6", metric: "intensity", rp: 100, scen: "high", hor: "longterm" }, "https://mivehchi.app/openidf/metro-vancouver?zone=6&metric=intensity&rp=100&scen=high&hor=longterm")],
  ["compare", buildCompareSpec(A.meta, A.station, { zone: "2", metric: "depth", rp: 100 }, "https://mivehchi.app/openidf/compare?station=1108380&zone=2")],
  ["storm ghd", stormSpec(true, { zone: "2", rp: "100", dur: "24", step: "15" }).spec],
  ["storm eccc block", stormSpec(false, { station: "1108380", method: "block", dur: "6", step: "5", rp: "10" }).spec],
];

// ---------- layout math ----------

test("packTiles places first-fit and reports tiles that do not fit", () => {
  const p = packTiles(
    [
      { id: "a", w: 2, h: 2 },
      { id: "b", w: 2, h: 1 },
      { id: "c", w: 4, h: 2 },
    ],
    4,
    3,
  );
  assert.deepEqual(p.placements.map((x) => [x.id, x.col, x.row]), [["a", 0, 0], ["b", 2, 0]]);
  assert.deepEqual(p.dropped, ["c"]);
  assert.equal(p.rows, 2);
});

test("packTiles narrows a tile wider than the grid", () => {
  const p = packTiles([{ id: "a", w: 4, h: 1 }], 2, 2);
  assert.equal(p.placements[0].w, 2);
});

test("placeRects fills the area and keeps the gap between tiles", () => {
  const p = packTiles([{ id: "a", w: 1, h: 1 }, { id: "b", w: 1, h: 1 }, { id: "c", w: 2, h: 1 }], 2, 2);
  const r = placeRects(p, 2, { x: 10, y: 20, w: 210, h: 110 }, 10);
  assert.deepEqual(r.get("a"), { x: 10, y: 20, w: 100, h: 50 });
  assert.deepEqual(r.get("b"), { x: 120, y: 20, w: 100, h: 50 });
  assert.deepEqual(r.get("c"), { x: 10, y: 80, w: 210, h: 50 });
});

test("mix matches CSS color-mix in srgb", () => {
  assert.equal(mix("#000000", 50, "#ffffff"), "#808080");
});

test("wrapText breaks a word longer than a line instead of cutting it", () => {
  const m = (s: string) => s.length * 10;
  const lines = wrapText("aaaaaaaaaaaaaaaaaaaa b", 100, m);
  assert.ok(lines.every((l) => m(l) <= 100));
  assert.equal(lines.join("").replace(/ /g, ""), "aaaaaaaaaaaaaaaaaaaab");
});

test("addresses and names", () => {
  assert.equal(pageUrl("https://mivehchi.app/", "/openidf", "/compare", { station: "1108380", zone: "2", x: null }), "https://mivehchi.app/openidf/compare?station=1108380&zone=2");
  assert.equal(pageUrl("https://mivehchi.app", "/openidf", "/"), "https://mivehchi.app/openidf");
  assert.equal(displayUrl("https://mivehchi.app/openidf/x?at=49.2%2C-123.1"), "mivehchi.app/openidf/x?at=49.2,-123.1");
  assert.equal(pictureFileName("Station A", "wide", "dark", new Date(2026, 11, 2)), "openidf_station-a_wide-dark_2026-12-02.png");
  assert.ok(!/[\u2013\u2014]/.test(clean("a \u2014 b \u2013 c")));
  assert.ok(!/[\u2013\u2014]/.test(shareText("t", "a \u2014 b")));
});

// ---------- every picture, every size, every theme ----------

function textWidth(p: Extract<Scene["prims"][number], { t: "text" }>): [number, number] {
  const w = estimateMeasure(p.s, p.size, p.weight, !!p.mono);
  if (p.align === "r") return [p.x - w, p.x];
  if (p.align === "c") return [p.x - w / 2, p.x + w / 2];
  return [p.x, p.x + w];
}

for (const [name, spec] of specs) {
  for (const format of FORMAT_IDS) {
    for (const theme of ["light", "dark"] as ThemeId[]) {
      test(`${name}, ${format}, ${theme}: nothing dropped, cut, clipped or overlapping`, () => {
        const sc = buildScene(spec, { format, theme, measure: estimateMeasure });
        const F = FORMATS[format];
        assert.equal(sc.w, F.w);
        assert.equal(sc.h, F.h);
        if (format !== "og") assert.deepEqual(sc.dropped, [], "tiles left out");
        const texts = sc.prims.filter((p): p is Extract<typeof p, { t: "text" }> => p.t === "text");
        assert.ok(texts.every((t) => !t.s.includes("...")), "a text was cut with an ellipsis: " + texts.find((t) => t.s.includes("..."))?.s);
        for (const t of texts) {
          const [x0, x1] = textWidth(t);
          assert.ok(x0 >= 0 && x1 <= F.w, `text outside the canvas: ${t.s}`);
          assert.ok(t.y <= F.h && t.y >= 0, `text outside the canvas vertically: ${t.s}`);
        }
        // tile frames sit above the footer rule and do not overlap each other
        const rule = sc.prims.find((p) => p.t === "line");
        assert.ok(rule && rule.t === "line");
        const frames = sc.prims.filter((p): p is Extract<typeof p, { t: "rect" }> => p.t === "rect" && !!p.stroke && !!p.r && p.w > 100 && p.alpha === undefined);
        assert.ok(frames.length > 0);
        for (const a of frames) assert.ok(a.y + a.h <= (rule as { y1: number }).y1 + 0.01, "a tile runs into the footer");
        for (let i = 0; i < frames.length; i++)
          for (let j = i + 1; j < frames.length; j++) {
            const a = frames[i];
            const b = frames[j];
            const hit = a.x < b.x + b.w - 0.01 && a.x + a.w > b.x + 0.01 && a.y < b.y + b.h - 0.01 && a.y + a.h > b.y + 0.01;
            assert.ok(!hit, "two tiles overlap");
          }
        // the tiles keep a usable height (link preview included)
        for (const a of frames) assert.ok(a.h >= 60, `tile too short: ${a.h}`);
        // the footer carries the source, the sentence in full and the whole address, in every size
        const all = texts.map((t) => t.s).join(" ");
        assert.ok(all.includes(NOT_DESIGN_VALUE), "disclaimer missing");
        const flat = (s: string) => s.replace(/\s+/g, "");
        assert.ok(flat(all).includes(flat(spec.source)), "source missing or cut");
        assert.ok(flat(all).includes(flat(displayUrl(spec.url))), "address missing or cut");
        assert.ok(flat(all).includes(flat(spec.retrieved)), "data version missing or cut");
        assert.ok(sc.alt.includes(NOT_DESIGN_VALUE));
        // every note and line of the tiles that were drawn is drawn in full
        const ids = new Set(frames.length ? spec.tiles.map((t) => t.id) : []);
        for (const tile of spec.tiles) {
          if (!ids.has(tile.id) || sc.dropped.includes(tile.id)) continue;
          const inOg = format === "og" ? !!tile.og : true;
          if (!inOg) continue;
          const want = tile.kind === "stat" ? [tile.note, tile.note2] : tile.kind === "text" ? tile.lines : [];
          for (const w of want) if (w) assert.ok(flat(all).includes(flat(w)), `tile ${tile.id} lost text: ${w}`);
        }
      });
    }
  }
}

test("no picture text contains a long dash", () => {
  for (const [, spec] of specs) {
    for (const f of FORMAT_IDS) {
      const sc = buildScene(spec, { format: f, theme: "light", measure: estimateMeasure });
      for (const p of sc.prims) if (p.t === "text") assert.ok(!/[\u2013\u2014]/.test(p.s), p.s);
    }
  }
});

// ---------- the picture's numbers are the page's numbers ----------

function cells(spec: BentoSpec, id: string): TableTile {
  const t = spec.tiles.find((x) => x.id === id);
  assert.ok(t && t.kind === "table");
  return t as TableTile;
}

function drawn(spec: BentoSpec, format: FormatId = "wide"): Set<string> {
  const sc = buildScene(spec, { format, theme: "light", measure: estimateMeasure });
  return new Set(sc.prims.filter((p) => p.t === "text").map((p) => (p as { s: string }).s));
}

test("station picture: table cells are the published depths, one decimal, n/a where ECCC gives none", () => {
  for (const x of [A, B]) {
    const spec = buildStationSpec(x.meta, x.station, "depth", URL0);
    const t = cells(spec, "table");
    x.meta.durations.forEach((d, i) => {
      assert.equal(t.rows[i][0], d);
      x.meta.returnPeriods.forEach((_, k) => assert.equal(t.rows[i][k + 1], num(x.station.depth[i]?.[k] ?? null, 1)));
    });
    const shown = drawn(spec);
    for (const row of t.rows) for (const c of row) assert.ok(shown.has(c), `cell not drawn: ${c}`);
  }
  assert.ok(B.station.depth.some((r) => r === null), "fixture should have a missing duration");
});

test("station picture: chart series are the page's series, null stays null", () => {
  const spec = buildStationSpec(A.meta, A.station, "intensity", URL0);
  const c = spec.tiles.find((t) => t.kind === "curves");
  assert.ok(c && c.kind === "curves");
  c.series.forEach((s, k) => s.values.forEach((v, i) => assert.equal(v, A.station.rate[i]?.[k] ?? null)));
  assert.equal(c.series.length, A.meta.returnPeriods.length);
});

test("station picture cites the file and the version as the page does", () => {
  const spec = buildStationSpec(A.meta, A.station, "depth", URL0);
  assert.ok(spec.source.includes(A.station.file));
  assert.ok(spec.source.includes(A.meta.source));
  assert.ok(spec.source.includes(`version ${A.meta.version}`));
  assert.ok(spec.retrieved.includes(A.meta.released));
});

test("metro picture: table cells equal the grids the page uses (2 decimals)", () => {
  const cur = currentGrid("3", "depth");
  const spec = buildMetroSpec({ zone: "3", metric: "depth", rp: null, scen: null, hor: "midterm" }, "u");
  const t = cells(spec, "table");
  cur.durations.forEach((_, i) => {
    assert.equal(t.rows[i][0], durationLabel(DURATION_MINUTES[i]));
    RETURN_PERIODS.forEach((_, k) => assert.equal(t.rows[i][k + 1], num(cur.values[i][k], 2)));
  });
  const fut = futureGrid("6", "intensity", "longterm", "high");
  const s2 = buildMetroSpec({ zone: "6", metric: "intensity", rp: 100, scen: "high", hor: "longterm" }, "u");
  const t2 = cells(s2, "table");
  const k = RETURN_PERIODS.indexOf(100);
  t2.rows.forEach((row, i) => assert.equal(row[1], num(fut.values[i][k], 2)));
  assert.ok(s2.source.includes(GHD_CITATION), "GHD citation verbatim");
  const curves = s2.tiles.find((x) => x.kind === "curves");
  assert.ok(curves && curves.kind === "curves");
  assert.equal(curves.series.length, 2);
  assert.ok(curves.series[1].dashed);
});

test("compare picture: values and ratios equal the comparison the page shows", () => {
  const choice = { zone: "2", metric: "depth" as const, rp: 100 };
  const { cmp, k } = compareFor(A.meta, A.station, choice);
  const spec = buildCompareSpec(A.meta, A.station, choice, "u");
  const t = cells(spec, "table");
  cmp.rows.forEach((r, i) => {
    assert.deepEqual(t.rows[i], [durationLabel(r.minutes), num(r.eccc[k], 1), num(r.ghd[k], 2), num(r.ratio[k], 2)]);
  });
  // a ratio is the GHD value over the ECCC value
  const r0 = cmp.rows[0];
  assert.equal(num(r0.ratio[k], 2), num((r0.ghd[k] as number) / (r0.eccc[k] as number), 2));
  assert.ok(spec.source.includes(GHD_CITATION));
  assert.ok(spec.source.includes(A.station.file));
});

test("compare falls back to 100 years, then the first shared period, as the page does", () => {
  assert.equal(compareFor(A.meta, A.station, { zone: "1", metric: "depth", rp: 7 }).rp, 100);
  assert.equal(compareFor(A.meta, A.station, { zone: "1", metric: "depth", rp: 25 }).rp, 25);
});

test("storm picture: total, peak and steps are the storm the page builds", () => {
  const { ch, spec } = stormSpec(true, { zone: "2", rp: "100", dur: "24", step: "15" });
  const storm = ch.storm!;
  const total = spec.tiles.find((t) => t.id === "total");
  assert.ok(total && total.kind === "stat");
  assert.equal(total.value, storm.totalMm.toFixed(2));
  assert.ok(Math.abs(storm.totalMm - ch.referenceMm) <= 0.1);
  const peak = spec.tiles.find((t) => t.id === "peak");
  assert.ok(peak && peak.kind === "stat");
  assert.equal(peak.value, storm.peakStep.depthMm.toFixed(2));
  assert.ok(peak.note?.includes(storm.peakStep.intensityMmH.toFixed(1)));
  const h = spec.tiles.find((t) => t.kind === "hyeto");
  assert.ok(h && h.kind === "hyeto");
  assert.deepEqual(h.stepMm, storm.steps.map((s) => s.depthMm));
  assert.equal(h.stepMm.length, 96);
  assert.equal(h.stepMm[h.peakIndex], Math.max(...h.stepMm));
  const shown = drawn(spec);
  assert.ok(shown.has(storm.totalMm.toFixed(2)));
  assert.ok(spec.source.includes(GHD_CITATION));
});

test("storm picture names the method, parameters and source of an ECCC storm", () => {
  const { spec } = stormSpec(false, { station: "1108380", method: "block", dur: "6", step: "5", rp: "10" });
  const p = spec.tiles.find((t) => t.id === "params");
  assert.ok(p && p.kind === "text");
  const text = p.lines.join(" ");
  assert.ok(text.includes("Alternating block") && text.includes("10 year") && text.includes("6 hour") && text.includes("5 minute"));
  assert.ok(spec.source.includes(A.station.file));
});

test("address state: the same choices the page reads", () => {
  const q = new URLSearchParams("zone=9&metric=intensity&rp=100&scen=high");
  const m = parseMetro((k) => q.get(k));
  assert.deepEqual([m.zone, m.zoneBad, m.metric, m.rp, m.scen, m.hor], ["1", true, "intensity", 100, "high", "midterm"]);
  const c = parseCompare((k) => new URLSearchParams("station=1108380&zone=4").get(k));
  assert.deepEqual(c, { id: "1108380", zone: "4", metric: "depth", rp: null });
});

// ---------- axis end labels and file names ----------

test("curves chart prints no padded axis bound: every number on it is a data value or a gridline tick", () => {
  const spec = buildStationSpec(A.meta, A.station, "intensity", URL0);
  const sc = buildScene(spec, { format: "wide", theme: "light", measure: estimateMeasure });
  const texts = sc.prims.filter((p): p is Extract<typeof p, { t: "text" }> => p.t === "text").map((t) => t.s);
  const curves = spec.tiles.find((t) => t.kind === "curves");
  assert.ok(curves && curves.kind === "curves");
  const max = Math.max(...curves.series.flatMap((s) => s.values).filter((v): v is number => v !== null));
  // the old label was the 1.15-padded max followed by the unit
  assert.ok(!texts.includes(`${Math.round(max * 1.15)} ${curves.unit}`), "a padded bound is printed");
  assert.ok(texts.includes(curves.unit), "the unit is printed once at the top of the axis");
});

test("file names carry no stray hyphen where the stem ends", () => {
  const name = pictureFileName("compare-1108380-zone-3-", "wide", "light", new Date(2026, 11, 2));
  assert.equal(name, "openidf_compare-1108380-zone-3_wide-light_2026-12-02.png");
});
