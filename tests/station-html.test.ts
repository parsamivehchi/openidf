// What a station page's HTML holds. The real StationTables component is drawn on the server, as the page
// draws it, and every cell is compared with the station file (byte copies of Stormwatch's v3.40 files,
// at least one from every province and territory).
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import * as nodeModule from "node:module";
import ts from "typescript";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PROVINCES, stationsIn } from "../lib/provinces.ts";
import { breadcrumbList, jsonLdText, stationDataset } from "../lib/jsonld.ts";
import { parseIndex, parseStationFile, readIndex } from "../lib/idf/data.ts";
import { serverStation } from "../lib/server-index.ts";
import type { IdfStationFile } from "../lib/idf/types.ts";

// node runs .ts as it is but not .tsx, and does not know the "@/" alias: teach it both for this file.
const ROOT = new URL("../", import.meta.url);
// The installed Node types are older than the runtime (Node 22.15 or later has registerHooks).
type Next = (value: string, context?: object) => never;
const { registerHooks } = nodeModule as unknown as {
  registerHooks(hooks: { resolve(specifier: string, context: object, next: Next): unknown; load(url: string, context: object, next: Next): unknown }): void;
};
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/")) {
      const base = new URL(specifier.slice(2), ROOT).href;
      const url = [".ts", ".tsx"].map((x) => base + x).find((u) => existsSync(new URL(u)));
      return next(url ?? base, context);
    }
    if (specifier === "next/link") return next("next/link.js", context);
    return next(specifier, context);
  },
  load(url, context, next) {
    if (!url.endsWith(".tsx")) return next(url, context);
    const source = ts.transpileModule(readFileSync(new URL(url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
    return { format: "module", source, shortCircuit: true };
  },
});
const { StationTables } = await import("../components/idf/StationTables.tsx");

const DIR = new URL("./fixtures/idf-stations/", import.meta.url);
const raw = (id: string) => readFileSync(new URL(`${id}.json`, DIR), "utf8");
const FILES: IdfStationFile[] = readdirSync(DIR).map((f) => parseStationFile(JSON.parse(raw(f.replace(".json", "")))));

/** The cells of the table with this caption: one row per duration, the duration first. */
function cells(html: string, caption: string): string[][] {
  // The caption is also the scroll region's name, before the table: look inside the caption element only.
  const table = html.split("<table").slice(1).find((t) => t.split("</caption>")[0].includes(caption));
  assert.ok(table, `no table "${caption}"`);
  return [...table.split("<tbody>")[1].split("</tbody>")[0].matchAll(/<tr>(.*?)<\/tr>/g)].map((r) => [...r[1].matchAll(/<t[hd][^>]*>(.*?)<\/t[hd]>/g)].map((c) => c[1]));
}
const expected = (f: IdfStationFile, grid: (null | (number | null)[])[]) =>
  f.durations.map((d, i) => [d, String(f.station.years[i] ?? "n/a"), ...f.returnPeriods.map((_, k) => grid[i]?.[k]?.toFixed(1) ?? "n/a")]);
const render = (f: IdfStationFile, first: "intensity" | "depth" = "intensity") => {
  const { station, ...meta } = f;
  return renderToStaticMarkup(createElement(StationTables, { station, meta, first }));
};

test("the sample holds every province and territory, and a station with durations ECCC does not publish", () => {
  assert.deepEqual([...new Set(FILES.map((f) => f.station.prov))].sort(), PROVINCES.map((p) => p.code).sort());
  assert.ok(FILES.some((f) => f.station.depth[0] === null));
});

test("every cell of the intensity and depth tables is the station file's value", () => {
  for (const f of FILES) {
    const html = render(f);
    assert.deepEqual(cells(html, "rainfall intensity in millimetres per hour"), expected(f, f.station.rate), f.station.id);
    assert.deepEqual(cells(html, "rainfall depth in millimetres"), expected(f, f.station.depth), f.station.id);
    assert.equal(html.match(new RegExp(`ECCC version ${f.version.replace(".", "\\.")}, released ${f.released}`, "g"))?.length, 2, f.station.id);
    assert.equal(html.match(/Not a design value/g)?.length, 2, f.station.id);
  }
});

test("a known amount reads the same in the file and in the page", () => {
  const f = FILES.find((x) => x.station.id === "6158731")!;
  // Toronto Pearson: the 2 year intensity over 5 minutes, and the 100 year depth over 24 hours.
  const html = render(f);
  assert.equal(cells(html, "rainfall intensity in millimetres per hour").find((r) => r[0] === "5 min")![2], "100.4");
  assert.equal(cells(html, "rainfall depth in millimetres").find((r) => r[0] === "24 h")!.at(-2), "117.3");
});

test("the table the chart shows comes first", () => {
  const depthFirst = render(FILES[0], "depth");
  assert.ok(depthFirst.indexOf('id="depth"') < depthFirst.indexOf('id="intensity"'));
  const usual = render(FILES[0]);
  assert.ok(usual.indexOf('id="intensity"') < usual.indexOf('id="depth"'));
});

test("the server read gives nothing for a file it cannot trust", async (t) => {
  const answer = async (body: string, status = 200) => {
    t.mock.method(globalThis, "fetch", async () => new Response(body, { status }));
    return serverStation("1108380");
  };
  assert.equal((await answer(raw("1108380")))?.station.id, "1108380");
  assert.equal(await answer(raw("6158731")), null, "another station's file");
  assert.equal(await answer("{}"), null);
  assert.equal(await answer(raw("1108380").slice(0, 900)), null, "cut short");
  assert.equal(await answer(raw("1108380"), 503), null);
  const noVersion = JSON.parse(raw("1108380"));
  delete noVersion.version;
  assert.equal(await answer(JSON.stringify(noVersion)), null);
  const shortRow = JSON.parse(raw("1108380"));
  shortRow.station.depth[3] = shortRow.station.depth[3].slice(1);
  assert.equal(await answer(JSON.stringify(shortRow)), null, "a row with a value missing");
});

test("the structured data says what the file says and gives no licence to GHD", () => {
  const f = FILES.find((x) => x.station.id === "1108380")!;
  const d = stationDataset(f.station, f);
  assert.equal(d.url, `https://mivehchi.app${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/station/1108380`);
  assert.equal(d.version, f.version);
  assert.equal(d.datePublished, f.released);
  assert.match(d.license, /open-government-licence-canada/);
  assert.ok(d.description.length >= 50 && d.description.length <= 5000);
  assert.ok(!jsonLdText({ name: "</script><b>" }).includes("<"));
  assert.deepEqual(breadcrumbList([{ name: "A", path: "/" }, { name: "B", path: "/stations" }]).itemListElement.map((i) => i.position), [1, 2]);
});

test("the province lists together hold every station once", () => {
  const all = readIndex(parseIndex(JSON.parse(readFileSync(new URL("./fixtures/idf/v3-40/index.json", import.meta.url), "utf8"))));
  const listed = PROVINCES.flatMap((p) => stationsIn(all, p.code).map((s) => s.id));
  assert.equal(listed.length, all.length);
  assert.deepEqual(new Set(listed), new Set(all.map((s) => s.id)));
});
