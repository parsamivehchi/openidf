// The suite: Stormwatch and OpenIDF share one header switcher and one footer. Every address that
// leaves this app, and every constant the footer shows, lives in this file.
//
// Stormwatch is a separate Worker mounted on the same host (https://mivehchi.app/stormwatch), so
// links to it are plain <a href>, never <Link> (Next would add the /openidf prefix).
import { BASE_PATH } from "./base.ts";

/** Where Stormwatch lives. Override at build time to point a local build at the live site. */
export const STORMWATCH_BASE: string = process.env.NEXT_PUBLIC_STORMWATCH_BASE ?? "/stormwatch";

export const SOURCE_URL = "https://github.com/parsamivehchi/openidf";

export interface SuiteApp {
  id: "stormwatch" | "openidf";
  name: string;
  href: string;
  about: string;
}

export const SUITE: SuiteApp[] = [
  { id: "stormwatch", name: "Stormwatch", href: STORMWATCH_BASE || "/", about: "Live rain, snow, rivers and warnings" },
  { id: "openidf", name: "OpenIDF", href: BASE_PATH || "/", about: "Rainfall intensity-duration-frequency curves" },
];

/**
 * Funding links. One switch for both: set `enabled` to false and the footer drops the two links.
 * OFF on purpose. Checked 2026-12-02: github.com/sponsors/parsamivehchi redirects to the profile
 * (no Sponsors listing exists) and buymeacoffee.com/parsamivehchi answers 404. Create both pages,
 * confirm each address opens, then set `enabled` to true.
 */
export const FUNDING = {
  enabled: false,
  coffee: { label: "Buy me a coffee", url: "https://www.buymeacoffee.com/parsamivehchi" },
  sponsor: { label: "Sponsor on GitHub", url: "https://github.com/sponsors/parsamivehchi" },
} as const;

/**
 * "More apps by Parsa". Copied from domains/mivehchi.app/data/projects.json in the mivehchi.app site
 * repository (read only), public pages only: Stormwatch is the other half of this suite, and the
 * entries that are private, sign-in gated or "soon" (netstats) are left out. Each address was
 * requested on 2026-12-02 and answered without a sign-in page.
 */
export const MORE_APPS: { name: string; kind: string; url: string }[] = [
  { name: "BattCalBar", kind: "menu bar app", url: "https://mivehchi.app/battcal/" },
  { name: "NetBar", kind: "menu bar app", url: "https://mivehchi.app/netbar" },
  { name: "tps.sh", kind: "benchmark", url: "https://mivehchi.app/tps" },
  { name: "mac-dev-setup", kind: "bootstrap kit", url: "https://mivehchi.app/mac-setup/" },
  { name: "Sankey It", kind: "web app", url: "https://sankey.it" },
];

export const VERSION: string = process.env.NEXT_PUBLIC_VERSION ?? "0.0.0";
export const BUILD: string = process.env.NEXT_PUBLIC_BUILD ?? "dev";

/** Licence of the code (the LICENSE file). */
export const CODE_LICENCE = "MIT";
/** Licence of the ECCC data, as the data files state it: https://open.canada.ca/en/open-government-licence-canada */
export const ECCC_LICENCE = { name: "Open Government Licence - Canada", url: "https://open.canada.ca/en/open-government-licence-canada" };

/** The words that go beside every design number. */
export const NOT_DESIGN_VALUE = "Not a design value: check with a qualified professional.";
/** The short form shown as a badge beside every page title. The full sentence is its tooltip and stays in the footer. */
export const NOT_DESIGN_SHORT = "Not a design value";

// Deep links into Stormwatch. They carry the place (?at=lat,lon) and station ids the way Stormwatch
// reads them on its IDF page (at, pick, focus; see components/idf/useIdfParams.ts there).

export function stormwatchIdfUrl(o: { lat?: number | null; lon?: number | null; station?: string | null } = {}): string {
  const q: string[] = [];
  if (typeof o.lat === "number" && typeof o.lon === "number" && Number.isFinite(o.lat) && Number.isFinite(o.lon)) {
    q.push(`at=${o.lat.toFixed(5)},${o.lon.toFixed(5)}`);
  }
  if (o.station) q.push(`pick=${encodeURIComponent(o.station)}`, `focus=${encodeURIComponent(o.station)}`);
  return `${STORMWATCH_BASE}/idf${q.length ? `?${q.join("&")}` : ""}`;
}

/**
 * The design storm builder in Stormwatch. At the time of writing Stormwatch has no builder page on
 * its main branch: the closest page is the storms list (past storms against the published curves).
 * RECONCILE before merge: point this at the builder's real address and, when it takes a station,
 * pass the id with the parameter name the builder uses.
 */
export const STORMWATCH_STORM_BUILDER_PATH = "/storms";
export function stormwatchBuilderUrl(station?: string | null): string {
  void station;
  return `${STORMWATCH_BASE}${STORMWATCH_STORM_BUILDER_PATH}`;
}
