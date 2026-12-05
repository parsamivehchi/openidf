import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const globals = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const css = globals;
const lines = [...globals.split("\n"), ...readFileSync(new URL("../app/openidf.css", import.meta.url), "utf8").split("\n")];

function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
/** Every value a token takes in the file, in source order: light first, then the dark blocks. */
function values(token: string): string[] {
  return [...css.matchAll(new RegExp(`^\\s*--${token}:\\s*(#[0-9a-fA-F]{6});`, "gm"))].map((m) => m[1]);
}

test("every custom :hover rule sits inside the hover-capable media query", () => {
  const loose = lines.map((l, i) => ({ l, i })).filter(({ l, i }) => l.includes(":hover") && !lines.slice(Math.max(0, i - 3), i).join("\n").includes("@media (hover: hover) and (pointer: fine)"));
  assert.deepEqual(loose.map((x) => x.i + 1), []);
});

test("text on the accent fill reaches 4.5:1 in light and dark", () => {
  const accent = values("accent").slice(0, 3);
  const onAccent = values("on-accent");
  // light, the system-dark media block, the forced-dark class
  assert.equal(onAccent.length, 3);
  for (let i = 0; i < 3; i++) {
    assert.ok(ratio(onAccent[i], accent[i]) >= 4.5, `on-accent vs accent ${i}: ${ratio(onAccent[i], accent[i]).toFixed(2)}`);
  }
});

test("the skip link takes its ink from the on-accent token", () => {
  const block = globals.slice(globals.indexOf(".sw-skip {"), globals.indexOf(".sw-skip:focus-visible"));
  assert.match(block, /color: var\(--on-accent/);
});
