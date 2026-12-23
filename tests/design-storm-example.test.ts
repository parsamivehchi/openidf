// /design-storm with no query opens on a worked example. The real DesignStormView is drawn on the
// server and its numbers are compared with the station file, as station-html.test.ts does for tables.
// Also here: the station field's keys, the phone table's "there is more" note, and <main> holding
// its own screen-reader captions.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import * as nodeModule from "node:module";
import ts from "typescript";
import { createElement } from "react";
import { renderToReadableStream, renderToStaticMarkup } from "react-dom/server";
import { sentHidden } from "../scripts/station-html.mjs";
import { parseStationFile } from "../lib/idf/data.ts";

const ROOT = new URL("../", import.meta.url);
type Next = (value: string, context?: object) => never;
const { registerHooks } = nodeModule as unknown as {
  registerHooks(hooks: { resolve(specifier: string, context: object, next: Next): unknown; load(url: string, context: object, next: Next): unknown }): void;
};
const STUBS: Record<string, string> = {
  "next/link": 'import { createElement } from "react"; export default ({ prefetch, ...p }) => createElement("a", p);',
  "next/navigation": 'export const useSearchParams = () => new URLSearchParams(globalThis.testSearch ?? ""); export const usePathname = () => "/design-storm"; export const useRouter = () => ({ push() {}, replace() {} });',
  "next/server": "export const connection = async () => {};",
  "@/components/share/ShareProvider": "export const useSharePage = () => {};",
};
const stubUrl = (specifier: string) => new URL(`tests/stub/${specifier.replace(/\W+/g, "-")}.js`, ROOT).href;
registerHooks({
  resolve(specifier, context, next) {
    if (specifier in STUBS) return { url: stubUrl(specifier), format: "module", shortCircuit: true };
    if (specifier.startsWith("@/")) {
      const base = new URL(specifier.slice(2), ROOT).href;
      const url = [".ts", ".tsx", "/index.ts"].map((x) => base + x).find((u) => existsSync(new URL(u)));
      return next(url ?? base, context);
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    const stub = Object.keys(STUBS).find((s) => stubUrl(s) === url);
    if (stub) return { format: "module", source: STUBS[stub], shortCircuit: true };
    if (!url.endsWith(".tsx")) return next(url, context);
    const source = ts.transpileModule(readFileSync(new URL(url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
    return { format: "module", source, shortCircuit: true };
  },
});
const { DesignStormView } = await import("../components/idf/DesignStormView.tsx");
const { StationTables } = await import("../components/idf/StationTables.tsx");
const { default: Page } = await import("../app/design-storm/page.tsx");

const FILE = parseStationFile(JSON.parse(readFileSync(new URL("./fixtures/idf-stations/1108380.json", import.meta.url), "utf8")));
const K100 = FILE.returnPeriods.indexOf(100);
const depthAt = (hours: number, k = K100) => FILE.station.depth[FILE.durationsMin.indexOf(hours * 60)]![k]!;

const draw = (search = "") => {
  (globalThis as { testSearch?: string }).testSearch = search;
  return renderToStaticMarkup(createElement(DesignStormView));
};
/** The text of one figure in the storm's totals: the <dd> after this <dt>. */
const stat = (html: string, name: string) => {
  const dd = new RegExp(`<dt>${name}</dt><dd>(.*?)</dd>`).exec(html)?.[1];
  assert.ok(dd, `no figure "${name}"`);
  return dd.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, "");
};

test("with no query the page shows Vancouver Sea Island CCG, 100 year, 24 h, labelled as an example", () => {
  const html = draw();
  assert.match(html, />Example</);
  assert.match(html, /Vancouver Sea Island CCG/);
  assert.match(html, /Not a design value/);
  assert.match(html, /<option value="100" selected="">/);
  assert.match(html, /<option value="24" selected="">/);
  assert.ok(stat(html, "Total").startsWith(`${depthAt(24).toFixed(2)} mm`), stat(html, "Total"));
  assert.ok(stat(html, "IDF depth for 24 h").startsWith(`${depthAt(24).toFixed(2)} mm`));
  assert.match(html, /<svg/);
  for (const name of ["SWMM file", "CSV", "JSON"]) assert.ok(html.includes(name), name);
});

test("the whole page sends the example in place, so it is not first shown as Loading", async () => {
  (globalThis as { testSearch?: string }).testSearch = "";
  const stream = await renderToReadableStream(createElement("main", null, await Page()));
  await stream.allReady;
  const html = await new Response(stream).text();
  assert.ok(!sentHidden(html), "part of the page is sent hidden");
  assert.match(html, />Example</);
  assert.ok(!html.includes(">Loading...<"));
});

test("the example's depth is the station file's at every published duration, and follows the choices", () => {
  for (const h of [1, 2, 6, 12, 24]) assert.ok(stat(draw(`dur=${h}`), `IDF depth for ${h} h`).startsWith(`${depthAt(h).toFixed(2)} mm`), `${h} h`);
  const fifty = draw("rp=50");
  assert.match(fifty, />Example</);
  assert.ok(stat(fifty, "Total").startsWith(`${depthAt(24, FILE.returnPeriods.indexOf(50)).toFixed(2)} mm`));
});

test("the example has the station field and three starter links beside it", () => {
  const html = draw("at=49.1000,-123.1000");
  assert.match(html, /role="combobox"/);
  assert.ok(!html.includes("<datalist"));
  assert.match(html, /href="\/design-storm\?at=49\.1[^"]*"[^>]*>Example station</);
  assert.match(html, /href="\/design-storm\?zone=3[^"]*"[^>]*>Zone 3</);
  assert.match(html, /href="\/find\?at=49\.1[^"]*"[^>]*>Find a station</);
});

test("a chosen station or zone is not called an example", () => {
  assert.ok(!/>Example</.test(draw("zone=3")));
  assert.ok(!draw("zone=3").includes("Vancouver Sea Island"));
  assert.ok(!/>Example</.test(draw("station=6158731")));
  assert.ok(!draw("station=6158731").includes("Vancouver Sea Island"));
});

test("arrow keys move through the matches and Enter picks the lit one", async () => {
  const { comboKey } = await import("../lib/idf/combobox.ts");
  const open = { open: true, active: 0, count: 3 };
  assert.deepEqual(comboKey("ArrowDown", open), { open: true, active: 1 });
  assert.deepEqual(comboKey("ArrowDown", { ...open, active: 2 }), { open: true, active: 0 });
  assert.deepEqual(comboKey("ArrowUp", open), { open: true, active: 2 });
  assert.deepEqual(comboKey("ArrowDown", { ...open, open: false, active: 2 }), { open: true, active: 0 });
  assert.deepEqual(comboKey("Enter", { ...open, active: 1 }), { open: false, active: 1, pick: 1 });
  assert.equal(comboKey("Enter", { ...open, open: false }), null, "the form's own submit runs");
  assert.equal(comboKey("Enter", { ...open, count: 0 }), null);
  assert.deepEqual(comboKey("Escape", open), { open: false, active: 0 });
  assert.equal(comboKey("a", open), null);
});

test("the note names the return periods still off the edge, from the table's own columns", async () => {
  const { moreNote } = await import("../lib/table-more.ts");
  assert.equal(moreNote(["25 y", "50 y", "100 y", "200 y"]), "Scroll for 25 to 200 y");
  assert.equal(moreNote(["100 y"]), "Scroll for 100 y");
  assert.equal(moreNote(["Intensity (mm/h)", "Total so far (mm)"]), "Scroll for more columns");
  assert.equal(moreNote([]), "");
});

test("the station table's column reads Years and is still named Years of record", () => {
  const { station, ...meta } = FILE;
  const html = renderToStaticMarkup(createElement(StationTables, { station, meta, first: "intensity" }));
  assert.match(html, /<th scope="col" aria-label="Years of record"[^>]*>Years<\/th>/);
});

test("main holds its absolutely placed captions, so the page behind it cannot scroll", () => {
  const layout = readFileSync(new URL("app/layout.tsx", ROOT), "utf8");
  assert.match(/<main[^>]*className="([^"]*)"/.exec(layout)![1], /(^| )relative( |$)/);
});
