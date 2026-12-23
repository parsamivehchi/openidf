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

/** How far from a dot's centre, in screen pixels, a click or a tap still counts as that dot. */
export const hitSlopPx = (coarsePointer: boolean) => (coarsePointer ? 10 : 5);

/** Of the dots caught around a click, the one nearest to it on screen. */
export function closestDot(at: { x: number; y: number }, dots: readonly DotProps[], project: (dot: DotProps) => { x: number; y: number }): DotProps | null {
  let best: DotProps | null = null;
  let bestPx = Infinity;
  for (const dot of dots) {
    const p = project(dot);
    const px = Math.hypot(p.x - at.x, p.y - at.y);
    if (px < bestPx) {
      best = dot;
      bestPx = px;
    }
  }
  return best;
}

/**
 * A bare click as a place, to 5 decimals. The whole-country view reaches past the date line, where the
 * map counts longitude below -180: bring it back into -180 to 180 so the address can be read.
 */
export function placeOfClick(lat: number, lng: number): DotProps {
  const lon = ((((lng + 180) % 360) + 360) % 360) - 180;
  return { lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5 };
}
