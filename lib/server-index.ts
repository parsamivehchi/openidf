// The ECCC station list and station files, read on the server (page titles, the sitemap, unknown-station
// 404s, and the tables in a station page's HTML).
// Same files the browser reads, from the same host in production. Any failure returns null and
// the caller falls back to a generic page: a data gap never turns into a made-up answer or a 404.
import { fetchStation, parseIndex, readIndex } from "./idf/data.ts";
import type { IdfMeta, IdfStation, IdfStationSummary } from "./idf/types.ts";

const SITE_ORIGIN = process.env.NEXT_PUBLIC_SITE_ORIGIN ?? "https://mivehchi.app";

export async function serverStations(): Promise<IdfStationSummary[] | null> {
  // IDF_DATA_ORIGIN is the local-dev override (see next.config.ts); production reads the live host.
  const origin = process.env.IDF_DATA_ORIGIN ?? SITE_ORIGIN;
  try {
    const res = await fetch(`${origin}/stormwatch/data/idf/v3-40/index.json`, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    return readIndex(parseIndex(await res.json()));
  } catch {
    return null;
  }
}

/** One station's published record and the fields that say which release it is. */
export interface StationData {
  station: IdfStation;
  meta: IdfMeta;
}

/** The page waits on this before it is sent, and the browser can still read the file itself. */
const STATION_WAIT_MS = 3000;

/**
 * One station file, or null when it cannot be read, does not look right, or is for another station.
 * The page then says so in words: it never draws a table from a file it could not check.
 */
export async function serverStation(id: string): Promise<StationData | null> {
  const origin = process.env.IDF_DATA_ORIGIN ?? SITE_ORIGIN;
  try {
    const { station, ...meta } = await fetchStation(id, `${origin}/stormwatch/data/idf/v3-40`, (url) => fetch(url, { signal: AbortSignal.timeout(STATION_WAIT_MS) }));
    return station.id === id ? { station, meta } : null;
  } catch {
    return null;
  }
}
