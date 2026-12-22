// Confirms the live site serves a given commit on several routes: each must answer 200 and
// carry an x-build header equal to the expected short commit id. Retries while the deploy
// settles. On failure it prints a rollback line for the version that served before.
// Usage: node scripts/check-live.mjs <base-url> <short-sha> <worker-name>
import { execFile } from "node:child_process";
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

async function checkRoute(base, path, want) {
  try {
    const res = await fetch(base + path, {
      redirect: "manual",
      headers: { "Cache-Control": "no-cache" },
      signal: AbortSignal.timeout(20_000),
    });
    const got = res.headers.get("x-build");
    return { path, status: res.status, got, ok: res.status === 200 && got === want };
  } catch (e) {
    return { path, status: 0, got: null, ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

async function main() {
  const [base, want, worker] = process.argv.slice(2);
  if (!base || !want || !worker) {
    console.error("usage: node scripts/check-live.mjs <base-url> <short-sha> <worker-name>");
    process.exit(2);
  }
  for (let attempt = 1; attempt <= 12; attempt++) {
    const results = await Promise.all(ROUTES.map((p) => checkRoute(base, p, want)));
    console.log(
      `attempt ${attempt} (want ${want}): ` +
        results.map((r) => `${r.path || "/"} HTTP ${r.status} build ${r.got ?? "none"}${r.error ? ` (${r.error})` : ""}`).join("; "),
    );
    if (results.every((r) => r.ok)) {
      console.log(`All ${results.length} routes serve ${want}.`);
      return;
    }
    if (attempt < 12) await new Promise((r) => setTimeout(r, 10_000));
  }
  console.error(`The live site is not serving commit ${want} with HTTP 200 on every route.`);
  console.error(rollbackLine(await listDeployments(worker), worker));
  process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
