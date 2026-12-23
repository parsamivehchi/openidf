// Structured data (schema.org) for search engines. Every value here is something the page itself shows
// or states in its title and description. The GHD curves are cited, never given a licence. Plain module.
import { BASE_PATH } from "./base.ts";
import { GHD_CITATION } from "./ghd/ghd-idf.ts";
import type { IdfMeta, IdfStation } from "./idf/types.ts";
import { titleCase } from "./share/format.ts";
import { ECCC_LICENCE, NOT_DESIGN_VALUE } from "./suite.ts";

const SITE_ORIGIN = process.env.NEXT_PUBLIC_SITE_ORIGIN ?? "https://mivehchi.app";

/** The full address of a page of this app. "/" is the base path itself (the slash form redirects). */
export const absolute = (path: string) => `${SITE_ORIGIN}${BASE_PATH}${path === "/" ? "" : path}`;

/** The text of a JSON-LD script. "<" is escaped so no value can close the script element. */
export const jsonLdText = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");

export function webApplication(description: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "OpenIDF",
    url: absolute("/"),
    description,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    isAccessibleForFree: true,
    inLanguage: "en",
    citation: GHD_CITATION,
  };
}

export function stationDataset(st: IdfStation, meta: IdfMeta) {
  const name = `${titleCase(st.name)}, ${st.prov}`;
  const url = absolute(`/station/${encodeURIComponent(st.id)}`);
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: `${name}: rainfall IDF curves (ECCC station ${st.id})`,
    description: `Rainfall intensity (mm/h) and depth (mm) by duration and return period at ${name}, station ${st.id}, as published by Environment and Climate Change Canada in version ${meta.version}, released ${meta.released}. ${NOT_DESIGN_VALUE}`,
    url,
    identifier: st.id,
    version: meta.version,
    datePublished: meta.released,
    creator: { "@type": "GovernmentOrganization", name: "Environment and Climate Change Canada" },
    isBasedOn: meta.url,
    license: ECCC_LICENCE.url,
    isAccessibleForFree: true,
    inLanguage: "en",
    variableMeasured: ["Rainfall intensity (mm/h)", "Rainfall depth (mm)"],
    ...(st.firstYear !== null && st.lastYear !== null ? { temporalCoverage: `${st.firstYear}/${st.lastYear}` } : {}),
    spatialCoverage: {
      "@type": "Place",
      name,
      geo: { "@type": "GeoCoordinates", latitude: st.lat, longitude: st.lon, ...(st.elevationM === null ? {} : { elevation: st.elevationM }) },
    },
  };
}

/** The same trail the page shows, in the same order. */
export function breadcrumbList(trail: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: absolute(c.path) })),
  };
}
