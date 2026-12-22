// What a station page says to a search result and which stations it links to. Plain module so
// `node --test` can load it. Everything comes from ECCC's station list; nothing is added.
import { titleCase } from "./share/format.ts";
import { STATION_LINKS } from "./generated/station-links.ts";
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

/** Which release the stored extra links were worked out from. Same folder name as in lib/server-index.ts. */
export const STATION_LINKS_RELEASE = STATION_LINKS.release;

/**
 * Extra links for stations that fewer than three pages would link to (one at the edge of the network is near
 * nobody's six): page id -> station ids to add. This compares every station with every other, so it runs in
 * scripts/build-station-links.mjs and never inside a request.
 */
export function extraLinks(all: readonly IdfStationSummary[]): Record<string, string[]> {
  const ranked = new Map(all.map((s) => [s.id, nearest(all, s, 40).map((x) => x.id)]));
  const lists = new Map(all.map((s) => [s.id, ranked.get(s.id)!.slice(0, NEAR)]));
  const linksIn = new Map<string, number>();
  for (const list of lists.values()) for (const id of list) linksIn.set(id, (linksIn.get(id) ?? 0) + 1);
  const extra: Record<string, string[]> = {};
  for (const s of all) {
    let have = linksIn.get(s.id) ?? 0;
    for (const host of ranked.get(s.id)!) {
      if (have >= MIN_LINKS_IN) break;
      const list = lists.get(host)!;
      if (list.length >= NEAR * 2 || list.includes(s.id)) continue;
      list.push(s.id);
      (extra[host] ??= []).push(s.id);
      have++;
    }
  }
  return extra;
}

/** The stations a page links to: its six nearest, then the stored extra links that are still in the list. */
export function nearbyStations(
  all: readonly IdfStationSummary[],
  id: string,
  extra: Readonly<Record<string, readonly string[]>> = STATION_LINKS.extra,
): IdfStationSummary[] {
  const from = all.find((s) => s.id === id);
  if (!from) return [];
  const near = nearest(all, from, NEAR);
  const more = (extra[id] ?? []).flatMap((x) => all.find((s) => s.id === x && !near.includes(s)) ?? []);
  return [...near, ...more];
}
