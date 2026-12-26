// The front door from 900 px wide: the footer starts on the same left edge as the words above it, and the
// column of words is not much wider than the headline, so no empty strip opens before the chart card.
// A small model of the two boxes, read from the stylesheet itself, at real window sizes.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../../app/openidf.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

type Rule = { media: string; selector: string; body: string };
const rules: Rule[] = [];
let media = "";
for (const [, at, selector, body, close] of css.matchAll(/(@media[^{]*)\{|([^{}]+)\{([^{}]*)\}|(\})/g)) {
  if (at) media = at;
  else if (close) media = "";
  else for (const s of selector.split(",")) rules.push({ media, selector: s.trim(), body });
}

const applies = (query: string, w: number, h: number) =>
  [...query.matchAll(/\((min|max)-(width|height):\s*(\d+)px\)/g)].every(([, end, side, n]) => {
    const size = side === "width" ? w : h;
    return end === "min" ? size >= Number(n) : size <= Number(n);
  });

/** The value the cascade gives `prop` for `selector` at a window of w by h (rules of one selector, in source order). */
function value(selector: string, prop: string, w: number, h: number): string {
  let out = "";
  for (const r of rules) {
    if (r.selector !== selector || !applies(r.media, w, h)) continue;
    for (const [, v] of r.body.matchAll(new RegExp(`(?:^|;)\\s*${prop}:\\s*([^;]+)`, "g"))) out = v.trim();
  }
  assert.ok(out, `no ${prop} for ${selector} at ${w}`);
  return out;
}
const px = (v: string) => Number(v.replace("px", ""));

test("front door: words and footer share one left edge, and the words' column stays near the headline", () => {
  const off: string[] = [];
  for (const h of [700, 950]) {
    for (const w of [900, 950, 1100, 1199, 1280, 1512, 1850, 2560]) {
      const box = Math.min(px(value(".oi-home-grid", "max-width", w, h)), w);
      const pad = px(value(".oi-home-grid", "padding-inline", w, h));
      const inner = box - 2 * pad;
      const tracks = value(".oi-home-grid", "grid-template-columns", w, h);
      // "min(470px, 54%)" is a share of the room between the two sides.
      const columns = [...tracks.replace(/min\((\d+)px, (\d+)%\)/g, (_, most, share) => `${Math.min(Number(most), (Number(share) * inner) / 100)}px`).matchAll(/minmax\(0, ([\d.]+)(px|fr)\)/g)];
      const gap = px(value(".oi-home-grid", "gap", w, h));
      let used = inner;
      let words = 0;
      if (columns[1][2] === "fr") {
        words = Number(columns[0][1]);
      } else if (columns[0][2] === "px") {
        used = Math.min(Number(columns[0][1]) + Number(columns[1][1]) + gap, inner);
        words = Math.min(Number(columns[0][1]), used - gap);
      }
      const left = (w - box) / 2 + pad + (inner - used) / 2;

      const foot = Math.min(px(value(".oi-home + .oi-footer", "max-width", w, h)), w);
      const footLeft = (w - foot) / 2 + px(value(".oi-home + .oi-footer", "padding-inline", w, h));
      if (Math.abs(left - footLeft) > 0.5) off.push(`${w}x${h}: words ${left.toFixed(1)}, footer ${footLeft.toFixed(1)}`);
      // The headline sets about 433 px wide at 44 px type, so its column does not go under 440.
      if (w < 1200 && h > 720 && words < 440) off.push(`${w}x${h}: words column ${words.toFixed(0)} px`);
      if (words > 530.5 || (w < 1200 && words > 470.5)) off.push(`${w}x${h}: words column ${words.toFixed(0)} px`);
    }
  }
  assert.deepEqual(off, []);
});
