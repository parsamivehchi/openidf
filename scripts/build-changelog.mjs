// Turns CHANGELOG.md into lib/generated/changelog.ts for the "What's new" page.
// Runs before `next dev` and `next build` (package.json predev / prebuild). The output is committed,
// and tests/changelog.test.ts fails when it no longer matches CHANGELOG.md.
// Same script as Stormwatch's scripts/build-changelog.mjs.
//
//   node scripts/build-changelog.mjs

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseChangelog } from "../lib/changelog.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const releases = parseChangelog(readFileSync(join(root, "CHANGELOG.md"), "utf8"));
const out = join(root, "lib/generated/changelog.ts");
const body =
  "// Generated from CHANGELOG.md by scripts/build-changelog.mjs. Do not edit by hand.\n" +
  'import type { Release } from "../changelog.ts";\n\n' +
  `export const RELEASES: Release[] = ${JSON.stringify(releases, null, 2)};\n`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, body);
console.log(`changelog: ${releases.length} releases, ${releases.reduce((n, r) => n + r.items.length, 0)} items`);
