// Confirms the live site serves a given commit on several routes: each must answer 200 and
// carry an x-build header equal to the expected short commit id. Retries while the deploy
// settles. On failure it prints a rollback line for the version that served before.
//
// Cloudflare challenges requests from GitHub's runners, so there the site cannot be read at
// all. Only when EVERY route gets that challenge is the publish proved another way: the
// newest deployment of the Worker must be the version this run uploaded, alone, at 100%.
// Any other wrong answer, and any mix of answers, is a failure. Once the site has given a
// wrong answer in a run, a later challenge cannot replace reading it.
// Usage: node scripts/check-live.mjs <base-url> <short-sha> <worker-name> [deploy-log]
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// Real pages, one per kind of route.
export const ROUTES = ["", "/find", "/design-storm", "/about"];

// The deployment before the newest one, by creation time. The newest is the deploy that
// just ran (or is still live if it never landed), so the rollback target is the first older
// deployment whose version differs from it. Returns a version id or null.
export function previousVersion(deployments) {
  if (!Array.isArray(deployments)) return null;
  const topVersion = (d) => {
    const vs = Array.isArray(d?.versions) ? d.versions : [];
    const best = vs.reduce((a, v) => (!a || (v.percentage ?? 0) > (a.percentage ?? 0) ? v : a), null);
    return best?.version_id ?? null;
  };
  const sorted = deployments
    .filter((d) => topVersion(d))
    .sort((a, b) => String(b.created_on).localeCompare(String(a.created_on)));
  if (sorted.length < 2) return null;
  const newest = topVersion(sorted[0]);
  const older = sorted.slice(1).find((d) => topVersion(d) !== newest);
  return older ? topVersion(older) : null;
}

const newestFirst = (deployments) =>
  [...deployments].sort((a, b) => String(b?.created_on).localeCompare(String(a?.created_on)));

// The version id `wrangler deploy` printed, or null.
export function versionFromDeployLog(text) {
  const found = [...String(text).matchAll(/Current Version ID:\s*([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})/g)];
  return found.at(-1)?.[1] ?? null;
}

// Proof of a publish from Cloudflare's own list of deployments. The reason text is safe for
// a public log: ids, percentages and times only (the list itself also names its author).
export function deploymentProof(deployments, versionId) {
  if (!versionId) return { ok: false, reason: "the deploy step printed no version id" };
  if (!Array.isArray(deployments) || deployments.length === 0) {
    return { ok: false, reason: "Cloudflare's list of deployments could not be read" };
  }
  if (deployments.some((d) => Number.isNaN(Date.parse(d?.created_on)))) {
    return { ok: false, reason: "a deployment in Cloudflare's list has no readable date, so the newest is unknown" };
  }
  const newest = newestFirst(deployments)[0];
  const versions = Array.isArray(newest?.versions) ? newest.versions : [];
  const shown = versions.map((v) => `${v.version_id} at ${v.percentage}%`).join(", ") || "no version";
  const ok = versions.length === 1 && versions[0].version_id === versionId && versions[0].percentage === 100;
  return {
    ok,
    reason: ok
      ? `newest deployment (${newest.created_on}) is version ${versionId} at 100%`
      : `newest deployment (${newest.created_on}) is ${shown}, not version ${versionId} at 100%`,
  };
}

// Cloudflare's challenge page, not an answer from the site. It needs Cloudflare's own marker
// (cf-mitigated): "server: cloudflare" is on every answer of ours too, and a missing x-build
// alone could be something else answering on this host.
export function isTurnedAway({ status, headers }) {
  return (
    status === 403 &&
    headers?.get("cf-mitigated") === "challenge" &&
    headers.get("server") === "cloudflare" &&
    !headers.get("x-build") &&
    !headers.get("x-opennext")
  );
}

export function rollbackLine(deployments, worker) {
  const id = previousVersion(deployments);
  return id
    ? `Roll back with: npx wrangler rollback ${id} --name ${worker}`
    : `Could not work out the previous version. List them with: npx wrangler deployments list --name ${worker}`;
}

function listDeployments(worker) {
  return new Promise((resolve) => {
    execFile(
      "npx",
      ["wrangler", "deployments", "list", "--name", worker, "--json"],
      { timeout: 60_000, maxBuffer: 8 * 1024 * 1024 },
      (err, stdout) => {
        if (err) return resolve(null);
        const start = stdout.indexOf("[");
        try {
          resolve(JSON.parse(stdout.slice(start)));
        } catch {
          resolve(null);
        }
      },
    );
  });
}

export async function checkRoute(base, path, want, fetchImpl = fetch) {
  try {
    const res = await fetchImpl(base + path, {
      redirect: "manual",
      headers: { "Cache-Control": "no-cache" },
      signal: AbortSignal.timeout(20_000),
    });
    const got = res.headers.get("x-build");
    return { path, status: res.status, got, ok: res.status === 200 && got === want, turnedAway: isTurnedAway(res) };
  } catch (e) {
    return { path, status: 0, got: null, ok: false, turnedAway: false, error: e instanceof Error ? e.message : String(e) };
  }
}

const ATTEMPTS = 12;
const TURNED_AWAY_ATTEMPTS = 3; // in a row, on every route, before asking Cloudflare instead
const PROOF_ATTEMPTS = 3;

// Returns the exit code. The network, the lister and the clock are passed in for the tests.
export async function checkLive(
  { base, want, worker, versionId },
  {
    fetchImpl = fetch,
    list = listDeployments,
    sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
    log = console.log,
    fail = console.error,
  } = {},
) {
  let turnedAway = 0;
  // A route that was read and was wrong: not a challenge, not a network error.
  let seenWrong = false;
  const cannotRead = () => !seenWrong && turnedAway >= TURNED_AWAY_ATTEMPTS;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const results = await Promise.all(ROUTES.map((p) => checkRoute(base, p, want, fetchImpl)));
    log(
      `attempt ${attempt} (want ${want}): ` +
        results
          .map((r) => `${r.path || "/"} HTTP ${r.status} build ${r.got ?? "none"}${r.turnedAway ? " (Cloudflare challenge)" : ""}${r.error ? ` (${r.error})` : ""}`)
          .join("; "),
    );
    if (results.every((r) => r.ok)) {
      log(`All ${results.length} routes serve ${want}.`);
      return 0;
    }
    turnedAway = results.every((r) => r.turnedAway) ? turnedAway + 1 : 0;
    seenWrong ||= results.some((r) => !r.ok && !r.turnedAway && r.status !== 0);
    if (cannotRead()) break;
    if (attempt < ATTEMPTS) await sleep(10_000);
  }

  if (cannotRead()) {
    log("Cloudflare challenged every route, so the pages cannot be read from here. Asking Cloudflare what is deployed.");
    let proof;
    for (let attempt = 1; attempt <= PROOF_ATTEMPTS; attempt++) {
      proof = deploymentProof(await list(worker), versionId);
      if (proof.ok) {
        log(`Published: ${proof.reason}. The pages themselves were not read.`);
        return 0;
      }
      if (attempt < PROOF_ATTEMPTS) await sleep(10_000);
    }
    fail(`Could not prove that commit ${want} is published: ${proof.reason}.`);
    // No rollback line: when the newest deployment is not this run's, "the one before" is a guess.
    fail(`List the deployments with: npx wrangler deployments list --name ${worker}`);
    return 1;
  }

  fail(`The live site is not serving commit ${want} with HTTP 200 on every route.`);
  fail(rollbackLine(await list(worker), worker));
  return 1;
}

async function main() {
  const [base, want, worker, deployLog] = process.argv.slice(2);
  if (!base || !want || !worker) {
    console.error("usage: node scripts/check-live.mjs <base-url> <short-sha> <worker-name> [deploy-log]");
    process.exit(2);
  }
  let versionId = null;
  try {
    if (deployLog) versionId = versionFromDeployLog(readFileSync(deployLog, "utf8"));
  } catch {
    // No log: the proof by deployment list then fails, the check by HTTP is unaffected.
  }
  process.exitCode = await checkLive({ base, want, worker, versionId });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
