import { closest, parts } from "./close.ts";

// The nearest real page for a mistyped OpenIDF address. Paths carry no mount prefix.
export interface Tip {
  lead: string;
  label: string;
  href: string;
}
export interface Known {
  stations: readonly { id: string; name: string; prov: string }[];
  provinces: readonly { code: string; name: string }[];
}

export const PAGES: Record<string, string> = {
  find: "Find a place",
  "metro-vancouver": "Metro Vancouver",
  compare: "Compare",
  "design-storm": "Design storm",
  about: "About",
  changes: "What's new",
  stations: "All stations",
};

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const page = (name: string, lead: string): Tip => ({ lead, label: PAGES[name], href: `/${name}` });

/** True when the address names one station, so the station list is worth reading. */
export const wantsStations = (pathname: string, base: string) => {
  const [first, second] = parts(pathname, base);
  return !!second && closest(first, ["station"]) !== null;
};

export function suggest(pathname: string, base: string, known: Known): Tip | null {
  const [first, second = ""] = parts(pathname, base);
  if (!first) return null;
  if (second && closest(first, ["station"]) && !PAGES[first]) {
    // An id one or two keys off, or the station's whole name; only when exactly one station fits.
    const id = known.stations.find((s) => s.id.toLowerCase() === second)?.id ?? closest(second.toUpperCase(), known.stations.map((s) => s.id));
    const named = known.stations.filter((s) => plain(s.name) === plain(second));
    const st = known.stations.find((s) => s.id === id) ?? (named.length === 1 ? named[0] : undefined);
    return st ? { lead: "Did you mean", label: `${st.name}, ${st.prov} (${st.id})`, href: `/station/${st.id}` } : page("find", "Looking for a station?");
  }
  if (first === "stations" && second) {
    const p = known.provinces.find((x) => x.code.toLowerCase() === second || plain(x.name) === plain(second));
    return p ? { lead: "Did you mean", label: `Stations in ${p.name}`, href: `/stations/${p.code.toLowerCase()}` } : page("stations", "Closest page:");
  }
  if (PAGES[first]) return page(first, "Closest page:");
  const near = closest(first, Object.keys(PAGES));
  return near ? page(near, "Did you mean") : null;
}
