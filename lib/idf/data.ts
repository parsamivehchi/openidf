// Reading Stormwatch's published ECCC IDF files. OpenIDF stores no copy: the browser asks the same
// host that serves Stormwatch, so there is one source of truth and nothing to keep in step.
//
//   <base>/index.json           one row per station
//   <base>/stations/<id>.json   the full published record for one station
//
// A file that does not match the shape in lib/idf/types.ts is rejected with a plain message and the
// page shows it as a data gap. Nothing is repaired or filled in. Plain module (relative imports
// with the .ts extension) so node --test can run it.
import type { IdfIndexFile, IdfStationFile, IdfStationSummary } from "./types.ts";

/**
 * Base address of the data, as the browser requests it. On the live host this is a same-origin path.
 * A local build sets NEXT_PUBLIC_IDF_DATA_BASE to a proxy path (see next.config.ts), because the live
 * host does not send CORS headers.
 */
export const IDF_DATA_BASE: string = process.env.NEXT_PUBLIC_IDF_DATA_BASE ?? "/stormwatch/data/idf/v3-40";

const COLUMNS = ["id", "name", "prov", "lat", "lon", "elevationM", "firstYear", "lastYear", "nYears", "subHourly"];
const N_DURATIONS = 9;
const N_RETURN_PERIODS = 7;

export function stationIdOk(id: string): boolean {
  return /^[A-Za-z0-9]{3,12}$/.test(id);
}

function bad(what: string): never {
  throw new Error(`The data file does not look the way OpenIDF expects (${what}).`);
}

function isGrid(v: unknown): boolean {
  return (
    Array.isArray(v) &&
    v.length === N_DURATIONS &&
    v.every((row) => row === null || (Array.isArray(row) && row.length === N_RETURN_PERIODS && row.every((x) => x === null || typeof x === "number")))
  );
}

export function parseIndex(json: unknown): IdfIndexFile {
  const f = json as Partial<IdfIndexFile> | null;
  if (!f || typeof f !== "object") return bad("index is not an object");
  if (JSON.stringify(f.columns) !== JSON.stringify(COLUMNS)) bad("index columns changed");
  if (!Array.isArray(f.stations) || f.stations.length === 0) bad("index has no stations");
  if (!f.stations.every((r) => Array.isArray(r) && r.length === COLUMNS.length && typeof r[0] === "string" && typeof r[3] === "number" && typeof r[4] === "number")) bad("an index row is malformed");
  if (!Array.isArray(f.durationsMin) || f.durationsMin.length !== N_DURATIONS) bad("index durations changed");
  if (!Array.isArray(f.returnPeriods) || f.returnPeriods.length !== N_RETURN_PERIODS) bad("index return periods changed");
  if (typeof f.licence !== "string" || typeof f.version !== "string") bad("index lacks version or licence");
  return f as IdfIndexFile;
}

export function parseStationFile(json: unknown): IdfStationFile {
  const f = json as Partial<IdfStationFile> | null;
  if (!f || typeof f !== "object" || !f.station || typeof f.station !== "object") return bad("station file has no station");
  const s = f.station;
  if (typeof s.id !== "string" || typeof s.name !== "string" || typeof s.lat !== "number" || typeof s.lon !== "number") bad("station identity missing");
  if (!isGrid(s.depth) || !isGrid(s.rate) || !isGrid(s.ci)) bad("a depth, rate or confidence table has the wrong shape");
  if (!Array.isArray(s.annual) || !Array.isArray(s.years) || s.years.length !== N_DURATIONS) bad("annual maxima missing");
  if (!Array.isArray(f.durations) || f.durations.length !== N_DURATIONS) bad("duration names changed");
  if (typeof f.version !== "string" || typeof f.released !== "string" || typeof f.licence !== "string") bad("station file lacks version, release date or licence");
  if (!Array.isArray(f.durationsMin) || f.durationsMin.length !== N_DURATIONS || !Array.isArray(f.returnPeriods) || f.returnPeriods.length !== N_RETURN_PERIODS) bad("durations or return periods changed");
  return f as IdfStationFile;
}

/** Read the index columns into named fields. */
export function readIndex(file: IdfIndexFile): IdfStationSummary[] {
  return file.stations.map((r) => ({
    id: r[0],
    name: r[1],
    prov: r[2],
    lat: r[3],
    lon: r[4],
    elevationM: r[5],
    firstYear: r[6],
    lastYear: r[7],
    nYears: r[8],
    subHourly: r[9] === 1,
  }));
}

async function getJson(url: string, fetcher: typeof fetch): Promise<unknown> {
  const res = await fetcher(url);
  if (!res.ok) throw new Error(`The data server answered ${res.status}.`);
  return res.json();
}

export async function fetchIndex(base: string = IDF_DATA_BASE, fetcher: typeof fetch = fetch): Promise<IdfIndexFile> {
  return parseIndex(await getJson(`${base}/index.json`, fetcher));
}

export async function fetchStation(id: string, base: string = IDF_DATA_BASE, fetcher: typeof fetch = fetch): Promise<IdfStationFile> {
  if (!stationIdOk(id)) throw new Error("That is not a station id.");
  return parseStationFile(await getJson(`${base}/stations/${encodeURIComponent(id)}.json`, fetcher));
}
