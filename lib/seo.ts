// Per-page share and search metadata. Each page gives its own title, description and canonical
// address, so a shared link and a search result say what that page is, not what the site is.
import type { Metadata } from "next";
import { BASE_PATH } from "./base.ts";

const SITE_ORIGIN = process.env.NEXT_PUBLIC_SITE_ORIGIN ?? "https://mivehchi.app";

/** `path` is the page's address inside the app ("/about", "/station/1108446"), without the base path. */
export function pageMeta(o: { title: string; description: string; path: string }): Metadata {
  const image = { url: "/opengraph-image", width: 1200, height: 630, alt: "OpenIDF: rainfall intensity-duration-frequency curves and design storms for Canada" };
  // The home page is served without a trailing slash (the slash form redirects), so its address is the base path itself.
  const addr = o.path === "/" ? `${SITE_ORIGIN}${BASE_PATH}` : o.path;
  const full = `${o.title} | OpenIDF`;
  return {
    title: o.title,
    description: o.description,
    alternates: { canonical: addr },
    openGraph: { type: "website", siteName: "OpenIDF", title: full, description: o.description, url: addr, locale: "en_CA", images: [image] },
    twitter: { card: "summary_large_image", title: full, description: o.description, images: [image.url] },
  };
}
