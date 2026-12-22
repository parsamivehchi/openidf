// The place finder was the home page until 2026-12-21 and now lives at /find. Its state was in the
// address (?at=lat,lon and ?r=km), so an old shared link still names a place: send it, query and all,
// to the finder. The plain home address stays the home page.
// Not permanent: browsers keep a permanent redirect for good, and the home page may want these keys.
export const MOVED = ["at", "r"].map((key) => ({
  source: "/",
  has: [{ type: "query" as const, key }],
  destination: "/find",
  permanent: false,
}));
