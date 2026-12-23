// The station dots on the place map, and the two lines of words that go with them. Plain module
// (relative imports with the .ts extension) so node --test can run it.
import type { FeatureCollection, Point } from "geojson";
import type { IdfStationSummary } from "./types.ts";

export const PLACE_HINT = "Click a dot or search to see the nearest stations.";

export const noStationMessage = (query: string) => `No station is named like "${query}". Click the place on the map, or type its latitude and longitude.`;

/** True when the text reads as a name. Half-typed coordinates ("49.28,") hold no letter. */
export const looksLikeName = (query: string) => query.length >= 2 && /\p{L}/u.test(query);

/** The box that holds every ECCC station (index version 3.40), as west, south, east, north. The map opens on it. */
export const STATION_BOUNDS: [number, number, number, number] = [-141, 41.9, -52.7, 72.7];

export interface DotProps {
  lat: number;
  lon: number;
}

/** One dot per station. The properties carry the exact position: map tiles round the drawn geometry. */
export function stationDots(stations: readonly IdfStationSummary[]): FeatureCollection<Point, DotProps> {
  return {
    type: "FeatureCollection",
    features: stations.map((s) => ({ type: "Feature", geometry: { type: "Point", coordinates: [s.lon, s.lat] }, properties: { lat: s.lat, lon: s.lon } })),
  };
}

/** The drawn radius of a station dot in pixels, as [zoom, radius] stops. The map layer is painted from these. */
export const DOT_RADIUS_STOPS: readonly (readonly [number, number])[] = [
  [2, 2.5],
  [6, 3.5],
  [10, 5],
];

export function dotRadiusPx(zoom: number): number {
  let [z0, r0] = DOT_RADIUS_STOPS[0];
  if (zoom <= z0) return r0;
  for (const [z1, r1] of DOT_RADIUS_STOPS.slice(1)) {
    if (zoom <= z1) return r0 + ((r1 - r0) * (zoom - z0)) / (z1 - z0);
    [z0, r0] = [z1, r1];
  }
  return r0;
}

/**
 * How far from a dot's centre, in screen pixels, a click or a tap still counts as that dot: the drawn
 * dot and a small margin. Anything farther stays a bare place. The margin is smallest when zoomed far
 * out, where a few pixels are tens of kilometres (at a phone's opening view Seattle is 5 px from a
 * Victoria station), and a finger gets more of it only once zoomed in.
 */
export function dotReachPx(coarsePointer: boolean, zoom: number): number {
  const margin = zoom < 2 ? 1.5 : zoom < 4 || !coarsePointer ? 3 : 6;
  return dotRadiusPx(zoom) + margin;
}

/** Of the dots caught around a click, the one nearest to it on screen, if it is within `maxPx` in a straight line. */
export function closestDot(at: { x: number; y: number }, dots: readonly DotProps[], project: (dot: DotProps) => { x: number; y: number }, maxPx: number): DotProps | null {
  let best: DotProps | null = null;
  let bestPx = Infinity;
  for (const dot of dots) {
    const p = project(dot);
    const px = Math.hypot(p.x - at.x, p.y - at.y);
    if (px <= maxPx && px < bestPx) {
      best = dot;
      bestPx = px;
    }
  }
  return best;
}

/** What Enter says about words that are not a place: nothing when the box already answers them. */
export const enterMessage = (query: string, matchCount: number) =>
  looksLikeName(query) || matchCount > 0 ? null : "Type a station name, or latitude and longitude, for example 49.2827, -123.1207.";

/**
 * A bare click as a place, to 5 decimals. The whole-country view reaches past the date line, where the
 * map counts longitude below -180: bring it back into -180 to 180 so the address can be read.
 */
export function placeOfClick(lat: number, lng: number): DotProps {
  const lon = ((((lng + 180) % 360) + 360) % 360) - 180;
  return { lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5 };
}
