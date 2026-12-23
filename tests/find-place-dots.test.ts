import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { closestDot, dotRadiusPx, dotReachPx, enterMessage, looksLikeName, noStationMessage, placeOfClick, PLACE_HINT, STATION_BOUNDS, stationDots } from "../lib/idf/map-points.ts";
import { directionOf, nearest, radiusNote, searchStations, DEFAULT_RADIUS_KM } from "../lib/idf/near.ts";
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
  assert.deepEqual(closestDot({ x: 0, y: 0 }, caught, project, 20), caught[1]);
  assert.equal(closestDot({ x: 0, y: 0 }, [], project, 20), null);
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

const projectFlat = (d: { lat: number; lon: number }) => ({ x: d.lon, y: d.lat });
const press = (dx: number, dy: number, coarse: boolean, zoom: number) => closestDot({ x: 0, y: 0 }, [{ lat: dy, lon: dx }], projectFlat, dotReachPx(coarse, zoom));

test("a press away from every dot stays a bare place", () => {
  // 12 px off on the diagonal, which the old square of 10 px each way caught.
  for (const zoom of [1.17, 3, 8]) assert.equal(press(8.5, 8.5, true, zoom), null, `zoom ${zoom}`);
  // A phone's opening view (zoom 1.17): Seattle is 5 px from the nearest Victoria station.
  assert.equal(press(3, 4, true, 1.17), null);
  assert.equal(press(3, 4, false, 1.17), null);
});

test("a press on or just beside a dot still picks it", () => {
  for (const zoom of [1.17, 2.7, 8]) for (const coarse of [true, false]) assert.ok(press(0, 3, coarse, zoom), `zoom ${zoom} coarse ${coarse}`);
  // Zoomed in, a finger gets more room than a mouse.
  assert.ok(press(0, 9, true, 8));
  assert.equal(press(0, 9, false, 8), null);
});

test("the dot radius follows the stops the map is painted from", () => {
  assert.deepEqual([1, 2, 4, 6, 10, 14].map(dotRadiusPx), [2.5, 2.5, 3, 3.5, 5, 5]);
});

const lone = [station("1", "LONE", 60, -100), station("2", "NEXT", 61, -100), station("3", "THIRD", 62, -100), station("4", "FOURTH", 63, -100)];

test("a station at the chosen point is counted, and has no direction", () => {
  const near = nearest(lone, 60, -100, DEFAULT_RADIUS_KM);
  assert.equal(radiusNote(near, DEFAULT_RADIUS_KM), "Only 1 station lies inside 25 km, so the three nearest are shown.");
  assert.equal(directionOf(near[0]), "");
  assert.equal(directionOf(near[1]), "N");
});

test("the short list line says how many stations are inside the radius", () => {
  const doubt = " They may not describe the rain at your place.";
  assert.equal(radiusNote(nearest(lone, 59, -100, 25), 25), `No station lies inside 25 km, so the three nearest are shown.${doubt}`);
  assert.equal(radiusNote(nearest(lone, 60.1, -100, 25), 25), `Only 1 station lies inside 25 km, so the three nearest are shown.${doubt}`);
  assert.equal(radiusNote(nearest(lone, 60.5, -100, 100), 100), `Only 2 stations lie inside 100 km, so the three nearest are shown.${doubt}`);
  assert.equal(radiusNote(nearest(lone, 61, -100, 500), 500), null);
});

test("Enter does not ask for a name over a list of matches", () => {
  const numbered = [station("5", "BAD LAKE IHD 102", 51, -108)];
  assert.equal(searchStations(numbered, "102").length, 1);
  assert.equal(enterMessage("102", 1), null);
  assert.match(enterMessage("102", 0) ?? "", /^Type a station name/);
  assert.equal(enterMessage("Seattle", 0), null);
});

test("an accented name finds the station", () => {
  const list = [station("7", "MONTREAL INTL A", 45.47, -73.74)];
  assert.equal(searchStations(list, "Montr\u00e9al").length, 1);
});

test("a name typed with its punctuation finds the station", () => {
  const list = ["ST JOHN S A", "ST JOHNS WEST CLIMATE", "CALGARY INT L CS", "L ASSOMPTION", "ST ISIDORE D AUCKLAND", "TROIS-RIVIERES"].map((name, i) => station(`t${i}`, name, 47, -52));
  const found = (typed: string) => searchStations(list, typed).map((s) => s.name);
  assert.deepEqual(found("St. John's"), ["ST JOHN S A", "ST JOHNS WEST CLIMATE"]);
  assert.deepEqual(found("St. John\u2019s West"), ["ST JOHNS WEST CLIMATE"]);
  assert.deepEqual(found("st john s"), ["ST JOHN S A", "ST JOHNS WEST CLIMATE"]);
  assert.deepEqual(found("calgary int'l"), ["CALGARY INT L CS"]);
  assert.deepEqual(found("L'Assomption"), ["L ASSOMPTION"]);
  assert.deepEqual(found("St-Isidore d\u2019Auckland"), ["ST ISIDORE D AUCKLAND"]);
  assert.deepEqual(found("Trois Rivi\u00e8res"), ["TROIS-RIVIERES"]);
  assert.deepEqual(found("..."), []);
});
