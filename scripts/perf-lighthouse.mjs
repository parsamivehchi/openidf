// Mobile Lighthouse measurement of the live pages: three runs per page, median of each metric,
// plus the diagnostics that name the biggest causes. Output feeds docs/perf-budget.md.
//
// Usage:
//   node scripts/perf-lighthouse.mjs [--origin https://mivehchi.app] [--runs 3] [--out dir]
//   node scripts/perf-lighthouse.mjs --from <dir-of-lighthouse-json>   (summarise saved runs only)
// Saved runs are named p<page index>_r<run>.json, in the order of PAGES below.
// Needs a Chrome binary: set CHROME_PATH when Lighthouse cannot find one.
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// Same seven pages in both repos' docs; the app is picked from --app (stormwatch or openidf).
export const PAGES = {
  stormwatch: ["/stormwatch", "/stormwatch/station/rivers-ca/08MF005", "/stormwatch/floods", "/stormwatch/rain"],
  openidf: ["/openidf", "/openidf/design-storm", "/openidf/station/3011240"],
};

export function median(xs) {
  const s = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!s.length) return null;
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

const audit = (r, id) => r.audits?.[id];

// One run reduced to the numbers the doc records.
export function summariseRun(r) {
  const reqs = audit(r, "network-requests")?.details?.items ?? [];
  const scripts = reqs.filter((q) => q.resourceType === "Script" && q.statusCode === 200);
  const doc = reqs.find((q) => q.resourceType === "Document" && q.statusCode === 200) ?? {};
  const sum = (xs, k) => xs.reduce((a, q) => a + (q[k] ?? 0), 0);
  const unused = (audit(r, "unused-javascript")?.details?.items ?? []).map((u) => ({
    url: u.url,
    totalBytes: u.totalBytes,
    wastedBytes: u.wastedBytes,
  }));
  const boot = (audit(r, "bootup-time")?.details?.items ?? []).map((b) => ({
    url: b.url,
    scripting: b.scripting,
    parse: b.scriptParseCompile,
    total: b.total,
  }));
  const work = (audit(r, "mainthread-work-breakdown")?.details?.items ?? []).map((w) => ({
    group: w.groupLabel ?? w.group,
    ms: w.duration,
  }));
  const other = reqs.filter((q) => !["Script", "Document", "Stylesheet", "Font"].includes(q.resourceType));
  return {
    url: r.finalDisplayedUrl ?? r.requestedUrl,
    score: Math.round((r.categories?.performance?.score ?? 0) * 100),
    lcpMs: audit(r, "largest-contentful-paint")?.numericValue ?? null,
    fcpMs: audit(r, "first-contentful-paint")?.numericValue ?? null,
    tbtMs: audit(r, "total-blocking-time")?.numericValue ?? null,
    cls: audit(r, "cumulative-layout-shift")?.numericValue ?? null,
    ttfbMs: audit(r, "server-response-time")?.numericValue ?? null,
    jsRaw: sum(scripts, "resourceSize"),
    jsCompressed: sum(scripts, "transferSize"),
    jsCount: scripts.length,
    htmlRaw: doc.resourceSize ?? null,
    htmlCompressed: doc.transferSize ?? null,
    otherBytes: sum(other, "transferSize"),
    otherCount: other.length,
    unused,
    boot,
    work,
  };
}

// Median of every number across runs; diagnostics come from the run with the median LCP.
export function summarisePage(runs) {
  const keys = ["score", "lcpMs", "fcpMs", "tbtMs", "cls", "ttfbMs", "jsRaw", "jsCompressed", "jsCount", "htmlRaw", "htmlCompressed", "otherBytes", "otherCount"];
  const out = { url: runs[0].url, runs: runs.length };
  for (const k of keys) out[k] = median(runs.map((r) => r[k]));
  const mid = [...runs].sort((a, b) => a.lcpMs - b.lcpMs)[runs.length >> 1];
  out.unused = [...mid.unused].sort((a, b) => b.wastedBytes - a.wastedBytes).slice(0, 5);
  out.boot = [...mid.boot].sort((a, b) => b.total - a.total).slice(0, 5);
  out.work = [...mid.work].sort((a, b) => b.ms - a.ms).slice(0, 4);
  out.unusedTotal = mid.unused.reduce((a, u) => a + u.wastedBytes, 0);
  return out;
}

function runLighthouse(url, file) {
  const res = spawnSync(
    "npx",
    ["--yes", "lighthouse", url, "--preset=perf", "--form-factor=mobile", "--screenEmulation.mobile", "--output=json", `--output-path=${file}`, "--chrome-flags=--headless=new", "--quiet"],
    { stdio: ["ignore", "ignore", "inherit"] },
  );
  if (res.status !== 0) throw new Error(`lighthouse failed for ${url}`);
}

function arg(name, dflt) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : dflt;
}

async function main() {
  const app = arg("app", "stormwatch");
  const origin = arg("origin", "https://mivehchi.app");
  const nRuns = Number(arg("runs", "3"));
  const from = arg("from", null);
  const dir = from ?? arg("out", join(process.cwd(), ".perf-runs"));
  const pages = PAGES[app];
  if (!pages) throw new Error(`unknown --app ${app}`);
  // --from reads the saved files of a run that covered every page of both apps in the order
  // stormwatch (4 pages) then openidf (3 pages); --offset shifts the index.
  const offset = Number(arg("offset", app === "openidf" && from ? "4" : "0"));
  if (!from) mkdirSync(dir, { recursive: true });
  const table = [];
  for (let i = 0; i < pages.length; i++) {
    const runs = [];
    for (let r = 1; r <= nRuns; r++) {
      const file = join(dir, `p${i + offset}_r${r}.json`);
      if (!from) runLighthouse(origin + pages[i], file);
      if (existsSync(file)) runs.push(summariseRun(JSON.parse(readFileSync(file, "utf8"))));
    }
    if (runs.length) table.push({ path: pages[i], ...summarisePage(runs) });
  }
  console.log(JSON.stringify(table, null, 2));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
