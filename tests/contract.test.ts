// Contract test: the committed fixture is a copy of files Stormwatch publishes (index.json and two
// station files under public/data/idf/v3-40, Stormwatch commit c62d9c9). It must parse with the copied
// types and the shape checks in lib/idf/data.ts. When Stormwatch changes the schema, this fails first.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fetchIndex, fetchStation, parseIndex, parseStationFile, readIndex, stationIdOk } from "../lib/idf/data.ts";
import type { IdfIndexFile, IdfStationFile } from "../lib/idf/types.ts";

const dir = new URL("./fixtures/idf/v3-40/", import.meta.url);
const read = (p: string): unknown => JSON.parse(readFileSync(new URL(p, dir), "utf8"));

describe("fixture parses with the copied types", () => {
  const index: IdfIndexFile = parseIndex(read("index.json"));
  const rows = readIndex(index);

  it("index: version, licence, columns and counts", () => {
    assert.equal(index.count, index.stations.length);
    assert.equal(index.durationsMin.length, 9);
    assert.deepEqual(index.returnPeriods, [2, 5, 10, 25, 50, 100, 200]);
    assert.match(index.licence, /Open Government Licence/);
    assert.equal(rows.length, index.count);
  });

  it("index: every row has finite coordinates and a station id that fetchStation accepts", () => {
    for (const r of rows) {
      assert.ok(Number.isFinite(r.lat) && Number.isFinite(r.lon), r.id);
      assert.ok(stationIdOk(r.id), r.id);
    }
  });

  for (const id of ["1108380", "1100360"]) {
    it(`station ${id}: tables have 9 durations by 7 return periods`, () => {
      const f: IdfStationFile = parseStationFile(read(`stations/${id}.json`));
      assert.equal(f.station.id, id);
      for (const t of [f.station.depth, f.station.rate, f.station.ci]) assert.equal(t.length, 9);
      const row = rows.find((r) => r.id === id);
      assert.ok(row, "station is in the index");
      assert.equal(row.name, f.station.name);
    });
  }

  it("a station without 5 to 30 minute values keeps null, never zero", () => {
    const f = parseStationFile(read("stations/1100360.json"));
    assert.equal(f.station.depth[0], null);
    assert.equal(f.station.depth[1], null);
  });
});

describe("rejecting files that do not match", () => {
  it("a changed column list is refused", () => {
    const idx = read("index.json") as IdfIndexFile;
    assert.throws(() => parseIndex({ ...idx, columns: ["id", "name"] }), /does not look the way/);
  });
  it("a table with the wrong number of durations is refused", () => {
    const f = read("stations/1108380.json") as IdfStationFile;
    assert.throws(() => parseStationFile({ ...f, station: { ...f.station, depth: f.station.depth.slice(1) } }), /wrong shape/);
  });
  it("a bad station id never reaches a URL", async () => {
    await assert.rejects(fetchStation("../x"), /not a station id/);
  });
});

describe("fetching goes through the base address", () => {
  it("requests <base>/index.json and <base>/stations/<id>.json and surfaces an HTTP error", async () => {
    const seen: string[] = [];
    const fake = (async (url: string) => {
      seen.push(url);
      if (url.endsWith("/index.json")) return new Response(JSON.stringify(read("index.json")));
      if (url.endsWith("/stations/1108380.json")) return new Response(JSON.stringify(read("stations/1108380.json")));
      return new Response("nope", { status: 404 });
    }) as unknown as typeof fetch;
    await fetchIndex("/b", fake);
    await fetchStation("1108380", "/b", fake);
    assert.deepEqual(seen, ["/b/index.json", "/b/stations/1108380.json"]);
    await assert.rejects(fetchStation("1100360", "/b", fake), /answered 404/);
  });
});
