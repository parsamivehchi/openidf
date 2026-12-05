# Performance budget and baseline (openidf)

Measured 2026-12-04 on the live site at commit `46dfc25` (the `x-build` response header of https://mivehchi.app/openidf). Lane P of the 2026-12-04 robustness run; no app code was changed. The numbers are the input for the bundle work (plan B2).

## Baseline (mobile lab, median of 3)

Lighthouse 13.7.0, `--preset=perf --form-factor=mobile --screenEmulation.mobile` (Moto-class viewport, 4x CPU slowdown, slow 4G, simulated), headless Chrome for Testing, run from one MacBook Air on a home connection. Raw runs: `p<page>_r<run>.json` from `scripts/perf-lighthouse.mjs`. TBT is the lab stand-in for INP. JS and HTML are what the page downloads for the first view (compressed = transfer size, raw = decoded size).

| Page | Score | LCP s | TBT ms | CLS | JS raw KB | JS compressed KB | JS files | HTML raw KB | HTML compressed KB | TTFB ms |
|---|---|---|---|---|---|---|---|---|---|---|
| /openidf | 62 | 1.6 | 913 | 0.281 | 2160 | 488 | 13 | 20.9 | 6.2 | 52 |
| /openidf/design-storm | 96 | 1.5 | 200 | 0.000 | 1644 | 498 | 12 | 22.3 | 6.6 | 55 |
| /openidf/station/3011240 | 83 | 1.3 | 163 | 0.295 | 1625 | 491 | 12 | 22.8 | 6.9 | 35 |

TTFB is the median of five `curl` `time_starttransfer` samples with gzip, because Lighthouse's own server-response figure is a throttled constant (about 560 ms on every page). Real field data (CrUX) was not pulled: no CrUX key is set up on this machine, so the numbers above are lab only.

## Top three causes per page

Costs are Lighthouse lab values (4x CPU throttle) from the median-LCP run; "unused" is the Lighthouse unused-JavaScript audit. Not fixed in this lane.

**/openidf (map)**
1. The MapLibre chunk runs on load: 1.07 MB raw (300 KB compressed), 1.6 s of script time, 165 KB of it unused at load.
2. Hydration in the shared framework chunk: 0.6 s of script time; TBT 913 ms.
3. Layout shift 0.281, all from the footer (`footer.oi-footer`) jumping down as the page fills in; 30 map requests (1.3 MB) share the network.

**/openidf/design-storm** (score 96, already healthy)
1. The 300 KB map chunk is downloaded and never used (100 percent unused).
2. Hydration 0.35 s in the shared framework chunk.
3. Nothing else above 0.2 s; layout shift is 0.

**/openidf/station/3011240**
1. Layout shift 0.295, from the footer being pushed down (and the legend list, 0.014).
2. The 300 KB map chunk is downloaded and never used (100 percent unused).
3. Hydration 0.17 s; the page is otherwise fast (LCP 1.3 s).

**Shared finding.** As in Stormwatch, the map chunk is fetched on pages without a map; the first-load figures in the route budget (about 0.5 MB for non-map pages) exclude it, the Lighthouse totals (1.6 MB) include it.

## Route JS budget

`scripts/perf-budget.mjs` reads `.next/diagnostics/route-bundle-stats.json` after a build (Next writes it on every build) and fails when the uncompressed first-load JS of a named route is more than 10 percent over the number in its `BUDGET` table. It runs in the deploy job of `.github/workflows/deploy.yml` right after the existing `opennextjs-cloudflare build` step (no second build, no new job). Budgeted routes: the map page, design storm, compare, Metro Vancouver and station pages. Proven to fail: lowering one route's budget made it exit 1 with `FAIL ... +51.8%` style output, restored afterwards.

| Route | Budget (uncompressed first-load JS, bytes) |
|---|---|
| `/` | 1608895 |
| `/design-storm` | 561874 |
| `/compare` | 546600 |
| `/metro-vancouver` | 538680 |
| `/station/[id]` | 542451 |

To accept a deliberate increase, edit the number in `BUDGET`, say why in the commit, and update this page.

## How to re-run

```
# lab numbers for this app's live pages (three runs each, medians as JSON; needs Chrome, set CHROME_PATH if Lighthouse cannot find one)
node scripts/perf-lighthouse.mjs --app openidf --origin https://mivehchi.app --out .perf-runs
# route budget after a build
npm run build && node scripts/perf-budget.mjs
# which commit is live
curl -sI https://mivehchi.app/openidf | grep -i x-build
```
