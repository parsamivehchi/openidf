// What a station page says to a search result and which stations it links to. Plain module so
// `node --test` can load it. Everything comes from ECCC's station list; nothing is added.
import { titleCase } from "./share/format.ts";
import type { IdfStationSummary } from "./idf/types.ts";

/** Search results cut a title near 60 characters and a description near 155. */
export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 154;
const SUFFIX = " | OpenIDF";
const NEAR = 6;
/** Pages that must link to every station. */
export const MIN_LINKS_IN = 3;

/** Leads with the station name. A long one drops the site suffix, then the words "IDF curves". */
export function stationTitle(st: Pick<IdfStationSummary, "id" | "name" | "prov">): { title: string; bare: boolean } {
  const named = `${titleCase(st.name)}, ${st.prov} (${st.id})`;
  const whole = `${named}: IDF curves`;
  if ((whole + SUFFIX).length <= TITLE_MAX) return { title: whole, bare: false };
  return { title: whole.length <= TITLE_MAX ? whole : named, bare: true };
}

export function stationDescription(st: Pick<IdfStationSummary, "id" | "name" | "prov">): string {
  const where = `${titleCase(st.name)}, ${st.prov} (station ${st.id}), with CSV download.`;
  const long = `Official ECCC rainfall intensity-duration-frequency curves and tables for ${where}`;
  return long.length <= DESCRIPTION_MAX ? long : `Official ECCC rainfall IDF curves and tables for ${where}`;
}

function nearest(all: readonly IdfStationSummary[], from: IdfStationSummary, count: number): IdfStationSummary[] {
  const k = Math.cos((from.lat * Math.PI) / 180);
  return all
    .filter((s) => s.id !== from.id)
    .map((s) => ({ s, d: Math.hypot((s.lon - from.lon) * k, s.lat - from.lat) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, count)
    .map((x) => x.s);
}

/**
 * The nearby list of every station: its six nearest, plus any station that would otherwise be linked from
 * fewer than three pages (one at the edge of the network is near nobody's six).
 */
export function nearbyLists(all: readonly IdfStationSummary[]): Map<string, IdfStationSummary[]> {
  const ranked = new Map(all.map((s) => [s.id, nearest(all, s, 40)]));
  const lists = new Map(all.map((s) => [s.id, ranked.get(s.id)!.slice(0, NEAR)]));
  const linksIn = new Map<string, number>();
  for (const list of lists.values()) for (const s of list) linksIn.set(s.id, (linksIn.get(s.id) ?? 0) + 1);
  for (const s of all) {
    let have = linksIn.get(s.id) ?? 0;
    for (const host of ranked.get(s.id)!) {
      if (have >= MIN_LINKS_IN) break;
      const list = lists.get(host.id)!;
      if (list.length >= NEAR * 2 || list.some((x) => x.id === s.id)) continue;
      list.push(s);
      have++;
    }
  }
  return lists;
}

// The station list changes only with a new ECCC release, so one computation serves the life of the server.
let cache: { key: string; lists: Map<string, IdfStationSummary[]> } | null = null;

export function nearbyStations(all: readonly IdfStationSummary[], id: string): IdfStationSummary[] {
  const key = `${all.length}:${all[0]?.id}:${all[all.length - 1]?.id}`;
  if (cache?.key !== key) cache = { key, lists: nearbyLists(all) };
  return cache.lists.get(id) ?? [];
}
