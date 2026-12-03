// NOAA Atlas 14 point precipitation frequency estimates, from the NWS Precipitation Frequency Data
// Server (PFDS), read for one point. Plain module: no fetch here, so it is tested on saved answers.
//
// The server answers with JavaScript-like text (quantiles = [[...]]; region = '...'), not JSON, and
// sends no CORS header, so the app asks it from the server (app/api/noaa-pf/route.ts).
// Request: cgi_readH5.py?lat=<lat>&lon=<lon>&type=pf&data=depth&units=metric&series=ams
// Rows are durations (5 min to 60 days); columns are annual exceedance probabilities 1/2 to 1/1000
// of the annual maximum series, the same series type as the ECCC IDF files. Depth in mm, as
// published (whole millimetres). A point outside every NOAA Atlas 14 project area answers
// result = 'none' with "Error 3.0: Selected location is not within a project area" (Washington
// and Oregon, checked 2026-12-03 at Seattle, Bellingham, Portland and Spokane; and Canada).

export const PFDS_DURATIONS_MIN = [5, 10, 15, 30, 60, 120, 180, 360, 720, 1440, 2880, 4320, 5760, 10080, 14400, 28800, 43200, 64800, 86400] as const;
export const PFDS_AMS_RETURN_YEARS = [2, 5, 10, 25, 50, 100, 200, 500, 1000] as const;

export interface NoaaPfPoint {
  covered: true;
  lat: number;
  lon: number;
  /** "NOAA Atlas 14 Volume 2 Version 3" */
  atlas: string;
  region: string;
  volume: string;
  version: string;
  durationsMin: number[];
  returnYears: number[];
  /** depthMm[d][r]: depth for duration d and return period r; null where the answer had no number. */
  depthMm: (number | null)[][];
  /** The 90% confidence bounds NOAA gives with each estimate. */
  lowerMm: (number | null)[][];
  upperMm: (number | null)[][];
}

export interface NoaaPfNone {
  covered: false;
  lat: number;
  lon: number;
  /** NOAA's own reason, as written. */
  reason: string;
}

export type NoaaPf = NoaaPfPoint | NoaaPfNone;

/** What the app's route answers: NOAA's point, where it came from, and when it was read. */
export interface NoaaPfAnswer {
  point: NoaaPf;
  source: { name: string; agency: string; url: string };
  fetchedAt: string;
}

function field(text: string, name: string): string | null {
  const m = new RegExp(`^\\s*${name}\\s*=\\s*'([^']*)'\\s*;`, "m").exec(text);
  return m ? m[1] : null;
}

function grid(text: string, name: string): (number | null)[][] | null {
  const m = new RegExp(`^\\s*${name}\\s*=\\s*(\\[\\[[\\s\\S]*?\\]\\])\\s*;`, "m").exec(text);
  if (!m) return null;
  let rows: unknown;
  try {
    rows = JSON.parse(m[1].replace(/'/g, '"'));
  } catch {
    return null;
  }
  if (!Array.isArray(rows)) return null;
  return rows.map((row) =>
    Array.isArray(row)
      ? row.map((v) => {
          const n = typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
          return Number.isFinite(n) && n >= 0 ? n : null;
        })
      : [],
  );
}

const empty = (rows: number, cols: number): null[][] => Array.from({ length: rows }, () => Array.from({ length: cols }, () => null));

/** Reads one PFDS answer. Throws only on an answer it cannot make sense of. */
export function parsePfds(text: string, lat: number, lon: number): NoaaPf {
  const result = field(text, "result");
  if (result === "none") {
    // NOAA's message ends with the path of its own metadata file: kept out of the page.
    const reason = (/ErrorMsg\s*=\s*'([^']*)'/.exec(text)?.[1] ?? "no estimate for this point").replace(/\s+with xmlFile[\s\S]*$/i, "").trim();
    return { covered: false, lat, lon, reason };
  }
  if (result !== "values") throw new Error("NOAA's answer has no result line");
  const depth = grid(text, "quantiles");
  if (!depth || depth.length !== PFDS_DURATIONS_MIN.length || depth.some((r) => r.length !== PFDS_AMS_RETURN_YEARS.length)) {
    throw new Error("NOAA's answer is not 19 durations by 9 return periods");
  }
  const bounds = (name: string) => {
    const g = grid(text, name);
    return g && g.length === depth.length && g.every((r) => r.length === PFDS_AMS_RETURN_YEARS.length) ? g : empty(depth.length, PFDS_AMS_RETURN_YEARS.length);
  };
  const volume = field(text, "volume") ?? "";
  const version = field(text, "version") ?? "";
  return {
    covered: true,
    lat,
    lon,
    atlas: `NOAA Atlas 14 Volume ${volume}${version ? ` Version ${version}` : ""}`,
    region: field(text, "region") ?? "",
    volume,
    version,
    durationsMin: [...PFDS_DURATIONS_MIN],
    returnYears: [...PFDS_AMS_RETURN_YEARS],
    depthMm: depth,
    lowerMm: bounds("lower"),
    upperMm: bounds("upper"),
  };
}

/** Intensity in mm/h from a depth in mm over a duration in minutes. Null stays null. */
export function intensityMmH(depthMm: number | null, durationMin: number): number | null {
  return depthMm === null || !(durationMin > 0) ? null : (depthMm * 60) / durationMin;
}

/**
 * The point the app asks NOAA about: rounded to 0.01 degree (about 1 km), so nearby clicks share
 * one cached answer and the cache key is fixed. Null outside the box NOAA Atlas 14 could cover
 * (the 50 states, Puerto Rico and the Pacific islands all sit inside it).
 */
export function pfdsPoint(lat: number, lon: number): { lat: number; lon: number } | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -20 || lat > 72 || lon < -180 || lon > -60) return null;
  return { lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100 };
}

export function pfdsUrl(p: { lat: number; lon: number }): string {
  return `https://hdsc.nws.noaa.gov/cgi-bin/new/cgi_readH5.py?lat=${p.lat.toFixed(2)}&lon=${p.lon.toFixed(2)}&type=pf&data=depth&units=metric&series=ams`;
}

/** NOAA's own page for the point (map, 90% bounds, the partial duration series, 200 to 1000 years). */
export function pfdsPageUrl(p: { lat: number; lon: number }): string {
  const conus = p.lat >= 24 && p.lat <= 50 && p.lon >= -125 && p.lon <= -66;
  return conus ? `https://hdsc.nws.noaa.gov/pfds/pfds_map_cont.html?lat=${p.lat.toFixed(2)}&lon=${p.lon.toFixed(2)}` : "https://hdsc.nws.noaa.gov/pfds/";
}

/**
 * Roughly Washington and Oregon, where NOAA Atlas 14 has no estimate: a box from the California
 * line to the Canada line, Pacific coast to the Idaho line, less the Canadian islands south of 49
 * (Victoria and the Gulf Islands). Only decides whether to say "NOAA has nothing here"; a point NOAA
 * does cover always gets its numbers whatever this says.
 */
export function inNoaaGap(lat: number, lon: number): boolean {
  if (lat < 41.99 || lat > 49.0 || lon < -124.9 || lon > -116.46) return false;
  if (lat > 48.3 && lon < -123.15) return false;
  return true;
}
