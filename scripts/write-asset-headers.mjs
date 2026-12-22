// Writes the static-assets `_headers` file after `opennextjs-cloudflare build`.
//
// Files under /_next/static/ carry a content hash in their name, so they never change and can be
// cached for a year without revalidating. Workers static assets read `_headers` only from the ROOT
// of the assets folder, and OpenNext puts everything (including a `_headers` kept in public/) under
// a subfolder named after the base path, where it does nothing. So the file is written here,
// at the root, with the base path in every rule.
//
//   node scripts/write-asset-headers.mjs        run after the build, before the deploy
//
// Fails loudly when the build output is not where it should be, instead of shipping no header.

import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export const IMMUTABLE = "public,max-age=31536000,immutable";

export function headersFile(basePath) {
  const base = basePath === "/" ? "" : basePath.replace(/\/+$/, "");
  return `${base}/_next/static/*\n  Cache-Control: ${IMMUTABLE}\n`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const basePath = process.env.OPENIDF_BASE_PATH ?? "/openidf";
  const root = ".open-next/assets";
  const staticDir = join(root, basePath, "_next", "static");
  if (!existsSync(staticDir)) {
    console.error(`write-asset-headers: ${staticDir} not found. Run opennextjs-cloudflare build first.`);
    process.exit(1);
  }
  writeFileSync(join(root, "_headers"), headersFile(basePath));
  console.log(`write-asset-headers: wrote ${root}/_headers for ${basePath}/_next/static/*`);
}
