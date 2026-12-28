// Measured layout faults of 2026-12-27, held in the stylesheet and the markup: width used on a wide
// screen, table cells on the 4 px scale, one button shape in the station panel.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const css = read("app/openidf.css").replace(/\/\*[\s\S]*?\*\//g, "");

test("working pages take the whole width on a wide screen, on the bar's own edges", () => {
  assert.match(css, /@media \(min-width: 900px\) \{\s*\.oi-page \{\s*max-width: none;\s*padding-inline: var\(--space-4\);/);
  assert.match(css, /\.oi-footer-inner \{\s*max-width: none;/);
});

test("the start page uses at least 90 percent of a 1440 screen", () => {
  const wide = /@media \(min-width: 1200px\) \{\s*\.oi-home-grid,\s*\.oi-home \+ \.oi-footer \{\s*max-width: (\d+)px;\s*padding-inline: (\d+)px;/.exec(css);
  assert.ok(wide, "no wide-screen rule for the start page");
  assert.ok((Math.min(Number(wide[1]), 1440) - 2 * Number(wide[2])) / 1440 >= 0.9);
});

test("table cells are padded on the 4 px scale", () => {
  const off: string[] = [];
  for (const [, selector, body] of css.matchAll(/([^{}]*\.oi-table[^{}]*)\{([^{}]*)\}/g))
    for (const [, value] of body.matchAll(/padding[a-z-]*:\s*([^;]+)/g)) if (value.replace(/var\(--space-\d+\)/g, "0").split(/\s+/).some((v) => parseInt(v, 10) % 4 !== 0)) off.push(`${selector.trim()}: ${value}`);
  assert.deepEqual(off, []);
});

test("the station panel's next steps are one button shape, with one note", () => {
  const view = read("components/idf/StationView.tsx");
  const panel = view.slice(view.indexOf('className="oi-rail"'), view.indexOf("<StationTables"));
  assert.doesNotMatch(panel, /oi-chip/);
  assert.equal(panel.match(/className="oi-btn"/g)?.length, 5);
  assert.doesNotMatch(panel.slice(panel.indexOf('className="oi-aside"')), /NOT_DESIGN_VALUE/);
});

test("the charts follow their card on a wide screen", () => {
  for (const f of ["components/idf/IdfChart.tsx", "components/idf/HyetoChart.tsx"]) assert.match(read(f), /Math\.min\(2560, Math\.round/, f);
});
