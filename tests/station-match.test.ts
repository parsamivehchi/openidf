// The design storm station picker: typing a name finds the station, accents and case ignored.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { exactStation, matchStations } from "../lib/idf/match.ts";

const list = [
  { id: "1113543", name: "HOPE AIRPORT" },
  { id: "1108380", name: "VANCOUVER INTL A" },
  { id: "7016294", name: "MONTRÉAL/PIERRE ELLIOTT TRUDEAU" },
  { id: "10253G0", name: "HOPE SLIDE" },
];

describe("station picker match", () => {
  it("partial, case-insensitive name", () => assert.equal(matchStations(list, "hope air")[0]?.id, "1113543"));
  it("ignores accents either way", () => {
    assert.equal(matchStations(list, "montreal")[0]?.id, "7016294");
    assert.equal(matchStations(list, "MONTRÉAL")[0]?.id, "7016294");
  });
  it("starts-with beats contains", () => assert.equal(matchStations(list, "hope")[0]?.id, "1113543"));
  it("matches a partial id", () => assert.equal(matchStations(list, "10253")[0]?.id, "10253G0"));
  it("exact label and id still select", () => {
    assert.equal(exactStation(list, "Hope Airport (1113543)")?.id, "1113543");
    assert.equal(exactStation(list, "1108380")?.id, "1108380");
  });
  it("a partial name is not an exact pick while typing", () => assert.equal(exactStation(list, "hope"), undefined));
  it("no match gives an empty list", () => assert.deepEqual(matchStations(list, "zzzz"), []));
});
