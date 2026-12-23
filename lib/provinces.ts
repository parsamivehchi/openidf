// The provinces and territories of the ECCC station list, and the stations in each. Plain module.
import { titleCase } from "./share/format.ts";
import type { IdfStationSummary } from "./idf/types.ts";

/** West to east, then north: the codes are the ones in ECCC's station list. */
export const PROVINCES: { code: string; name: string }[] = [
  { code: "BC", name: "British Columbia" },
  { code: "AB", name: "Alberta" },
  { code: "SK", name: "Saskatchewan" },
  { code: "MB", name: "Manitoba" },
  { code: "ON", name: "Ontario" },
  { code: "QC", name: "Quebec" },
  { code: "NB", name: "New Brunswick" },
  { code: "NS", name: "Nova Scotia" },
  { code: "PE", name: "Prince Edward Island" },
  { code: "NL", name: "Newfoundland and Labrador" },
  { code: "YT", name: "Yukon" },
  { code: "NT", name: "Northwest Territories" },
  { code: "NU", name: "Nunavut" },
];

export const provinceByCode = (code: string) => PROVINCES.find((p) => p.code === code);
/** "/stations/bc". Only the lower case form is a page. */
export const provincePath = (code: string) => `/stations/${code.toLowerCase()}`;
export const provinceBySlug = (slug: string) => PROVINCES.find((p) => p.code.toLowerCase() === slug);

/** One province's stations, by name. */
export function stationsIn(all: readonly IdfStationSummary[], code: string): IdfStationSummary[] {
  return all.filter((s) => s.prov === code).sort((a, b) => titleCase(a.name).localeCompare(titleCase(b.name), "en-CA", { numeric: true }) || a.id.localeCompare(b.id));
}
