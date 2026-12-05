// Shared fixtures for the share picture tests: one spec of every page type.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildStationSpec } from "../../lib/share/build/station.ts";
import { buildMetroSpec } from "../../lib/share/build/metro.ts";
import { buildCompareSpec } from "../../lib/share/build/compare.ts";
import { buildStormSpec } from "../../lib/share/build/storm.ts";
import { buildCardSpec } from "../../lib/share/build/card.ts";
import { resolveStorm } from "../../lib/design-storm/resolve.ts";
import { parseStationFile } from "../../lib/idf/data.ts";
import { ogSpec } from "../../lib/share/og-spec.ts";
import type { BentoSpec } from "../../lib/share/types.ts";

const read = (f: string) => parseStationFile(JSON.parse(readFileSync(new URL(`../fixtures/${f}`, import.meta.url), "utf8")));
const f1 = read("eccc-1108380.json");
const f2 = read("eccc-1084490.json");
const split = (f: ReturnType<typeof read>) => {
  const { station, ...meta } = f;
  return { station, meta };
};
export const A = split(f1);
export const B = split(f2);
export const URL0 = "https://mivehchi.app/openidf/station/1108380?view=depth&at=49.19,-123.18";

export function stormSpec(zone: boolean, qs: Record<string, string>) {
  const q = new URLSearchParams(qs);
  const ch = resolveStorm((k) => q.get(k), zone ? "ghd" : "eccc", q.get("zone"), zone ? null : A);
  assert.ok(ch.source && ch.storm, "storm built");
  return {
    ch,
    spec: buildStormSpec({ source: ch.source!, storm: ch.storm!, curveKind: ch.curveKind, referenceMm: ch.referenceMm, rp: ch.rp, dur: ch.dur, step: ch.step, meta: zone ? null : A.meta, file: zone ? null : A.station.file }, "https://mivehchi.app/openidf/design-storm?zone=2&rp=100"),
  };
}

// The link preview of the design storm page with no settings in its address (/og?p=storm): what the page passes as og:image when nothing is chosen.
export const stormIntro = await ogSpec("storm", () => null);
export const stationCard = await ogSpec("station", (k) => (k === "id" ? "not-an-id" : null));

export const specs: [string, BentoSpec][] = [
  ["station intensity", buildStationSpec(A.meta, A.station, "intensity", URL0)],
  ["station depth", buildStationSpec(A.meta, A.station, "depth", URL0)],
  ["station without sub-hourly", buildStationSpec(B.meta, B.station, "depth", URL0)],
  ["metro all", buildMetroSpec({ zone: "3", metric: "depth", rp: null, scen: null, hor: "midterm" }, "https://mivehchi.app/openidf/metro-vancouver?zone=3")],
  ["metro future", buildMetroSpec({ zone: "6", metric: "intensity", rp: 100, scen: "high", hor: "longterm" }, "https://mivehchi.app/openidf/metro-vancouver?zone=6&metric=intensity&rp=100&scen=high&hor=longterm")],
  ["compare", buildCompareSpec(A.meta, A.station, { zone: "2", metric: "depth", rp: 100 }, "https://mivehchi.app/openidf/compare?station=1108380&zone=2")],
  ["storm ghd", stormSpec(true, { zone: "2", rp: "100", dur: "24", step: "15" }).spec],
  ["storm eccc block", stormSpec(false, { station: "1108380", method: "block", dur: "6", step: "5", rp: "10" }).spec],
  ["storm no settings", stormIntro],
  ["station card", stationCard],
  ["page card", buildCardSpec({ kind: "Page", title: "OpenIDF", where: "Rainfall IDF curves for Canada", what: ["Published ECCC IDF curves", "Metro Vancouver zones", "Design storms"], source: "Source: Environment and Climate Change Canada.", retrieved: "ECCC IDF data", url: "https://mivehchi.app/openidf", fileStem: "openidf" })],
];

