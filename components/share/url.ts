import { BASE_PATH } from "@/lib/base";
import { pageUrl } from "@/lib/share/format";

const SITE_ORIGIN = process.env.NEXT_PUBLIC_SITE_ORIGIN ?? "https://mivehchi.app";

/** The public address of the page on screen now, state in the query. Read at the moment of sharing, not at render. */
export function currentPageUrl(): string {
  if (typeof window === "undefined") return `${SITE_ORIGIN}${BASE_PATH}`;
  const path = window.location.pathname;
  const rel = BASE_PATH && path.startsWith(BASE_PATH) ? path.slice(BASE_PATH.length) || "/" : path;
  const q: Record<string, string> = {};
  new URLSearchParams(window.location.search).forEach((v, k) => {
    q[k] = v;
  });
  return pageUrl(SITE_ORIGIN, BASE_PATH, rel, q);
}
