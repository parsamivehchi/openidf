import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inNoaaGap, intensityMmH, parsePfds, pfdsPageUrl, pfdsPoint, pfdsUrl } from "../lib/noaa/pf.ts";

// Answers saved from the NOAA Precipitation Frequency Data Server on 2026-12-03.
const dir = new URL("./fixtures/noaa/", import.meta.url);
const read = (p: string): string => readFileSync(new URL(p, dir), "utf8");

describe("NOAA Atlas 14 point answers", () => {
  it("reads Chicago: 19 durations by 9 return periods, Volume 2 Version 3, same numbers as NOAA's CSV", () => {
    const r = parsePfds(read("chicago-ams-depth.txt"), 41.88, -87.63);
    assert.equal(r.covered, true);
    if (!r.covered) return;
    assert.equal(r.atlas, "NOAA Atlas 14 Volume 2 Version 3");
    assert.equal(r.region, "Ohio River Basin");
    assert.equal(r.depthMm.length, 19);
    assert.deepEqual(r.returnYears, [2, 5, 10, 25, 50, 100, 200, 500, 1000]);
    assert.deepEqual(r.depthMm[0], [11, 14, 16, 18, 20, 22, 23, 26, 28]); // 5 min
    assert.deepEqual(r.depthMm[9], [69, 94, 112, 138, 159, 182, 208, 246, 279]); // 24 h
    assert.equal(r.upperMm.length, 19);
    assert.ok((r.lowerMm[9][5] ?? 0) < 182 && 182 < (r.upperMm[9][5] ?? 0), "the 90% bounds sit either side of the estimate");
  });

  it("reads Seattle as not covered, with NOAA's own reason", () => {
    const r = parsePfds(read("seattle.txt"), 47.61, -122.33);
    assert.equal(r.covered, false);
    if (r.covered) return;
    assert.match(r.reason, /not within a project area$/);
    assert.doesNotMatch(r.reason, /xmlFile|\/var\//, "NOAA's server path stays off the page");
  });

  it("keeps a missing number as null, never zero", () => {
    const row = "['', '1', '2', '3', '4', '5', '6', '7', '8']";
    const text = `result = 'values';\nquantiles = [${Array.from({ length: 19 }, () => row).join(", ")}];\nvolume = '6';\nversion = '2';\nregion = 'Southwest';\n`;
    const r = parsePfds(text, 37.77, -122.42);
    assert.equal(r.covered && r.depthMm[0][0], null);
    assert.equal(intensityMmH(null, 60), null);
  });

  it("refuses an answer of the wrong shape instead of guessing", () => {
    assert.throws(() => parsePfds("result = 'values';\nquantiles = [['1', '2']];\n", 41.88, -87.63));
    assert.throws(() => parsePfds("<html>busy</html>", 41.88, -87.63));
  });
});

describe("NOAA request helpers", () => {
  it("turns depth into intensity", () => {
    assert.equal(intensityMmH(11, 5), 132);
    assert.equal(intensityMmH(69, 1440), 2.875);
  });

  it("rounds the point to 0.01 degree so the cache key is fixed, and refuses points NOAA cannot cover", () => {
    assert.deepEqual(pfdsPoint(41.88349, -87.62811), { lat: 41.88, lon: -87.63 });
    assert.equal(pfdsPoint(49.5, -30), null);
    assert.equal(pfdsPoint(Number.NaN, -87), null);
    assert.equal(pfdsUrl({ lat: 41.88, lon: -87.63 }), "https://hdsc.nws.noaa.gov/cgi-bin/new/cgi_readH5.py?lat=41.88&lon=-87.63&type=pf&data=depth&units=metric&series=ams");
    assert.match(pfdsPageUrl({ lat: 41.88, lon: -87.63 }), /pfds_map_cont\.html\?lat=41\.88&lon=-87\.63$/);
  });

  it("knows the Washington and Oregon gap, and leaves Victoria and Vancouver out of it", () => {
    assert.equal(inNoaaGap(47.61, -122.33), true); // Seattle
    assert.equal(inNoaaGap(45.52, -122.68), true); // Portland
    assert.equal(inNoaaGap(48.75, -122.48), true); // Bellingham
    assert.equal(inNoaaGap(48.43, -123.37), false); // Victoria
    assert.equal(inNoaaGap(49.28, -123.12), false); // Vancouver
    assert.equal(inNoaaGap(41.88, -87.63), false); // Chicago
  });
});
