"use client";

// Find a place (/find). State lives in the address: ?at=<lat>,<lon>&r=<km>. Shows the nearest
// ECCC stations and, as a separate section, the GHD zone picker for Metro Vancouver.

import { useMemo, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LocateFixed, Search } from "lucide-react";
import { Block, Gap, PageHead, endSentence } from "@/components/ui";
import { ZoneCaveat } from "@/components/Disclosure";
import { Segmented } from "@/components/shell/Segmented";
import { MapBox } from "@/components/idf/MapBox";
import { NoaaPoint, noaaShown, useNoaaPoint } from "@/components/idf/NoaaPoint";
import { useIdfIndex } from "@/components/useIdf";
import { useSetParams } from "@/components/useQuery";
import { formatAt, parseAt } from "@/lib/geo";
import { DEFAULT_RADIUS_KM, directionOf, FAR_KM, farNearest, nearest, parsePlaceText, radiusNote, RADII_KM, searchStations, type Near } from "@/lib/idf/near";
import { inNoaaGap } from "@/lib/noaa/pf";
import { enterMessage, looksLikeName, noStationMessage, PLACE_HINT } from "@/lib/idf/map-points";
import type { IdfStationSummary } from "@/lib/idf/types";
import { Details } from "@/components/Disclosure";
import { titleCase } from "@/lib/share/format";
import { ZONES } from "@/lib/ghd/ghd-idf";
import { stormwatchIdfUrl } from "@/lib/suite";

// The map library is the biggest script on the site. It loads in its own file, after the page
// renders, into a box that already has the map's final size, so nothing moves when it arrives.
// If the download fails, only the map box degrades; search and the station list keep working.
function MapFailed() {
  return (
    <MapBox>
      <p className="oi-aside absolute inset-0 grid place-items-center px-4 text-center" role="status">
        The map did not load. Search by station name or coordinates still works. Reload the page to try the map again.
      </p>
    </MapBox>
  );
}

const SiteMap = dynamic(() => import("@/components/idf/SiteMap").then((m) => m.SiteMap).catch(() => MapFailed), {
  ssr: false,
  loading: () => (
    <MapBox>
      <p className="oi-aside absolute inset-0 grid place-items-center" role="status">
        Loading the map...
      </p>
    </MapBox>
  ),
});

/** Public city centres, approximate, only so a visitor can try the tool with one click. */
const EXAMPLES: { name: string; lat: number; lon: number }[] = [
  { name: "Vancouver", lat: 49.2827, lon: -123.1207 },
  { name: "Calgary", lat: 51.0447, lon: -114.0719 },
  { name: "Halifax", lat: 44.6488, lon: -63.5752 },
  { name: "Chicago", lat: 41.8781, lon: -87.6298 },
];

/** No pins: the map keeps to the place when every ECCC station is far away. */
const NO_PINS: Near[] = [];
const NO_STATIONS: IdfStationSummary[] = [];

/** The station list, folded away when even the closest station is too far to be called near. */
function FarFold({ far, children }: { far: boolean; children: ReactNode }) {
  if (!far) return <>{children}</>;
  return (
    <Details summary="Show the 3 closest Canadian stations anyway" className="mt-2">
      {children}
    </Details>
  );
}

export function FindPlace() {
  const sp = useSearchParams();
  const set = useSetParams();
  const router = useRouter();
  const at = parseAt(sp.get("at"));
  const atBad = !!sp.get("at") && !at;
  const rParam = Number(sp.get("r"));
  const radius = (RADII_KM as readonly number[]).includes(rParam) ? rParam : DEFAULT_RADIUS_KM;
  const { load, retry } = useIdfIndex();
  const [draft, setDraft] = useState<string | null>(null);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);
  // The one row of the list that shows its three ways on. The closest until another is pressed.
  const [openId, setOpenId] = useState<string | null>(null);

  const near = useMemo(() => (load.state === "ok" && at ? nearest(load.value.stations, at.lat, at.lon, radius, 10) : []), [load, at, radius]);
  const site = useMemo(() => (at ? { lat: at.lat, lon: at.lon } : null), [at]);
  // NOAA Atlas 14 for places in the United States, where no ECCC station describes the rain.
  const noaa = useNoaaPoint(site);
  const noaaCovered = noaa.load.state === "ok" && noaa.load.value.point.covered;
  // Every ECCC station is over FAR_KM away (a place in the United States, say): none is "nearest".
  const far = farNearest(near);
  const shortList = radiusNote(near, radius);
  const atText = at ? formatAt(at.lat, at.lon) : "";
  const shown = draft ?? atText;
  const qs = at ? `at=${formatAt(at.lat, at.lon)}` : "";

  const typed = draft !== null ? parsePlaceText(draft) : null;
  const matches = useMemo(
    () => (typed && typed.kind === "name" && typed.query.length >= 2 && load.state === "ok" ? searchStations(load.value.stations, typed.query, 8) : []),
    [typed, load],
  );
  const noMatch = typed?.kind === "name" && looksLikeName(typed.query) && load.state === "ok" && matches.length === 0 ? noStationMessage(typed.query) : null;
  const message = atBad ? "That location in the address could not be read. Type it again as latitude, longitude." : (geoMsg ?? noMatch);

  /** Every way of picking a place ends here, so old words in the box do not outlive the choice. */
  function goTo(lat: number, lon: number, digits?: number) {
    setDraft(null);
    setGeoMsg(null);
    const next = formatAt(lat, lon, digits);
    if (next !== sp.get("at")) set({ at: next });
  }

  const stationHref = (id: string) => `/station/${encodeURIComponent(id)}${qs ? `?${qs}` : ""}`;

  function apply(value: string) {
    const p = parsePlaceText(value);
    if (p.kind === "name") {
      // Enter opens the first match. A name with none is already answered under the box as it is typed.
      if (matches.length > 0) router.push(stationHref(matches[0].id));
      else setGeoMsg(enterMessage(p.query, matches.length));
      return;
    }
    goTo(p.lat, p.lon);
  }

  function locate() {
    if (!navigator.geolocation) {
      setGeoMsg("This browser cannot share a location. Click the map or type coordinates instead.");
      return;
    }
    setGeoMsg("Asking your device for its location. Nothing is sent to this site.");
    navigator.geolocation.getCurrentPosition(
      (pos) => goTo(pos.coords.latitude, pos.coords.longitude, 4),
      () => setGeoMsg("The location was not shared. Click the map or type coordinates instead."),
      { timeout: 10000 },
    );
  }

  return (
    <div className="oi-page">
      <PageHead title="Place" lede="Search a station, or click the map." />

      <section aria-label="Your place" className="mt-5">
        <form
          className="oi-controls !items-center"
          onSubmit={(e) => {
            e.preventDefault();
            apply(shown);
          }}
        >
          <div className="oi-search">
            <Search size={16} aria-hidden />
            <label htmlFor="at" className="sr-only">
              Station name or lat, lon
            </label>
            <input
              id="at"
              inputMode="text"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="search"
              autoComplete="off"
              placeholder="Hope, or 49.28, -123.12"
              value={shown}
              onChange={(e) => {
                setDraft(e.target.value);
                setGeoMsg(null);
              }}
              aria-invalid={atBad || undefined}
            />
            <button type="submit" className="oi-btn oi-btn-primary">
              Search
            </button>
          </div>
          <button type="button" className="oi-btn oi-btn-round" onClick={locate}>
            <LocateFixed size={16} aria-hidden /> Use my location
          </button>
          <div className="oi-radius">
            <span className="sr-only" id="radius-l">
              Radius
            </span>
            <Segmented name="radius" label="Search radius in kilometres" value={String(radius)} options={RADII_KM.map((r) => ({ value: String(r), label: `${r} km` }))} onChange={(v) => set({ r: v === String(DEFAULT_RADIUS_KM) ? null : v })} />
          </div>
        </form>
        {matches.length > 0 && (
          <ul className="mt-2" aria-label="Stations that match">
            {matches.map((m) => (
              <li key={m.id}>
                <Link className="oi-link oi-standalone-link" href={stationHref(m.id)}>
                  {titleCase(m.name)} ({m.prov}) <span className="tnum text-muted">{m.id}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {message && (
          <p className="oi-aside mt-2" role="status">
            {message}
          </p>
        )}
        {(!at || noMatch) && (
          <p className="oi-aside mt-2">
            Try:{" "}
            {EXAMPLES.map((x) => (
              <button key={x.name} type="button" className="oi-link-btn" onClick={() => goTo(x.lat, x.lon)}>
                {x.name}
              </button>
            ))}
          </p>
        )}
      </section>

      {site && noaaShown(noaa.load, site) && <NoaaPoint load={noaa.load} retry={noaa.retry} at={site} />}

      <div className="oi-find">
        <SiteMap site={site} stations={load.state === "ok" ? load.value.stations : NO_STATIONS} pins={far ? NO_PINS : near} radiusKm={radius} onSite={goTo} />

      <Block id="stations" title={far ? "Canadian (ECCC) stations" : "Nearest ECCC stations"} aside={load.state === "ok" ? `${load.value.stations.length} stations, version ${load.value.meta.version}` : undefined}>
        {load.state === "loading" && at && <p className="oi-aside">Loading the station list...</p>}
        {load.state === "error" && (
          <Gap action={{ label: "Try again", onClick: retry }}>
            The station list did not load: {endSentence(load.message)} OpenIDF reads it from Stormwatch, and shows nothing in its place.
          </Gap>
        )}
        {/* Also while loading, and in the server's first HTML (app/find/page.tsx), so it paints with the page. */}
        {load.state !== "error" && !at && <p className="oi-aside">{PLACE_HINT}</p>}
        {load.state === "ok" && at && near.length > 0 && (
          <>
            {far ? (
              <p className="text-sm">
                No ECCC station lies within {FAR_KM} km of this place. The closest, {titleCase(far.name)} ({far.prov}), is <span className="tnum">{far.distanceKm.toFixed(0)}</span> km {far.compass}. ECCC curves describe rain in Canada
                {noaaCovered ? "; for this place, NOAA Atlas 14 above is the source." : site && inNoaaGap(site.lat, site.lon) ? ", and NOAA Atlas 14 has no estimate here either." : "."}
              </p>
            ) : shortList && (
              <p className="oi-aside mb-2">
                {shortList}
                {noaaCovered && " For this place, NOAA Atlas 14 above is the local source."}
              </p>
            )}
            <FarFold far={!!far}>
            <ul className="oi-near" aria-label="Nearest IDF stations">
              {near.map((n) => {
                const open = n.id === (near.some((x) => x.id === openId) ? openId : near[0].id);
                return (
                  <li key={n.id} data-open={open ? "" : undefined}>
                    {/* The name opens its curves in one press; the rest of the row shows the other two ways on. */}
                    <div className="oi-near-row tnum">
                      <Link className="oi-near-name" href={`/station/${encodeURIComponent(n.id)}?${qs}`}>
                        {titleCase(n.name)} ({n.prov})
                      </Link>
                      <span className="oi-near-dist">
                        {n.distanceKm.toFixed(1)} km {directionOf(n) || "here"}
                      </span>
                      <button type="button" className="oi-near-more" aria-expanded={open} onClick={() => setOpenId(n.id)}>
                        <span className="sr-only">More for {titleCase(n.name)}: </span>
                        <span className="oi-near-meta">
                          {n.firstYear ?? "n/a"} to {n.lastYear ?? "n/a"}, {n.nYears ?? "n/a"} years, <span className="inline-block whitespace-nowrap">ID {n.id}</span>
                        </span>
                        <span className="oi-near-pub" data-missing={n.subHourly ? undefined : ""}>
                          5 to 30 min {n.subHourly ? "published" : "not published"}
                        </span>
                      </button>
                    </div>
                    {open && (
                      <div className="oi-near-links">
                        <Link className="oi-btn oi-btn-primary" href={`/station/${encodeURIComponent(n.id)}?${qs}`}>
                          Curves
                        </Link>
                        <Link className="oi-btn" href={`/compare?station=${encodeURIComponent(n.id)}&${qs}`}>
                          Compare
                        </Link>
                        <Link className="oi-btn" href={`/design-storm?station=${encodeURIComponent(n.id)}&${qs}`}>
                          Storm
                        </Link>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="oi-aside mt-2">Distances are approximate: ECCC rounds station coordinates to the minute (about 1 to 2 km). Direction is from your place.</p>
            </FarFold>
          </>
        )}
        {at && (
          <p className="mt-2 text-sm">
            <a className="oi-link-btn" href={stormwatchIdfUrl({ lat: at.lat, lon: at.lon, station: near[0]?.id ?? null })}>
              Open this place in Stormwatch
            </a>
          </p>
        )}
      </Block>
      </div>

      <Block id="metro" title="Metro Vancouver">
        <p className="text-sm">Six rainfall zones (GHD 2025). Pick yours from the report&apos;s map.</p>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="GHD rainfall zones">
          {ZONES.map((z) => (
            <Link key={z} className="oi-btn" href={`/metro-vancouver?zone=${z}${qs ? `&${qs}` : ""}`}>
              Zone {z}
            </Link>
          ))}
        </div>
        <ZoneCaveat />
      </Block>
    </div>
  );
}
