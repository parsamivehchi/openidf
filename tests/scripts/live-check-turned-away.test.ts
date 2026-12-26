import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkLive, deploymentProof, isTurnedAway, ROUTES, versionFromDeployLog } from "../../scripts/check-live.mjs";
import { DEPLOY_JOB, LIVE_CHECK_STEP, drift } from "../../scripts/deploy-drift.mjs";

const NEW = "11111111-1111-4111-8111-111111111111";
const OLD = "22222222-2222-4222-8222-222222222222";

const answer = (status: number, headers: Record<string, string>) => () => ({ status, headers: new Headers(headers) });
// The header sets as GitHub's runner and a normal machine receive them.
const right = answer(200, { server: "cloudflare", "x-build": "abc1234", "x-opennext": "1" });
const old = answer(200, { server: "cloudflare", "x-build": "0000000", "x-opennext": "1" });
const challenge = answer(403, { server: "cloudflare", "cf-mitigated": "challenge" });
const broken = answer(500, { server: "cloudflare", "x-build": "abc1234", "x-opennext": "1" });

const dep = (created_on: string, version_id: string, percentage = 100) => ({
  created_on,
  versions: [{ version_id, percentage }],
});
const good = [dep("2026-12-01T00:00:00Z", OLD), dep("2026-12-02T00:00:00Z", NEW)];
const stale = [dep("2026-12-01T00:00:00Z", OLD)];

async function live(answers: ReturnType<typeof answer>[], deployments: unknown, versionId: string | null = NEW) {
  let calls = 0;
  let lists = 0;
  const output: string[] = [];
  const code = await checkLive(
    { base: "https://x.test/openidf", want: "abc1234", worker: "w", versionId },
    {
      fetchImpl: (async () => answers[calls++ % answers.length]()) as unknown as typeof fetch,
      list: async () => (lists++, deployments),
      sleep: async () => {},
      log: (m: string) => output.push(m),
      fail: (m: string) => output.push(m),
    },
  );
  return { code, lists, attempts: calls / ROUTES.length, output: output.join("\n") };
}

test("200 with the right commit passes without asking Cloudflare", async () => {
  const r = await live([right], null);
  assert.deepEqual([r.code, r.lists, r.attempts], [0, 0, 1]);
});

test("200 with the old commit is red, even with a good deployment", async () => {
  const r = await live([old], good);
  assert.deepEqual([r.code, r.attempts], [1, 12]);
  assert.match(r.output, /wrangler rollback/);
});

test("challenged everywhere with this run's version at 100% passes after three tries", async () => {
  const r = await live([challenge], good);
  assert.deepEqual([r.code, r.attempts, r.lists], [0, 3, 1]);
  assert.match(r.output, /pages themselves were not read/);
});

test("challenged everywhere with an old deployment is red", async () => {
  const r = await live([challenge], stale);
  assert.deepEqual([r.code, r.lists], [1, 3]);
  assert.match(r.output, /Could not prove/);
});

test("challenged, and the list or the version id is missing, is red", async () => {
  assert.equal((await live([challenge], null)).code, 1);
  assert.equal((await live([challenge], good, null)).code, 1);
});

test("500 is red", async () => {
  assert.equal((await live([broken], good)).code, 1);
});

test("a 403 that is not Cloudflare's challenge is red", async () => {
  for (const other of [
    answer(403, { server: "cloudflare" }),
    answer(403, { server: "cloudflare", "cf-mitigated": "challenge", "x-build": "abc1234" }),
    answer(403, { server: "cloudflare", "cf-mitigated": "challenge", "x-opennext": "1" }),
    answer(403, { server: "nginx", "cf-mitigated": "challenge" }),
  ]) {
    assert.equal(isTurnedAway(other()), false);
    assert.equal((await live([other], good)).code, 1);
  }
});

test("mixed answers are red", async () => {
  for (const mix of [
    [challenge, challenge, challenge, right],
    [challenge, challenge, challenge, old],
    [challenge, challenge, broken, challenge],
  ]) {
    const r = await live(mix, good);
    assert.deepEqual([r.code, r.attempts], [1, 12]);
  }
});

test("the proof needs one version, this run's, at 100%", () => {
  assert.equal(deploymentProof(good, NEW).ok, true);
  assert.equal(deploymentProof([...good].reverse(), NEW).ok, true);
  assert.equal(deploymentProof(good, OLD).ok, false);
  assert.equal(deploymentProof([dep("2026-12-03T00:00:00Z", NEW, 50)], NEW).ok, false);
  const split = [{ created_on: "x", versions: [{ version_id: NEW, percentage: 100 }, { version_id: OLD, percentage: 0 }] }];
  assert.equal(deploymentProof(split, NEW).ok, false);
  assert.equal(deploymentProof([], NEW).ok, false);
});

test("the proof never repeats who deployed", () => {
  const named = [{ ...dep("2026-12-02T00:00:00Z", NEW), author_email: "someone@example.com" }];
  for (const id of [NEW, OLD]) assert.doesNotMatch(deploymentProof(named, id).reason, /@/);
});

test("the version id is read from what wrangler prints", () => {
  assert.equal(versionFromDeployLog(`Uploaded w (4 sec)\nCurrent Version ID: ${NEW}\n`), NEW);
  assert.equal(versionFromDeployLog("deploy failed"), null);
});

const SHA = "abc1234".padEnd(40, "0");

async function drifted(
  site: ReturnType<typeof answer>,
  { runs = [] as { id: number; event: string }[], step = "success", busy = "0" } = {},
) {
  const started: string[][] = [];
  const result = await drift(
    { repo: "o/r", site: "https://x.test/openidf" },
    {
      fetchImpl: (async () => site()) as unknown as typeof fetch,
      gh: async (args: string[]) => {
        const what = args.join(" ");
        if (what.includes("commits/main")) return SHA;
        if (what.includes(`head_sha=${SHA}`)) return JSON.stringify({ workflow_runs: runs });
        if (what.endsWith("/jobs")) {
          return JSON.stringify({ jobs: [{ name: DEPLOY_JOB, steps: [{ name: LIVE_CHECK_STEP, conclusion: step }] }] });
        }
        if (args[0] === "run") return busy;
        if (args[0] === "workflow") return (started.push(args), "");
        throw new Error(`unexpected gh ${what}`);
      },
      log: () => {},
    },
  );
  return { result, started: started.length };
}

const pushed = [{ id: 1, event: "push" }];

test("drift leaves a current site alone and republishes an old one", async () => {
  assert.deepEqual(await drifted(right), { result: "current", started: 0 });
  assert.deepEqual(await drifted(old, { runs: pushed }), { result: "started", started: 1 });
});

test("drift, challenged, does not republish a commit that passed its live check", async () => {
  assert.deepEqual(await drifted(challenge, { runs: pushed }), { result: "published", started: 0 });
});

test("drift, challenged, starts a deploy when nothing proves the head was published", async () => {
  assert.equal((await drifted(challenge)).result, "started");
  // Green with the live check skipped: the secrets were not set, nothing was deployed.
  assert.equal((await drifted(challenge, { runs: pushed, step: "skipped" })).result, "started");
  assert.equal((await drifted(challenge, { runs: [{ id: 2, event: "pull_request" }] })).result, "started");
});

test("drift leaves a deploy that is already on its way", async () => {
  assert.deepEqual(await drifted(challenge, { busy: "1" }), { result: "busy", started: 0 });
});

test("the workflow still has the job and step the drift check looks for", () => {
  const workflow = readFileSync(new URL("../../.github/workflows/deploy.yml", import.meta.url), "utf8");
  assert.ok(workflow.includes(`\n  ${DEPLOY_JOB}:\n`));
  assert.ok(workflow.includes(`name: ${LIVE_CHECK_STEP}\n`));
});
