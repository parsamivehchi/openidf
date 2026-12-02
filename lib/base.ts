// Copied from Stormwatch lib/base.ts at commit c62d9c9 (parsamivehchi/stormwatch).
// One place that knows the app is mounted under a path (see basePath in next.config.ts).
// Next adds the prefix to pages and <Link>, but not to fetch() calls or files in public/.
// Every local URL the browser requests by hand goes through api() or asset().

export const BASE_PATH: string = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Local API URL for the browser: api("/api/example") -> "/openidf/api/example". */
export function api(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  return `${BASE_PATH}${path.startsWith("/") ? path : `/${path}`}`;
}

/** URL of a file in public/. */
export const asset = api;
