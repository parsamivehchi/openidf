// Route JS budget. Runs after a build and reads Next's own per-route report
// (.next/diagnostics/route-bundle-stats.json): the uncompressed JS a visitor loads for the
// route's first view (route chunks plus the shared ones). Fails when a named route grows more
// than TOLERANCE over the budget below, or when a named route is missing from the build.
//
// Usage: node scripts/perf-budget.mjs [distDir]      (default .next, run from the repo root)
// To accept a deliberate increase, edit the number in BUDGET and say why in the commit; the
// measured values and how they were taken are in docs/perf-budget.md.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// Bytes of uncompressed first-load JS per route, measured at 46dfc25 (2026-12-04).
/** @type {Record<string, number>} */
export const BUDGET = {
  // The home page (2026-12-21) is server rendered: this is the shared code every page loads and nothing else.
  "/": 508851,
  // The map library loads in its own file after the page renders (components/idf/FindPlace.tsx), so it left the first-load figure.
  "/find": 548359,
  "/design-storm": 561874,
  "/compare": 546600,
  "/metro-vancouver": 538680,
  "/station/[id]": 542451,
};

// Growth allowed over the budget before the build is rejected.
export const TOLERANCE = 0.1;

// Pure check: stats is the parsed route-bundle-stats.json. Returns one row per budgeted route.
/**
 * @param {{ route: string, firstLoadUncompressedJsBytes: number }[]} stats
 * @param {Record<string, number>} [budget]
 * @param {number} [tolerance]
 */
export function checkBudget(stats, budget = BUDGET, tolerance = TOLERANCE) {
  const byRoute = new Map(stats.map((r) => [r.route, r.firstLoadUncompressedJsBytes]));
  return Object.entries(budget).map(([route, allowed]) => {
    const actual = byRoute.get(route);
    const limit = Math.floor(allowed * (1 + tolerance));
    const ok = typeof actual === "number" && actual <= limit;
    return { route, allowed, limit, actual: actual ?? null, ok, growth: typeof actual === "number" ? actual / allowed - 1 : null };
  });
}

const kb = (n) => (n == null ? "missing" : `${(n / 1024).toFixed(0)} KB`);

function main() {
  const dist = process.argv[2] ?? ".next";
  let stats;
  try {
    stats = JSON.parse(readFileSync(join(dist, "diagnostics", "route-bundle-stats.json"), "utf8"));
  } catch (err) {
    console.error(`perf-budget: cannot read ${dist}/diagnostics/route-bundle-stats.json (${err.message}). Run the build first.`);
    process.exit(1);
  }
  const rows = checkBudget(stats);
  for (const r of rows) {
    const pct = r.growth == null ? "" : `${r.growth >= 0 ? "+" : ""}${(r.growth * 100).toFixed(1)}%`;
    console.log(`${r.ok ? "ok  " : "FAIL"} ${r.route.padEnd(26)} ${kb(r.actual).padStart(9)} of ${kb(r.allowed)} budget (limit ${kb(r.limit)}) ${pct}`);
  }
  const bad = rows.filter((r) => !r.ok);
  if (bad.length) {
    console.error(`perf-budget: ${bad.length} route(s) over budget by more than ${TOLERANCE * 100}%: ${bad.map((r) => r.route).join(", ")}`);
    process.exit(1);
  }
  console.log(`perf-budget: ${rows.length} routes within ${TOLERANCE * 100}% of budget`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
