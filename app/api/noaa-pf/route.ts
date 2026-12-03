// NOAA Atlas 14 rainfall frequency estimates for one point, for places in the United States.
// GET /openidf/api/noaa-pf?lat=<lat>&lon=<lon>. The point is checked and rounded to 0.01 degree
// before it reaches NOAA or the cache key, so the key is fixed and nobody can make the app fetch
// an arbitrary address. NOAA's answers change only with a new atlas version, so a copy is kept
// for 30 days (7 days for "no estimate here"). A failure is answered as a failure, never as data.
import { parsePfds, pfdsPoint, pfdsUrl, type NoaaPf, type NoaaPfAnswer } from "@/lib/noaa/pf";

const USER_AGENT = "openidf/0.1 (open source rainfall IDF tool)";
const KEEP_S = 30 * 86400;
const KEEP_NONE_S = 7 * 86400;

type EdgeCache = { match(req: Request): Promise<Response | undefined>; put(req: Request, res: Response): Promise<void> };

function edge(): EdgeCache | null {
  const c = (globalThis as unknown as { caches?: { default?: EdgeCache } }).caches;
  return c?.default ?? null;
}

function json(body: unknown, status: number, maxAge: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": maxAge > 0 ? `public, max-age=${Math.min(maxAge, 86400)}, s-maxage=${maxAge}` : "no-store",
    },
  });
}

export async function GET(req: Request): Promise<Response> {
  const sp = new URL(req.url).searchParams;
  const p = pfdsPoint(Number(sp.get("lat")), Number(sp.get("lon")));
  if (!p || !sp.get("lat") || !sp.get("lon")) return json({ error: "Give lat and lon in decimal degrees, for a point NOAA Atlas 14 could cover." }, 400, 0);

  const key = new Request(`https://cache.openidf.internal/noaa-pf/v1/${p.lat.toFixed(2)},${p.lon.toFixed(2)}`);
  const cache = edge();
  if (cache) {
    try {
      const hit = await cache.match(key);
      if (hit) return hit;
    } catch {
      // A cache miss or error only means NOAA is asked.
    }
  }

  let text: string;
  try {
    const res = await fetch(pfdsUrl(p), { headers: { "User-Agent": USER_AGENT, Accept: "text/plain, */*" }, signal: AbortSignal.timeout(12_000), cache: "no-store" });
    if (!res.ok) return json({ error: `NOAA answered ${res.status}.` }, 502, 0);
    text = await res.text();
  } catch (e) {
    return json({ error: `NOAA did not answer (${e instanceof Error ? e.message : "no reason given"}).` }, 502, 0);
  }

  let point: NoaaPf;
  try {
    point = parsePfds(text, p.lat, p.lon);
  } catch (e) {
    return json({ error: `NOAA's answer could not be read: ${e instanceof Error ? e.message : "unknown shape"}.` }, 502, 0);
  }

  const body: NoaaPfAnswer = {
    point,
    source: {
      name: "NOAA Atlas 14, Precipitation Frequency Data Server",
      agency: "NOAA National Weather Service, Hydrometeorological Design Studies Center",
      url: "https://hdsc.nws.noaa.gov/pfds/",
    },
    fetchedAt: new Date().toISOString(),
  };
  const out = json(body, 200, point.covered ? KEEP_S : KEEP_NONE_S);
  if (cache) {
    try {
      await cache.put(key, out.clone());
    } catch {
      // Not kept this time: the next visitor asks NOAA again.
    }
  }
  return out;
}
