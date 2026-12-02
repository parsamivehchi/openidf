// Copied from Stormwatch lib/idf/types.ts at commit c62d9c9 (parsamivehchi/stormwatch). Types only are used here;
// the data itself is read at run time from Stormwatch's published files (see lib/idf/data.ts).
// IDF page: shared contracts.
//
// The data are ECCC Engineering Climate Datasets short duration rainfall IDF files (v3.40),
// converted once by scripts/build-idf.mjs into static files under public/data/idf/v3-40/:
//   index.json            one small row per station, for finding the nearest
//   stations/<id>.json    the full record for one station, as published
// The page reads them as static assets (no server route, nothing keyed on the visitor's point).
//
// Plain module. Files in lib/idf/ import each other with relative paths WITH the .ts extension
// and import nothing through "@/", so `node --test` can run them without a bundler.
//
// House rules carried through:
// - Values are ECCC's, as published. Nothing is refitted on this page. null = not published.
// - Coordinates in the files are to the whole minute (about 1 to 2 km): distances are approximate.
// - Every export names the source, version, release date, station, licence and "not a design value".

/** Path of the data folder under the app (pass through asset() from lib/base). */
export const IDF_DATA_DIR = "/data/idf/v3-40";

/** Durations as ECCC labels them, in file order. */
export type DurationLabel = "5 min" | "10 min" | "15 min" | "30 min" | "1 h" | "2 h" | "6 h" | "12 h" | "24 h";

/** Fields every data file carries (index.json and each station file). */
export interface IdfMeta {
  source: string;
  version: string; // "3.40"
  released: string; // "2025-12-05"
  url: string;
  licence: string;
  notes: string[];
  durations: DurationLabel[]; // 9
  durationsMin: number[]; // [5, 10, 15, 30, 60, 120, 360, 720, 1440]
  returnPeriods: number[]; // [2, 5, 10, 25, 50, 100, 200]
}

/** index.json: columns + one array row per station (kept small on purpose). */
export interface IdfIndexFile extends IdfMeta {
  count: number;
  columns: ["id", "name", "prov", "lat", "lon", "elevationM", "firstYear", "lastYear", "nYears", "subHourly"];
  stations: IdfIndexRow[];
}

/** [id, name, prov, lat, lon, elevationM, firstYear, lastYear, nYears, subHourly (1 = has 5 to 30 min values)] */
export type IdfIndexRow = [string, string, string, number, number, number | null, number | null, number | null, number | null, 0 | 1];

/** One index row read into named fields. */
export interface IdfStationSummary {
  id: string; // ECCC climate id, 7 characters, may contain letters (e.g. "10253G0")
  name: string;
  prov: string;
  lat: number;
  lon: number;
  elevationM: number | null;
  firstYear: number | null;
  lastYear: number | null;
  nYears: number | null;
  subHourly: boolean;
}

/** Year the annual maximum belongs to, then 9 values in mm (null = missing), duration order. */
export type AnnualMaxRow = [number, ...(number | null)[]];

/** The full published record for one station (stations/<id>.json is { ...IdfMeta, station }). */
export interface IdfStation extends IdfStationSummary {
  method: string | null; // "Gumbel - Method of moments"
  /** Table 2a: depth in mm, [duration][returnPeriod]; a whole duration is null when not published. */
  depth: (null | (number | null)[])[];
  /** Table 2b: rate in mm/h, same shape. */
  rate: (null | (number | null)[])[];
  /** Table 2b: 95% confidence half-width in mm/h (rate +/- ci), same shape. */
  ci: (null | (number | null)[])[];
  /** Years of record behind each duration's values (Table 2a #Years). */
  years: (number | null)[];
  /** Table 3: R = A * T^B, R in mm/h, T in hours, per return period. */
  fit: { A: (number | null)[]; B: (number | null)[]; meanPctError: (number | null)[] | null } | null;
  /** Years where an annual maximum exceeded the 100 year amount, as ECCC lists them. */
  warnings: { year: number; duration: string; mm: number; mm100: number }[];
  /** Table 1: annual maxima in mm. */
  annual: AnnualMaxRow[];
  /** Source file name inside the ECCC archive. */
  file: string;
}

export interface IdfStationFile extends IdfMeta {
  station: IdfStation;
}

/** A station found near the project point. */
export interface IdfCandidate extends IdfStationSummary {
  distanceKm: number;
  bearingDeg: number;
  compass: string;
  /** Station elevation minus site elevation, m. Null when either is unknown. */
  elevationDiffM: number | null;
  /** Whole years since the last year of record, against the year of `now`. */
  yearsSinceRecord: number | null;
  /** True when the station is beyond the search radius and was kept only to give at least 3 results. */
  outsideRadius?: boolean;
}

/** Stations whose published values ECCC's own files disagree on (shown on the station's card). */
export const KNOWN_ECCC_DISCREPANCIES: Record<string, string> = {
  "7027039":
    "ECCC publishes two records for this station: 1969-2021 (36 years) and 1969-2024 (38 years). This page shows the 1969-2021 record, because that is the one in the station's own file; the 1969-2024 record in ECCC's national summary gives 24 h amounts up to about 7 mm higher at 200 year (smaller differences at 12 h and shorter).",
};

export type IdfExportFormat = "csv-table" | "csv-annual" | "json";
