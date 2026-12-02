// The link-preview picture for a page, from its address. Server side. Uses the same builders as the
// share sheet; the only data it reads is the committed GHD files and the ECCC station file that
// Stormwatch publishes (the same file the page reads). When that file cannot be read, a card with no
// numbers is drawn instead, never a guess.
import { BASE_PATH } from "../base.ts";
import { fetchStation } from "../idf/data.ts";
import { resolveStorm } from "../design-storm/resolve.ts";
import { pageUrl } from "./format.ts";
import { buildCardSpec } from "./build/card.ts";
import { buildCompareSpec } from "./build/compare.ts";
import { buildMetroSpec } from "./build/metro.ts";
import { buildStationSpec } from "./build/station.ts";
import { buildStormSpec } from "./build/storm.ts";
import { parseCompare, parseMetro, parseStationView } from "./state.ts";
import { stationIdOk } from "../idf/data.ts";
import type { BentoSpec } from "./types.ts";

export const SITE_ORIGIN = process.env.NEXT_PUBLIC_SITE_ORIGIN ?? "https://mivehchi.app";

export type OgKind = "station" | "metro" | "compare" | "storm";

/** Where the ECCC station files are read from on the server (same host in production). */
function dataBase(): string {
  return `${process.env.IDF_DATA_ORIGIN ?? SITE_ORIGIN}/stormwatch/data/idf/v3-40`;
}

/** The query keys each page reads, in the order they are printed in the address. */
const KEYS: Record<OgKind, string[]> = {
  station: ["view"],
  metro: ["zone", "metric", "rp", "scen", "hor"],
  compare: ["station", "zone", "metric", "rp"],
  storm: ["station", "zone", "rp", "scen", "hor", "method", "r", "curve", "dur", "step"],
};
const PATH: Record<OgKind, string> = { station: "/station", metro: "/metro-vancouver", compare: "/compare", storm: "/design-storm" };

/** The address of the page a preview stands for, state in the query. */
export function canonicalAddress(kind: OgKind, get: (k: string) => string | null, id?: string | null): string {
  const q: Record<string, string> = {};
  for (const k of KEYS[kind]) {
    const v = get(k);
    if (v !== null && v !== "") q[k] = v;
  }
  const path = kind === "station" && id ? `${PATH.station}/${encodeURIComponent(id)}` : PATH[kind];
  return pageUrl(SITE_ORIGIN, BASE_PATH, path, q);
}

const NO_NUMBERS_SOURCE = "Source: Environment and Climate Change Canada, Engineering Climate Datasets, short duration rainfall IDF data, and GHD (2025) Metro Vancouver IDF Curve Update.";

export async function ogSpec(kind: OgKind, get: (k: string) => string | null, fetcher: typeof fetch = fetch): Promise<BentoSpec> {
  const id = kind === "station" ? get("id") : null;
  const url = canonicalAddress(kind, get, id);
  const card = (title: string, what: string[]): BentoSpec =>
    buildCardSpec({ kind: "OpenIDF", title, where: "Rainfall intensity-duration-frequency curves for Canada", what, source: NO_NUMBERS_SOURCE, retrieved: "Values are read when the page opens", url, fileStem: `og-${kind}` });

  if (kind === "metro") return buildMetroSpec(parseMetro(get), url);

  const stationId = kind === "station" ? id : kind === "compare" ? parseCompare(get).id : get("station");
  const needsStation = kind === "station" || kind === "compare" || (kind === "storm" && stationId !== null && stationId !== "");
  let loaded: Awaited<ReturnType<typeof fetchStation>> | null = null;
  if (needsStation) {
    if (!stationId || !stationIdOk(stationId)) return card("Station", ["That is not a station id, so there are no values to show."]);
    try {
      loaded = await fetchStation(stationId, dataBase(), (u, init) => fetcher(u, { ...init, signal: AbortSignal.timeout(5000) }));
    } catch {
      return card(`Station ${stationId}`, ["Official ECCC rainfall IDF curves and tables for this station. Open the page to read them."]);
    }
  }
  if (kind === "station" && loaded) {
    const { station, ...meta } = loaded;
    return buildStationSpec(meta, station, parseStationView(get), url);
  }
  if (kind === "compare") {
    if (!loaded) return card("Compare an ECCC station with a Metro Vancouver zone", ["Choose a station and a GHD zone on the page to see the two side by side, with a ratio table."]);
    const { station, ...meta } = loaded;
    const c = parseCompare(get);
    return buildCompareSpec(meta, station, { zone: c.zone, metric: c.metric, rp: c.rp }, url);
  }
  if (kind === "storm") {
    const zoneRaw = get("zone");
    const isEccc = stationId !== null && stationId !== "";
    if (!isEccc && zoneRaw === null) return card("Design storm builder", ["Build a Chicago or alternating block storm from an ECCC station or a Metro Vancouver zone, and download it for EPA SWMM."]);
    const meta = loaded ? (({ station, ...m }) => ({ station, meta: m }))(loaded) : null;
    const ch = resolveStorm(get, isEccc ? "eccc" : "ghd", zoneRaw, meta);
    if (!ch.source || !ch.storm) return card("Design storm builder", ["Build a Chicago or alternating block storm from an ECCC station or a Metro Vancouver zone, and download it for EPA SWMM."]);
    return buildStormSpec({ source: ch.source, storm: ch.storm, curveKind: ch.curveKind, referenceMm: ch.referenceMm, rp: ch.rp, dur: ch.dur, step: ch.step, meta: meta?.meta ?? null, file: meta?.station.file ?? null }, url);
  }
  return card("OpenIDF", ["Official rainfall IDF curves and design storms."]);
}
