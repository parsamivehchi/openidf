// Stations near a point, from the index. Distances are approximate: the files give coordinates to
// the whole minute (about 1 to 2 km). Plain module.
import { bearingDeg, compass, distanceKm, parseAt } from "../geo.ts";
import type { IdfStationSummary } from "./types.ts";

export interface Near extends IdfStationSummary {
  distanceKm: number;
  compass: string;
  /** True when the station is beyond the radius and kept only so that at least 3 are shown. */
  outsideRadius: boolean;
}

export const RADII_KM = [10, 25, 50, 100] as const;
export const DEFAULT_RADIUS_KM = 25;

/**
 * Beyond this distance an ECCC station is not "near" a place in any useful sense (a place in the
 * United States, say): the page stops listing it as nearest and says how far the closest one is.
 */
export const FAR_KM = 100;

/** The closest station when even it is farther than `km`, else null. */
export function farNearest<T extends { distanceKm: number }>(near: readonly T[], km: number = FAR_KM): T | null {
  return near.length > 0 && near[0].distanceKm > km ? near[0] : null;
}

export function nearest(stations: IdfStationSummary[], lat: number, lon: number, radiusKm: number, limit = 10): Near[] {
  const all = stations
    .map((s) => ({ ...s, distanceKm: distanceKm(lat, lon, s.lat, s.lon), compass: compass(bearingDeg(lat, lon, s.lat, s.lon)), outsideRadius: false }))
    .sort((a, b) => a.distanceKm - b.distanceKm || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  let inside = 0;
  while (inside < all.length && all[inside].distanceKm <= radiusKm) inside++;
  if (inside >= 3) return all.slice(0, Math.min(inside, limit));
  return all.slice(0, Math.min(3, limit, all.length)).map((c) => (c.distanceKm > radiusKm ? { ...c, outsideRadius: true } : c));
}

/** What a search box holds: a place as two numbers (comma or space between), or part of a station name. */
export function parsePlaceText(text: string): { kind: "coords"; lat: number; lon: number } | { kind: "name"; query: string } {
  const t = text.trim();
  const direct = parseAt(t);
  if (direct) return { kind: "coords", ...direct };
  const m = /^(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)$/.exec(t);
  if (m) {
    const p = parseAt(`${m[1]},${m[2]}`);
    if (p) return { kind: "coords", ...p };
  }
  return { kind: "name", query: t };
}

/** Stations whose name holds every word typed, names that start with the text first, then by name. */
export function searchStations(stations: IdfStationSummary[], query: string, limit = 8): IdfStationSummary[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const q = words.join(" ");
  return stations
    .filter((s) => {
      const n = s.name.toLowerCase();
      return words.every((w) => n.includes(w));
    })
    .sort((a, b) => Number(b.name.toLowerCase().startsWith(q)) - Number(a.name.toLowerCase().startsWith(q)) || a.name.localeCompare(b.name) || (a.id < b.id ? -1 : 1))
    .slice(0, limit);
}
