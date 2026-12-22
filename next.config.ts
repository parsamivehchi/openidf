import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import type { NextConfig } from "next";
import { MOVED } from "./lib/home/moved.ts";

// Mounted under a path on its host (https://mivehchi.app/openidf), like Stormwatch. Next prefixes
// pages, links and its own assets with basePath, but NOT client fetch() calls or files in public/:
// those go through lib/base.ts, which reads the same value.
const basePath = process.env.OPENIDF_BASE_PATH ?? "/openidf";

// Short commit id on every response so a stale deploy is visible to curl.
const buildSha = (() => {
  if (process.env.BUILD_SHA) return process.env.BUILD_SHA.slice(0, 7);
  try {
    return execFileSync("git", ["rev-parse", "--short", "HEAD"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "dev";
  }
})();

const version = (JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version: string }).version;

// The IDF data is Stormwatch's, read from the same host in production (/stormwatch/data/idf/v3-40).
// The live host sends no CORS headers, so a local build cannot read it directly. Set IDF_DATA_ORIGIN
// (for example https://mivehchi.app) when running `next dev` or `next build` on your own machine and
// this config proxies the files through the local server. The deploy build never sets it.
const dataOrigin = process.env.IDF_DATA_ORIGIN;
const proxyPath = "/_stormwatch-data";

const nextConfig: NextConfig = {
  basePath,
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
    NEXT_PUBLIC_BUILD: buildSha,
    NEXT_PUBLIC_VERSION: version,
    ...(dataOrigin ? { NEXT_PUBLIC_IDF_DATA_BASE: `${basePath}${proxyPath}` } : {}),
    // Local builds can also point the cross-app links at the live Stormwatch.
    ...(dataOrigin ? { NEXT_PUBLIC_STORMWATCH_BASE: `${dataOrigin}/stormwatch` } : {}),
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return MOVED;
  },
  async rewrites() {
    if (!dataOrigin) return [];
    return [{ source: `${proxyPath}/:path*`, destination: `${dataOrigin}/stormwatch/data/idf/v3-40/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "x-build", value: buildSha },
        ],
      },
    ];
  },
};

export default nextConfig;
