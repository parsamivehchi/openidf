// Copied from Stormwatch lib/site/geo.ts at commit c62d9c9 (parsamivehchi/stormwatch): parseAt, formatAt,
// distanceKm, bearingDeg and compass, unchanged. areasNear is left out (it needs Stormwatch's area boxes).

export const EARTH_RADIUS_KM = 6371.0088;

const RAD = Math.PI / 180;
const COMPASS_POINTS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;

/** Parse "49.2827,-123.1207" (lat,lon; spaces allowed after the comma). Null unless both are finite, lat in [-90, 90], lon in [-180, 180], at most 6 decimals kept (rounded). */
export function parseAt(raw: string | null): { lat: number; lon: number } | null {
  if (raw === null || raw === undefined) return null;
  const parts = String(raw).split(",");
  if (parts.length !== 2) return null;
  const nums: number[] = [];
  for (const part of parts) {
    const s = part.trim();
    if (s === "") return null;
    const n = Number(s);
    if (!Number.isFinite(n)) return null;
    nums.push(n);
  }
  const [lat, lon] = nums;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { lat: round6(lat), lon: round6(lon) };
}

function round6(n: number): number {
  const r = Math.round(n * 1e6) / 1e6;
  return r === 0 ? 0 : r; // no negative zero
}

/** "49.282700,-123.120700" with exactly `digits` decimals (default 5). The inverse of parseAt. */
export function formatAt(lat: number, lon: number, digits: number = 5): string {
  return `${lat.toFixed(digits)},${lon.toFixed(digits)}`;
}

/** Great-circle distance in km (haversine, EARTH_RADIUS_KM). */
export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const p1 = lat1 * RAD;
  const p2 = lat2 * RAD;
  const dp = (lat2 - lat1) * RAD;
  const dl = (lon2 - lon1) * RAD;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Initial bearing from point 1 to point 2, degrees clockwise from true north, in [0, 360). */
export function bearingDeg(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const p1 = lat1 * RAD;
  const p2 = lat2 * RAD;
  const dl = (lon2 - lon1) * RAD;
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  const deg = (Math.atan2(y, x) / RAD + 360) % 360;
  // atan2 can hand back 360 - tiny after the modulo for a value like -1e-15
  return deg >= 360 ? 0 : deg;
}

/** 8 point compass for a bearing: N, NE, E, SE, S, SW, W, NW (each sector 45 degrees centred on its direction). */
export function compass(deg: number): string {
  const d = ((deg % 360) + 360) % 360;
  return COMPASS_POINTS[Math.floor((d + 22.5) / 45) % 8];
}
