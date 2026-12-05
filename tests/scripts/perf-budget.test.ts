import test from "node:test";
import assert from "node:assert/strict";
import { checkBudget } from "../../scripts/perf-budget.mjs";

const stats = [
  { route: "/a", firstLoadUncompressedJsBytes: 1000 },
  { route: "/b", firstLoadUncompressedJsBytes: 1100 },
  { route: "/c", firstLoadUncompressedJsBytes: 1101 },
];

test("a route at or under budget plus tolerance passes", () => {
  const rows = checkBudget(stats, { "/a": 1000, "/b": 1000 }, 0.1);
  assert.deepEqual(rows.map((r) => r.ok), [true, true]);
});

test("a route more than the tolerance over budget fails", () => {
  const rows = checkBudget(stats, { "/c": 1000 }, 0.1);
  assert.equal(rows[0].ok, false);
  assert.ok((rows[0].growth ?? 0) > 0.1);
});

test("a budgeted route missing from the build fails", () => {
  const rows = checkBudget(stats, { "/gone": 1000 }, 0.1);
  assert.equal(rows[0].ok, false);
  assert.equal(rows[0].actual, null);
});
