import test from "node:test";
import assert from "node:assert/strict";
import { previousVersion, rollbackLine } from "../../scripts/check-live.mjs";

const dep = (created_on: string, version_id: string) => ({ created_on, versions: [{ version_id, percentage: 100 }] });

test("previousVersion picks the version before the newest, whatever the list order", () => {
  const list = [dep("2026-12-03T15:10:00Z", "B"), dep("2026-12-03T15:00:00Z", "A"), dep("2026-12-03T16:00:00Z", "C")];
  assert.equal(previousVersion(list), "B");
});

test("previousVersion skips a redeploy of the same version", () => {
  const list = [dep("2026-12-01T00:00:00Z", "A"), dep("2026-12-02T00:00:00Z", "B"), dep("2026-12-03T00:00:00Z", "B")];
  assert.equal(previousVersion(list), "A");
});

test("previousVersion is null with nothing to go back to", () => {
  assert.equal(previousVersion([dep("2026-12-01T00:00:00Z", "A")]), null);
  assert.equal(previousVersion(null), null);
  assert.equal(previousVersion([{ created_on: "x", versions: [] }]), null);
});

test("rollbackLine names the version, or falls back to the list command", () => {
  const list = [dep("2026-12-02T00:00:00Z", "A"), dep("2026-12-03T00:00:00Z", "B")];
  assert.equal(rollbackLine(list, "w"), "Roll back with: npx wrangler rollback A --name w");
  assert.match(rollbackLine(null, "w"), /npx wrangler deployments list --name w/);
});
