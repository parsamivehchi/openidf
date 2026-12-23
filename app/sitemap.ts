import type { MetadataRoute } from "next";
import { BASE_PATH } from "@/lib/base";
import { PROVINCES, provincePath } from "@/lib/provinces";
import { serverStations } from "@/lib/server-index";

// Read per request: the station list is Stormwatch's file, and a failed read leaves only the
// fixed pages in the list (never a guessed set of stations).
export const dynamic = "force-dynamic";

const SITE_ORIGIN = process.env.NEXT_PUBLIC_SITE_ORIGIN ?? "https://mivehchi.app";
const PAGES = ["", "/find", "/metro-vancouver", "/compare", "/design-storm", "/about", "/changes", "/stations", ...PROVINCES.map((p) => provincePath(p.code))];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = `${SITE_ORIGIN}${BASE_PATH}`;
  const stations = (await serverStations()) ?? [];
  return [...PAGES.map((p) => ({ url: `${base}${p}` })), ...stations.map((s) => ({ url: `${base}/station/${encodeURIComponent(s.id)}` }))];
}
