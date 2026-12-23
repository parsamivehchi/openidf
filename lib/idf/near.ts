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

/** The direction to a station, or "" when it is at the place itself (shows as 0.0 km) and has none. */
export const directionOf = (station: { distanceKm: number; compass: string }) => (station.distanceKm < 0.05 ? "" : station.compass);

/** The line above a list that had to reach past the radius to show 3 stations, else null. */
export function radiusNote(near: readonly Near[], radiusKm: number): string | null {
  if (!near.some((n) => n.outsideRadius)) return null;
  const inside = near.filter((n) => !n.outsideRadius).length;
  const lead = inside === 0 ? "No station lies" : inside === 1 ? "Only 1 station lies" : `Only ${inside} stations lie`;
  // A station at the place itself does describe the rain there.
  const doubt = directionOf(near[0]) ? " They may not describe the rain at your place." : "";
  return `${lead} inside ${radiusKm} km, so the three nearest are shown.${doubt}`;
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

/** Lower case without accents, so "Montr\u00e9al" finds MONTREAL. */
/** Names as people type them: no accents, no punctuation. ECCC writes an apostrophe as a space ("ST JOHN S A",
 *  "INT L", "L ASSOMPTION"), so those letters go back to their word. */
const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['\u2019.]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\bint l\b/g, "intl")
    .replace(/([a-z]) s\b/g, "$1s")
    .replace(/\b([dl]) (?=[a-z])/g, "$1");

/** Stations whose name holds every word typed, names that start with the text first, then by name. */
export function searchStations(stations: IdfStationSummary[], query: string, limit = 8): IdfStationSummary[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const q = words.join(" ");
  return stations
    .filter((s) => {
      const n = fold(s.name);
      return words.every((w) => n.includes(w));
    })
    .sort((a, b) => Number(fold(b.name).startsWith(q)) - Number(fold(a.name).startsWith(q)) || a.name.localeCompare(b.name) || (a.id < b.id ? -1 : 1))
    .slice(0, limit);
}
