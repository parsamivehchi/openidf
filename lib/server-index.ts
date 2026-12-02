// The ECCC station list, read on the server (page titles, the sitemap, unknown-station 404s).
// Same files the browser reads, from the same host in production. Any failure returns null and
// the caller falls back to a generic page: a data gap never turns into a made-up answer or a 404.
import { parseIndex, readIndex } from "./idf/data.ts";
import type { IdfStationSummary } from "./idf/types.ts";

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
