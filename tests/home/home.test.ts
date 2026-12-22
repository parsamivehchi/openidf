// The home page and its link preview: every line fits, and the curves are the station's published values.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { homePicture } from "../../lib/home/curves.ts";
import { MOVED } from "../../lib/home/moved.ts";
import { BRAND, CARD, CHIPS, PREVIEW, SUB, TITLE, cardInner, leftHeight } from "../../lib/home/preview.ts";
import { geistMeasure } from "../../lib/share/scene.ts";

const width = (s: string, size: number, tracking = 0) => geistMeasure(s, size, 400, false) + tracking * s.length;

test("home preview: no line is wider than its column", () => {
  for (const l of TITLE.lines) assert.ok(width(l, TITLE.size, TITLE.tracking) <= PREVIEW.left, `title line too wide: ${l}`);
  for (const l of SUB.lines) assert.ok(width(l, SUB.size) <= PREVIEW.left, `line too wide: ${l}`);
  const chips = CHIPS.labels.map((l) => width(l, CHIPS.size) + CHIPS.padX * 2 + 2 + CHIPS.dot + CHIPS.dotGap).reduce((a, b) => a + b, CHIPS.gap * (CHIPS.labels.length - 1));
  assert.ok(chips <= PREVIEW.left, `chips are ${chips} wide`);
  const pic = homePicture(cardInner(), 288, { l: 26, r: 50, t: 8, b: 8 });
  for (const l of [`${pic.station}, ECCC v${pic.version}.`, "Not a design value: check with a", "qualified professional."]) assert.ok(width(l, CARD.foot) <= cardInner(), `card line too wide: ${l}`);
});

test("home preview: the stack is shorter than the picture, with room between its blocks", () => {
  const room = PREVIEW.h - PREVIEW.pad * 2;
  assert.ok(leftHeight() + 2 * 24 <= room, `${leftHeight()} of ${room}`);
  assert.ok(TITLE.lead >= TITLE.size && SUB.lead >= SUB.size && BRAND.h >= BRAND.nameSize * 1.05 + BRAND.subSize * 1.1, "a row is shorter than its text");
});

test("home curves: the station file is ECCC's, and every point sits at its published value", () => {
  const file = JSON.parse(readFileSync(new URL("../../data/home/eccc-1108380.json", import.meta.url), "utf8"));
  const kept = JSON.parse(readFileSync(new URL("../fixtures/eccc-1108380.json", import.meta.url), "utf8"));
  assert.deepEqual(file, kept);
  const pad = { l: 26, r: 46, t: 10, b: 30 };
  const pic = homePicture(372, 316, pad);
  assert.equal(pic.stationId, file.station.id);
  assert.deepEqual(pic.curves.map((c) => c.years), file.returnPeriods);
  // Read the values back from the drawing: the guides give the scale.
  const [a, b] = [pic.guides[0], pic.guides[3]];
  const back = (y: number) => Math.exp(Math.log(Number(a.label)) + ((y - a.y) / (b.y - a.y)) * (Math.log(Number(b.label)) - Math.log(Number(a.label))));
  pic.curves.forEach((c, k) =>
    c.points.forEach(([x, y], i) => {
      const want = file.station.rate[i][k];
      assert.ok(Math.abs(back(y) / want - 1) < 0.005, `${c.years} y, row ${i}: drawn ${back(y)}, published ${want}`);
      assert.ok(x >= pad.l && x <= 372 - pad.r && y >= pad.t && y <= 316 - pad.b);
    }),
  );
  assert.equal(pic.depth24hMm, 98.9);
  assert.equal(pic.rate5minMmH, 88.7);
});

test("an old home link that names a place goes to the finder; the plain address does not", () => {
  assert.deepEqual(MOVED.map((m) => m.has[0].key), ["at", "r"]);
  for (const m of MOVED) assert.deepEqual([m.source, m.destination, m.permanent, m.has.length], ["/", "/find", false, 1]);
});
