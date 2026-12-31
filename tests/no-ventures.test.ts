// Public pages, docs and the built site must not name or link commercial side ventures.
// Personal tools (Stormwatch, OpenIDF, BattCal, NetBar, tps.sh, mac-dev-setup) stay.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";
import { MORE_APPS } from "../lib/suite.ts";

const ROOT = join(new URL("..", import.meta.url).pathname);
const SELF = "tests/no-ventures.test.ts";
const SKIP_DIR = new Set([".git", "node_modules", ".wrangler", "coverage"]);
const TEXT = /\.(?:ts|tsx|js|mjs|cjs|json|md|css|html|svg|yml|yaml|txt|xml|webmanifest|map)$/i;

/** Names and domains that must not appear in public output. The guard file itself is skipped. */
const FORBIDDEN: { label: string; re: RegExp }[] = [
  { label: "sankey.it", re: /sankey\.it/i },
  { label: "Sankey It", re: /sankey it/i },
  { label: "squared.engineering", re: /squared\.engineering/i },
  { label: "Squared", re: /\bSquared\b/ },
  { label: "heatmapfinance.com", re: /heatmapfinance\.com/i },
  { label: "HeatMap Finance", re: /heatmap finance/i },
  { label: "threenplusone.com", re: /threenplusone\.com/i },
  { label: "3n+1", re: /(?<![A-Za-z0-9])3n\+1(?![A-Za-z0-9])/i },
  { label: "bmp.engineering", re: /bmp\.engineering/i },
  { label: "BMP Engineering", re: /bmp engineering/i },
  { label: "teslapnw.com", re: /teslapnw\.com/i },
  { label: "teslafsd.ca", re: /teslafsd\.ca/i },
  { label: "related.ca", re: /related\.ca/i },
  { label: "prsa.me", re: /prsa\.me/i },
  { label: "App Store", re: /apps\.apple\.com/i },
];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIR.has(name)) continue;
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) walk(path, out);
    else if (TEXT.test(name) || name === "LICENSE") out.push(path);
  }
  return out;
}

function hitsIn(text: string): string[] {
  return FORBIDDEN.filter((f) => f.re.test(text)).map((f) => f.label);
}

test("More apps lists personal tools only", () => {
  assert.ok(MORE_APPS.length > 0);
  for (const app of MORE_APPS) {
    const blob = `${app.name} ${app.kind} ${app.url}`;
    assert.deepEqual(hitsIn(blob), [], blob);
    assert.match(app.url, /^https:\/\/mivehchi\.app\//);
  }
});

test("the repository and any build output name no commercial venture", () => {
  const files = walk(ROOT);
  for (const extra of [".next", ".open-next"]) {
    const dir = join(ROOT, extra);
    if (existsSync(dir)) walk(dir, files);
  }
  const found: string[] = [];
  for (const path of files) {
    const rel = relative(ROOT, path).replaceAll("\\", "/");
    if (rel === SELF) continue;
    const hits = hitsIn(readFileSync(path, "utf8"));
    if (hits.length) found.push(`${rel}: ${hits.join(", ")}`);
  }
  assert.deepEqual(found, []);
});
