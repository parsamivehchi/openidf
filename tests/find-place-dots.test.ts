import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { closestDot, looksLikeName, noStationMessage, placeOfClick, PLACE_HINT, STATION_BOUNDS, stationDots } from "../lib/idf/map-points.ts";
import { nearest, searchStations, DEFAULT_RADIUS_KM } from "../lib/idf/near.ts";
import { formatAt, parseAt } from "../lib/geo.ts";
import type { IdfStationSummary } from "../lib/idf/types.ts";

const station = (id: string, name: string, lat: number, lon: number): IdfStationSummary => ({ id, name, prov: "BC", lat, lon, elevationM: null, firstYear: null, lastYear: null, nYears: null, subHourly: false });
const list = [station("1108380", "VANCOUVER SEA ISLAND CCG", 49.1833, -123.1833), station("1018620", "VICTORIA INTL A", 48.65, -123.4333), station("2400300", "ALERT", 72.6833, -52.7333)];
const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("one dot for every station, as [lon, lat] with the exact position beside it", () => {
  const dots = stationDots(list);
  assert.equal(dots.features.length, list.length);
  assert.deepEqual(dots.features[0].geometry.coordinates, [-123.1833, 49.1833]);
  assert.deepEqual(dots.features[0].properties, { lat: 49.1833, lon: -123.1833 });
});

test("the address a dot writes finds its own station first", () => {
  const { lat, lon } = stationDots(list).features[1].properties;
  const at = parseAt(formatAt(lat, lon));
  assert.ok(at);
  assert.equal(nearest(list, at.lat, at.lon, DEFAULT_RADIUS_KM)[0].id, "1018620");
});

test("of the dots caught around a tap, the nearest on screen wins", () => {
  const project = (d: { lat: number; lon: number }) => ({ x: d.lon, y: d.lat });
  const caught = [
    { lat: 10, lon: 10 },
    { lat: 3, lon: 4 },
  ];
  assert.deepEqual(closestDot({ x: 0, y: 0 }, caught, project), caught[1]);
  assert.equal(closestDot({ x: 0, y: 0 }, [], project), null);
});

test("the map opens on a box that holds the stations", () => {
  const [west, south, east, north] = STATION_BOUNDS;
  for (const s of list) assert.ok(s.lon >= west && s.lon <= east && s.lat >= south && s.lat <= north, s.name);
});

test("a city with no station is told to use the map or coordinates, and keeps the places to try", () => {
  assert.equal(searchStations(list, "Seattle").length, 0);
  assert.equal(noStationMessage("Seattle"), 'No station is named like "Seattle". Click the place on the map, or type its latitude and longitude.');
  const page = source("components/idf/FindPlace.tsx");
  assert.match(page, /\{\(!at \|\| noMatch\) && \(/);
  assert.equal(PLACE_HINT, "Click a dot or search to see the nearest stations.");
  assert.match(page, /\{PLACE_HINT\}/);
});

test("the place map is given the station list the page already holds", () => {
  assert.match(source("components/idf/FindPlace.tsx"), /stations=\{load\.state === "ok" \? load\.value\.stations : NO_STATIONS\}/);
  assert.doesNotMatch(source("components/idf/SiteMap.tsx"), /fetch\(|useIdfIndex|fetchIndex/);
});

test("a click past the date line still writes an address the page can read", () => {
  const p = placeOfClick(59.428081, -188.613634);
  assert.deepEqual(p, { lat: 59.42808, lon: 171.38637 });
  assert.ok(parseAt(formatAt(p.lat, p.lon)));
  assert.deepEqual(placeOfClick(49.2827, -123.1207), { lat: 49.2827, lon: -123.1207 });
});

test("half-typed coordinates are not answered as a station name", () => {
  for (const text of ["49.28,", "49.28, -12", "-123", "a"]) assert.equal(looksLikeName(text), false, text);
  for (const text of ["Seattle", "Hope", "St. John's", "Montr\u00e9al"]) assert.equal(looksLikeName(text), true, text);
});

test("a location message is not hidden behind the no-station line", () => {
  assert.match(source("components/idf/FindPlace.tsx"), /\(geoMsg \?\? noMatch\)/);
});
