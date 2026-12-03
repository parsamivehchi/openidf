import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseIndex, parseStationFile, readIndex } from "../lib/idf/data.ts";
import { FAR_KM, farNearest, nearest, parsePlaceText, searchStations } from "../lib/idf/near.ts";
import { compareGrids, ratio } from "../lib/compare.ts";
import { currentGrid } from "../lib/ghd/ghd-idf.ts";

const dir = new URL("./fixtures/idf/v3-40/", import.meta.url);
const read = (p: string): unknown => JSON.parse(readFileSync(new URL(p, dir), "utf8"));
const stations = readIndex(parseIndex(read("index.json")));

describe("nearest stations", () => {
  it("Vancouver city hall: Vancouver Harbour CS is among the nearest and distances rise", () => {
    const near = nearest(stations, 49.2606, -123.114, 25);
    assert.ok(near.length >= 3);
    assert.ok(near.some((n) => n.id === "1108446"));
    for (let i = 1; i < near.length; i++) assert.ok(near[i].distanceKm >= near[i - 1].distanceKm);
  });
  it("a point in the open ocean still returns 3 stations, all marked outside the radius", () => {
    const near = nearest(stations, 45, -140, 25);
    assert.equal(near.length, 3);
    assert.ok(near.every((n) => n.outsideRadius));
  });
  it("a place in Idaho is far from every ECCC station, so none is called nearest", () => {
    const near = nearest(stations, 45.03235, -115.82771, 25);
    const far = farNearest(near);
    assert.ok(far, "the closest ECCC station is over 100 km away");
    assert.ok((far?.distanceKm ?? 0) > FAR_KM);
  });
  it("Vancouver has a station within 100 km, so the list stays", () => {
    assert.equal(farNearest(nearest(stations, 49.2606, -123.114, 25)), null);
    assert.equal(farNearest([]), null);
  });
});

describe("compare ECCC and GHD", () => {
  const f = parseStationFile(read("stations/1108380.json"));
  const eccc = { minutes: [5, 10, 15, 30, 60, 120, 360, 720, 1440], returnPeriods: [2, 5, 10, 25, 50, 100, 200], values: f.station.depth };
  const g = currentGrid("1", "depth");
  const ghd = { minutes: g.minutes, returnPeriods: g.returnPeriods, values: g.values };
  const c = compareGrids(eccc, ghd);

  it("matches durations by minutes: 9 shared, 48 h and 72 h are GHD only", () => {
    assert.equal(c.rows.length, 9);
    assert.deepEqual(c.ghdOnly, [2880, 4320]);
    assert.deepEqual(c.ecccOnly, []);
  });
  it("the ratio is GHD divided by ECCC, from the same two cells", () => {
    const row = c.rows.find((r) => r.minutes === 1440)!;
    const k = c.returnPeriods.indexOf(100);
    const e = f.station.depth[8]![5]!;
    assert.equal(row.eccc[k], e);
    assert.equal(row.ghd[k], g.values[8][5]);
    assert.equal(row.ratio[k], g.values[8][5]! / e);
  });
  it("a missing value on either side gives a null ratio, never zero", () => {
    assert.equal(ratio(null, 5), null);
    assert.equal(ratio(5, null), null);
    assert.equal(ratio(5, 0), null);
    assert.equal(ratio(11, 10), 1.1);
  });
  it("a station with no 5 to 30 minute values gives null cells in those rows", () => {
    const f2 = parseStationFile(read("stations/1100360.json"));
    const c2 = compareGrids({ ...eccc, values: f2.station.depth }, ghd);
    assert.ok(c2.rows[0].eccc.every((v) => v === null));
    assert.ok(c2.rows[0].ratio.every((v) => v === null));
  });
});

import { buildStationCsv } from "../lib/idf/export.ts";
describe("station CSV", () => {
  it("carries provenance, keeps nulls empty and writes no dash glyphs", () => {
    const f = parseStationFile(read("stations/1100360.json"));
    const { station, ...meta } = f;
    const csv = buildStationCsv(meta, station, "depth", "openidf test");
    const lines = csv.trim().split("\r\n");
    assert.ok(lines[0].startsWith("# Source: Environment and Climate Change Canada"));
    assert.ok(lines.some((l) => l.startsWith("# Licence: Open Government Licence")));
    assert.ok(lines.includes("# Not a design value: check with a qualified professional."));
    assert.equal(lines.find((l) => l.startsWith("5 min"))!, "5 min,,,,,,,");
    assert.ok(!/[\u2013\u2014]/.test(csv));
  });
});

describe("place search", () => {
  it("two numbers with a comma or a space are a place, anything else is a name", () => {
    assert.deepEqual(parsePlaceText("49.28, -123.12"), { kind: "coords", lat: 49.28, lon: -123.12 });
    assert.deepEqual(parsePlaceText("49.28 -123.12"), { kind: "coords", lat: 49.28, lon: -123.12 });
    assert.deepEqual(parsePlaceText(" Hope "), { kind: "name", query: "Hope" });
    assert.equal(parsePlaceText("95, 10").kind, "name");
  });
  it("finds stations by part of the name, starts first, and returns none for nonsense", () => {
    const hits = searchStations(stations, "hope");
    assert.ok(hits.length > 0 && hits.every((s) => s.name.toLowerCase().includes("hope")));
    assert.ok(hits.length <= 8);
    assert.equal(searchStations(stations, "zzzzqqq").length, 0);
    assert.equal(searchStations(stations, "   ").length, 0);
  });
});
