// Starts a deploy when the live build is behind the head of main and none is on the way.
// The live build is the x-build header of the site. When Cloudflare challenges this machine
// instead of answering, the head of main counts as published only if a deploy run for it
// passed its live check and no other commit was deployed after that.
// Needs GH_TOKEN, GITHUB_REPOSITORY and SITE_URL. Run by .github/workflows/deploy-drift.yml.
import { execFile } from "node:child_process";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { isTurnedAway } from "./check-live.mjs";

export const DEPLOY_JOB = "deploy";
export const DEPLOY_STEP = "Deploy to Cloudflare";
export const LIVE_CHECK_STEP = "Check the live site serves this commit";

const run = promisify(execFile);
const ghCli = async (args) => (await run("gh", args, { timeout: 60_000, maxBuffer: 8 * 1024 * 1024 })).stdout.trim();

async function deployRuns(repo, query, gh) {
  const { workflow_runs: runs } = JSON.parse(
    await gh(["api", `repos/${repo}/actions/workflows/deploy.yml/runs?branch=main&${query}`]),
  );
  return runs.filter((r) => r.event !== "pull_request");
}

async function passed(repo, run, stepName, gh) {
  const { jobs } = JSON.parse(await gh(["api", `repos/${repo}/actions/runs/${run.id}/jobs`]));
  const step = jobs.find((j) => j.name === DEPLOY_JOB)?.steps?.find((s) => s.name === stepName);
  return step?.conclusion === "success";
}

// A green run is not enough: with the Cloudflare secrets unset the run is green and nothing
// was deployed. The live-check step itself must have passed.
export async function wasPublished(repo, sha, gh = ghCli) {
  for (const r of await deployRuns(repo, `head_sha=${sha}&status=success&per_page=20`, gh)) {
    if (await passed(repo, r, LIVE_CHECK_STEP, gh)) return true;
  }
  return false;
}

// The commit of the run that deployed last, or null. Re-running an old run publishes its
// old commit again and restarts run_started_at, though the run keeps its place in the list.
export async function lastDeployed(repo, gh = ghCli) {
  const runs = await deployRuns(repo, "status=completed&per_page=50", gh);
  runs.sort((a, b) => String(b.run_started_at).localeCompare(String(a.run_started_at)));
  for (const r of runs) {
    if (await passed(repo, r, DEPLOY_STEP, gh)) return r.head_sha;
  }
  return null;
}

export async function drift({ repo, site }, { fetchImpl = fetch, gh = ghCli, log = console.log } = {}) {
  const sha = await gh(["api", `repos/${repo}/commits/main`, "--jq", ".sha"]);
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error("Could not read the head of main.");
  const head = sha.slice(0, 7);

  const res = await fetchImpl(site, {
    redirect: "manual",
    headers: { "Cache-Control": "no-cache" },
    signal: AbortSignal.timeout(30_000),
  });
  const live = res.headers.get("x-build");

  let behind;
  if (isTurnedAway(res)) {
    log(`main ${head}, live unknown: Cloudflare challenged this machine.`);
    if (!(await wasPublished(repo, sha, gh))) {
      behind = `No deploy of main ${head} has passed its live check`;
    } else if ((await lastDeployed(repo, gh)) !== sha) {
      behind = `The last deploy was not of main ${head}`;
    } else {
      log(`A deploy of ${head} passed its live check and nothing was deployed after it, leaving it.`);
      return "published";
    }
  } else {
    log(`main ${head}, live ${live ?? "none"} (HTTP ${res.status})`);
    if (live === head) {
      log("Live site is current.");
      return "current";
    }
    behind = `Live ${live ?? "none"} is behind main ${head}`;
  }

  for (const status of ["queued", "in_progress", "pending"]) {
    const n = await gh(["run", "list", "--repo", repo, "--workflow", "deploy.yml", "--branch", "main", "--status", status, "--json", "databaseId", "--jq", "length"]);
    if (Number(n) > 0) {
      log("A deploy is already queued or running, leaving it.");
      return "busy";
    }
  }
  log(`::warning::${behind}: starting a deploy.`);
  await gh(["workflow", "run", "deploy.yml", "--repo", repo, "--ref", "main"]);
  return "started";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { GITHUB_REPOSITORY: repo, SITE_URL: site } = process.env;
  if (!repo || !site) {
    console.error("GITHUB_REPOSITORY and SITE_URL must be set.");
    process.exit(2);
  }
  await drift({ repo, site });
}
