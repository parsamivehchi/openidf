// Stations near a point, from the index. Distances are approximate: the files give coordinates to
// the whole minute (about 1 to 2 km). Plain module.
import { bearingDeg, compass, distanceKm } from "../geo.ts";
import type { IdfStationSummary } from "./types.ts";

export interface Near extends IdfStationSummary {
  distanceKm: number;
  compass: string;
  /** True when the station is beyond the radius and kept only so that at least 3 are shown. */
  outsideRadius: boolean;
}

export const RADII_KM = [10, 25, 50, 100] as const;
export const DEFAULT_RADIUS_KM = 25;

export function nearest(stations: IdfStationSummary[], lat: number, lon: number, radiusKm: number, limit = 10): Near[] {
  const all = stations
    .map((s) => ({ ...s, distanceKm: distanceKm(lat, lon, s.lat, s.lon), compass: compass(bearingDeg(lat, lon, s.lat, s.lon)), outsideRadius: false }))
    .sort((a, b) => a.distanceKm - b.distanceKm || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  let inside = 0;
  while (inside < all.length && all[inside].distanceKm <= radiusKm) inside++;
  if (inside >= 3) return all.slice(0, Math.min(inside, limit));
  return all.slice(0, Math.min(3, limit, all.length)).map((c) => (c.distanceKm > radiusKm ? { ...c, outsideRadius: true } : c));
}
