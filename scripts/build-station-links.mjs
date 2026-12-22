// node scripts/build-station-links.mjs   (run when the ECCC release folder in lib/server-index.ts changes)
// Writes lib/generated/station-links.ts: see extraLinks in lib/station-page.ts.
import { readFileSync, writeFileSync } from "node:fs";

const out = new URL("../lib/generated/station-links.ts", import.meta.url);
const url = readFileSync(new URL("../lib/server-index.ts", import.meta.url), "utf8").match(/\/stormwatch\/data\/idf\/([^/]+)\/index\.json/);
if (!url) throw new Error("no release folder found in lib/server-index.ts");
const write = (extra) =>
  writeFileSync(
    out,
    "// Written by scripts/build-station-links.mjs. Do not edit.\n" +
      `export const STATION_LINKS: { release: string; extra: Record<string, string[]> } = ${JSON.stringify({ release: url[1], extra })};\n`,
  );
try {
  readFileSync(out);
} catch {
  write({}); // lib/station-page.ts imports this file, so it must exist before the first run
}
const { MIN_LINKS_IN, extraLinks, nearbyStations } = await import("../lib/station-page.ts");
const { serverStations } = await import("../lib/server-index.ts");
const all = await serverStations();
if (!all) throw new Error("the station list could not be read");
const extra = extraLinks(all);
const linksIn = new Map();
for (const s of all) for (const n of nearbyStations(all, s.id, extra)) linksIn.set(n.id, (linksIn.get(n.id) ?? 0) + 1);
const short = all.filter((s) => (linksIn.get(s.id) ?? 0) < MIN_LINKS_IN);
if (short.length) throw new Error(`${short.length} stations have too few links, first ${short[0].id}`);
write(extra);
console.log(`${all.length} stations, ${Object.keys(extra).length} pages get extra links, every station linked from ${MIN_LINKS_IN} or more`);
