import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { closest, distance, parts } from "../components/errors/close.ts";
import { START } from "../components/errors/picture.ts";
import { duration, read as at, years } from "../components/errors/rarity.ts";
import { PAGES, suggest, wantsStations } from "../components/errors/suggest.ts";

const BASE = "/openidf";
const KNOWN = {
  stations: [
    { id: "1108395", name: "Vancouver Intl A", prov: "BC" },
    { id: "10253G0", name: "Shawnigan Lake", prov: "BC" },
  ],
  provinces: [{ code: "BC", name: "British Columbia" }],
};
const tip = (path: string) => suggest(BASE + path, BASE, KNOWN);

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("near words: one typo or a swap is found, a far word or a tie is not", () => {
  assert.equal(distance("rian", "rain"), 1);
  assert.equal(closest("rian", ["rain", "snow"]), "rain");
  assert.equal(closest("zebra", ["rain", "snow"]), null);
  assert.equal(closest("ab1", ["ab2", "ab3"]), null);
  assert.deepEqual(parts(`${BASE}/Rain/%E0%A4%A`, BASE), ["rain", "%e0%a4%a"]);
});

test("the toy is fetched only on an error page: no file imports it up front", () => {
  assert.match(read("components/errors/Live.tsx"), /import\("\.\/toy\.ts"\)/);
  for (const dir of ["components/errors", "app"]) {
    for (const f of readdirSync(new URL(`../${dir}`, import.meta.url), { recursive: true }) as string[]) {
      if (!/\.tsx?$/.test(f)) continue;
      assert.doesNotMatch(read(`${dir}/${f}`), /from +["'][^"']*errors\/(toy|suggest)(\.ts)?["']/, `${dir}/${f}`);
    }
  }
  for (const f of ["ErrorPage.tsx", "Broken.tsx", "Picture.tsx", "actions.tsx", "Live.tsx"]) {
    assert.doesNotMatch(read(`components/errors/${f}`), /from +["']\.\/(toy|suggest)/, f);
  }
});

test("the asked address never reaches the page as HTML, and errors are not indexed", () => {
  const code = ["toy.ts", "ErrorPage.tsx", "Broken.tsx", "suggest.ts"].map((f) => read(`components/errors/${f}`)).join("\n");
  assert.doesNotMatch(code, /innerHTML|insertAdjacentHTML|dangerouslySetInnerHTML|document\.write/);
  assert.match(read("components/errors/Broken.tsx"), /name="robots" content="noindex"/);
  assert.match(read("app/error.tsx"), /retry/);
  assert.match(read("app/global-error.tsx"), /<html/);
});

test("a mistyped address is offered the nearest real station or page", () => {
  assert.equal(tip("/station/1108359")?.href, "/station/1108395");
  assert.equal(tip("/station/10253g0")?.href, "/station/10253G0");
  assert.equal(tip("/station/shawnigan-lake")?.href, "/station/10253G0");
  assert.equal(tip("/station/9999999")?.href, "/find");
  assert.equal(tip("/stations/british-columbia")?.href, "/stations/bc");
  assert.equal(tip("/comapre")?.href, "/compare");
  assert.equal(tip("/qwertyuiop"), null);
  assert.equal(wantsStations(`${BASE}/station/1`, BASE), true);
  assert.equal(wantsStations(`${BASE}/compare`, BASE), false);
});

test("every page the tip can name exists", () => {
  for (const name of Object.keys(PAGES)) assert.ok(existsSync(new URL(`../app/${name}/page.tsx`, import.meta.url)), name);
});

test("the point starts at once in 404 years and comes under the 100 year line", () => {
  assert.equal(Math.round(years(START.x, START.y)), 404);
  assert.equal(at(START.x, START.y).inside, false);
  assert.equal(at(START.x, 90).inside, true);
  assert.equal(duration(224), "1 h");
  assert.equal(duration(460), "24 h");
});
