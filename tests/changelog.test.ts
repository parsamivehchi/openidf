import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseChangelog } from "../lib/changelog.ts";
import { RELEASES } from "../lib/generated/changelog.ts";

test("the generated changelog matches CHANGELOG.md (run node scripts/build-changelog.mjs)", () => {
  assert.deepEqual(RELEASES, parseChangelog(readFileSync(new URL("../CHANGELOG.md", import.meta.url), "utf8")));
});
test("the newest release is dated and has items", () => {
  assert.match(RELEASES[0].heading, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(RELEASES[0].items.length > 0);
});
