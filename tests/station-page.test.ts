import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DESCRIPTION_MAX, MIN_LINKS_IN, TITLE_MAX, nearbyLists, stationDescription, stationTitle } from "../lib/station-page.ts";
import type { IdfStationSummary } from "../lib/idf/types.ts";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const st = (id: string, name: string, lat: number, lon: number): IdfStationSummary => ({ id, name, prov: "BC", lat, lon, elevationM: null, firstYear: null, lastYear: null, nYears: null, subHourly: true });

test("a station title leads with the name and drops the suffix, then the words, to fit", () => {
  assert.deepEqual(stationTitle(st("1108380", "HOPE A", 49, -121)), { title: "Hope A, BC (1108380): IDF curves", bare: false });
  for (const name of ["AGASSIZ CDA RESEARCH STATION", "A VERY LONG STATION NAME THAT GOES ON AND ON AND ON"]) {
    const t = stationTitle(st("1100120", name, 49, -121));
    const full = t.bare ? t.title : `${t.title} | OpenIDF`;
    assert.ok(full.startsWith("A"), full);
    assert.ok(full.length <= TITLE_MAX || full.endsWith("(1100120)"), full);
  }
});

test("a station description is one whole sentence of at most 154 characters when the name allows", () => {
  for (const name of ["HOPE A", "WEST VANCOUVER MUNICIPAL HALL PUBLIC"]) {
    const d = stationDescription(st("1108380", name, 49, -121));
    assert.ok(d.startsWith("Official ECCC ") && d.endsWith("."), d);
    assert.ok(d.length <= DESCRIPTION_MAX, `${d.length}: ${d}`);
  }
});

test("every station is linked from at least three station pages, outliers included", () => {
  const all = Array.from({ length: 60 }, (_, i) => st(String(1000000 + i), `S${i}`, 49 + (i % 8) * 0.1, -123 + Math.floor(i / 8) * 0.1));
  all.push(st("2000000", "FAR", 70, -90));
  const linksIn = new Map<string, number>();
  for (const [from, list] of nearbyLists(all)) {
    assert.ok(!list.some((s) => s.id === from), "a page does not link to itself");
    assert.equal(new Set(list.map((s) => s.id)).size, list.length);
    for (const s of list) linksIn.set(s.id, (linksIn.get(s.id) ?? 0) + 1);
  }
  for (const s of all) assert.ok((linksIn.get(s.id) ?? 0) >= MIN_LINKS_IN, s.id);
});

test("the station page shows the name before the file loads and does not preload the nearby pages", () => {
  const page = read("../app/station/[id]/page.tsx");
  assert.match(page, /\{name \?\? `Station \$\{id\}`\}/);
  assert.match(page, /prefetch=\{false\}/);
  assert.match(page, /<StationView id=\{id\} name=\{name\} after=\{after\} \/>/);
  assert.equal((read("../components/idf/StationView.tsx").match(/\{after\}/g) ?? []).length, 2);
});
