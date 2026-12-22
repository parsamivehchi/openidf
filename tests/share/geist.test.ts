// The link previews are laid out with the widths of the one font next/og has. If Next ships a new cut of
// it, these fail: run node scripts/build-geist-widths.mjs and look at the previews again.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FONT, readKerning, readWidths } from "../../scripts/build-geist-widths.mjs";
import { GEIST_KERNING, GEIST_WIDTHS } from "../../lib/share/geist-widths.ts";
import { ogSpec } from "../../lib/share/og-spec.ts";
import { buildScene, geistMeasure, spreadLabels } from "../../lib/share/scene.ts";
import { FORMATS } from "../../lib/share/types.ts";
import { specs } from "./fixtures.ts";

test("the committed widths are the ones in the font next/og draws with", () => {
  assert.deepEqual(GEIST_WIDTHS, readWidths(readFileSync(FONT)));
});

for (const [name, spec] of specs)
  test(`${name}: the link preview fits when measured with the real font`, () => {
    const sc = buildScene(spec, { format: "og", theme: "dark", measure: geistMeasure });
    assert.deepEqual(sc.dropped, []);
    for (const p of sc.prims) {
      if (p.t !== "text") continue;
      const w = geistMeasure(p.s, p.size, 400, false);
      const x0 = p.align === "r" ? p.x - w : p.align === "c" ? p.x - w / 2 : p.x;
      assert.ok(x0 >= 0 && x0 + w <= FORMATS.og.w, `text outside the picture: ${p.s}`);
      assert.ok(!p.s.includes("..."), `cut: ${p.s}`);
    }
  });

test("end labels keep their gap, their order and their lines", () => {
  // far apart: each stays on its own line
  assert.deepEqual(spreadLabels([10, 60, 120], 15, 0, 200), [10, 60, 120]);
  // crowded: the group is centred on its lines, not pushed below them
  const y = [100, 104, 108, 112];
  const out = spreadLabels(y, 15, 0, 300);
  out.forEach((v, i) => i && assert.ok(v - out[i - 1] >= 15 - 1e-9));
  const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
  assert.ok(Math.abs(mean(out) - mean(y)) < 1e-9);
  // against either edge: moved in, still apart
  const low = spreadLabels([290, 295, 299], 15, 0, 300);
  assert.ok(low[2] <= 300 + 1e-9 && low[1] - low[0] >= 15 - 1e-9 && low[2] - low[1] >= 15 - 1e-9);
  assert.ok(spreadLabels([1, 2, 3], 15, 8, 300)[0] >= 8);
  assert.deepEqual(spreadLabels([], 15, 0, 100), []);
});

test("compare with no station chosen has its own card; a wrong station still says so", async () => {
  const none = await ogSpec("compare", () => null);
  assert.equal(none.title, "Compare a station with a Metro Vancouver zone");
  assert.equal(none.tiles.length, 3);
  const bad = await ogSpec("compare", (k) => (k === "station" ? "not-an-id" : null));
  assert.notEqual(bad.title, none.title);
});

test("the end of a number is where the renderer draws it, pairs set closer included", () => {
  assert.deepEqual(GEIST_KERNING, readKerning(readFileSync(FONT)));
  // Ink ends measured in pictures drawn at 100 px (2026-12-21). What is left is the last digit's own side space, about 6 px.
  for (const [s, ink] of [["134.2", 236], ["174.0", 225], ["135.0", 243], ["111.83", 243], ["0", 60], ["2", 55]] as const) {
    const side = geistMeasure(s, 100, 400, false) - ink;
    assert.ok(side > 5 && side < 8, `${s}: ${side}`);
  }
});
