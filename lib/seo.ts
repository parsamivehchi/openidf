// Per-page share and search metadata. Each page gives its own title, description and canonical
// address, so a shared link and a search result say what that page is, not what the site is.
import type { Metadata } from "next";
import { BASE_PATH } from "./base.ts";

const SITE_ORIGIN = process.env.NEXT_PUBLIC_SITE_ORIGIN ?? "https://mivehchi.app";

/** `path` is the page's address inside the app ("/about", "/station/1108446"), without the base path. */
export function pageMeta(o: { title: string; description: string; path: string; /** Use the title as the whole browser title, without " | OpenIDF" (long station names). */ bare?: boolean; /** A query for the page picture (app/og/route.tsx), e.g. "p=metro&zone=2". Absent: the site picture. */ picture?: string }): Metadata {
  const image = {
    url: o.picture ? `/og?${o.picture}` : "/opengraph-image",
    width: 1200,
    height: 630,
    alt: o.picture ? `${o.title}: a summary picture of this page, with its source and the not-a-design-value line` : "OpenIDF: rainfall intensity-duration-frequency curves and design storms for Canada",
  };
  // The home page is served without a trailing slash (the slash form redirects), so its address is the base path itself.
  const addr = o.path === "/" ? `${SITE_ORIGIN}${BASE_PATH}` : o.path;
  // The preview's own address carries the page's choices (the same keys as the picture), so a shared link reopens the same view.
  const state = new URLSearchParams(o.picture ?? "");
  state.delete("p");
  state.delete("id");
  const ogUrl = state.size > 0 ? `${addr}?${state.toString()}` : addr;
  const full = o.path === "/" || o.bare ? o.title : `${o.title} | OpenIDF`;
  return {
    title: o.bare ? { absolute: o.title } : o.title,
    description: o.description,
    alternates: { canonical: addr },
    openGraph: { type: "website", siteName: "OpenIDF", title: full, description: o.description, url: ogUrl, locale: "en_CA", images: [image] },
    twitter: { card: "summary_large_image", title: full, description: o.description, images: [image.url] },
  };
}

/** The query string of a page's choices, only the keys the page reads, for the picture address. */
export function pictureQuery(kind: string, sp: Record<string, string | string[] | undefined>, keys: string[], extra: Record<string, string> = {}): string {
  const q = new URLSearchParams({ p: kind, ...extra });
  for (const k of keys) {
    const v = sp[k];
    const one = Array.isArray(v) ? v[0] : v;
    if (one) q.set(k, one);
  }
  return q.toString();
}
