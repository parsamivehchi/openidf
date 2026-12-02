"use client";

// Home page: find a place. State lives in the address: ?at=<lat>,<lon>&r=<km>. Shows the nearest
// ECCC stations and, as a separate section, the GHD zone picker for Metro Vancouver.

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { LocateFixed } from "lucide-react";
import { Block, Gap, endSentence } from "@/components/ui";
import { Segmented } from "@/components/shell/Segmented";
import { SiteMap } from "@/components/idf/SiteMap";
import { useIdfIndex } from "@/components/useIdf";
import { useSetParams } from "@/components/useQuery";
import { formatAt, parseAt } from "@/lib/geo";
import { DEFAULT_RADIUS_KM, nearest, RADII_KM } from "@/lib/idf/near";
import { ZONES } from "@/lib/ghd/ghd-idf";
import { NOT_DESIGN_VALUE, stormwatchIdfUrl } from "@/lib/suite";

/** Public city centres, approximate, only so a visitor can try the tool with one click. */
const EXAMPLES: { name: string; lat: number; lon: number }[] = [
  { name: "Vancouver", lat: 49.2827, lon: -123.1207 },
  { name: "Calgary", lat: 51.0447, lon: -114.0719 },
  { name: "Halifax", lat: 44.6488, lon: -63.5752 },
];

export function FindPlace() {
  const sp = useSearchParams();
  const set = useSetParams();
  const at = parseAt(sp.get("at"));
  const atBad = !!sp.get("at") && !at;
  const rParam = Number(sp.get("r"));
  const radius = (RADII_KM as readonly number[]).includes(rParam) ? rParam : DEFAULT_RADIUS_KM;
  const { load, retry } = useIdfIndex();
  const [draft, setDraft] = useState<string | null>(null);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);

  const near = useMemo(() => (load.state === "ok" && at ? nearest(load.value.stations, at.lat, at.lon, radius, 10) : []), [load, at, radius]);
  const site = useMemo(() => (at ? { lat: at.lat, lon: at.lon } : null), [at]);
  const atText = at ? formatAt(at.lat, at.lon) : "";
  const shown = draft ?? atText;
  const qs = at ? `at=${formatAt(at.lat, at.lon)}` : "";

  function apply(value: string) {
    const p = parseAt(value);
    if (!p) {
      setGeoMsg("Type latitude and longitude as two numbers with a comma, for example 49.2827,-123.1207.");
      return;
    }
    setGeoMsg(null);
    setDraft(null);
    set({ at: formatAt(p.lat, p.lon) });
  }

  function locate() {
    if (!navigator.geolocation) {
      setGeoMsg("This browser cannot share a location. Click the map or type coordinates instead.");
      return;
    }
    setGeoMsg("Asking your device for its location. Nothing is sent to this site.");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoMsg(null);
        set({ at: formatAt(pos.coords.latitude, pos.coords.longitude, 4) });
      },
      () => setGeoMsg("The location was not shared. Click the map or type coordinates instead."),
      { timeout: 10000 },
    );
  }

  return (
    <div className="oi-page">
      <h1 className="oi-h1">Find a place</h1>
      <p className="oi-lede">
        Click the map or type a location to see the nearest official rainfall intensity-duration-frequency (IDF) stations from Environment and Climate Change Canada. In Metro Vancouver you can also use the 2025 regional curves.
      </p>
      <p className="oi-notdesign">{NOT_DESIGN_VALUE}</p>

      <Block id="place" title="Your place">
        <form
          className="oi-controls"
          onSubmit={(e) => {
            e.preventDefault();
            apply(shown);
          }}
        >
          <div>
            <label htmlFor="at" className="oi-label">
              Latitude, longitude
            </label>
            <input
              id="at"
              className="oi-field tnum w-64 max-w-full"
              inputMode="decimal"
              autoComplete="off"
              placeholder="49.2827,-123.1207"
              value={shown}
              onChange={(e) => setDraft(e.target.value)}
              aria-invalid={atBad || undefined}
            />
          </div>
          <button type="submit" className="oi-btn oi-btn-primary">
            Show stations
          </button>
          <button type="button" className="oi-btn" onClick={locate}>
            <LocateFixed size={15} aria-hidden /> Use my location
          </button>
          <div>
            <span className="oi-label" id="radius-l">
              Search radius
            </span>
            <Segmented name="radius" label="Search radius in kilometres" value={String(radius)} options={RADII_KM.map((r) => ({ value: String(r), label: `${r} km` }))} onChange={(v) => set({ r: v === String(DEFAULT_RADIUS_KM) ? null : v })} />
          </div>
        </form>
        <p className="oi-aside mt-2" role="status">
          {atBad ? "That location in the address could not be read. Type it again as latitude,longitude." : geoMsg ?? "Or try: "}
          {!atBad && !geoMsg &&
            EXAMPLES.map((x, i) => (
              <span key={x.name}>
                {i > 0 && ", "}
                <button type="button" className="oi-link" onClick={() => set({ at: formatAt(x.lat, x.lon) })}>
                  {x.name}
                </button>
              </span>
            ))}
        </p>
        <div className="mt-4">
          <SiteMap site={site} pins={near} radiusKm={radius} onSite={(lat, lon) => set({ at: formatAt(lat, lon) })} />
        </div>
      </Block>

      <Block id="stations" title="Nearest ECCC stations" aside={load.state === "ok" ? `${load.value.stations.length} stations, version ${load.value.meta.version}` : undefined}>
        {load.state === "loading" && <p className="oi-aside">Loading the station list...</p>}
        {load.state === "error" && (
          <Gap action={{ label: "Try again", onClick: retry }}>
            The station list did not load: {endSentence(load.message)} OpenIDF reads it from Stormwatch, and shows nothing in its place.
          </Gap>
        )}
        {load.state === "ok" && !at && <p className="oi-aside">Pick a place above and the nearest stations will be listed here.</p>}
        {load.state === "ok" && at && near.length > 0 && (
          <>
            {near.some((n) => n.outsideRadius) && <p className="oi-aside mb-2">No station lies inside {radius} km, so the three nearest are shown. They may not describe the rain at your place.</p>}
            <div className="oi-scroll" tabIndex={0} role="region" aria-label="Nearest IDF stations">
              <table className="oi-table tnum">
                <thead>
                  <tr>
                    <th scope="col">Station</th>
                    <th scope="col">ID</th>
                    <th scope="col">Distance (km)</th>
                    <th scope="col" className="oi-left">
                      Direction
                    </th>
                    <th scope="col">Record</th>
                    <th scope="col">Years</th>
                    <th scope="col" className="oi-left">
                      5 to 30 min
                    </th>
                    <th scope="col" className="oi-left">
                      Open
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {near.map((n) => (
                    <tr key={n.id}>
                      <th scope="row" className="!font-medium" style={{ fontFamily: "var(--font-sans)" }}>
                        {n.name} <span className="text-muted">({n.prov})</span>
                      </th>
                      <td>{n.id}</td>
                      <td>{n.distanceKm.toFixed(1)}</td>
                      <td className="oi-left">{n.compass}</td>
                      <td>{n.firstYear ?? "n/a"} to {n.lastYear ?? "n/a"}</td>
                      <td>{n.nYears ?? "n/a"}</td>
                      <td className="oi-left">{n.subHourly ? "published" : "not published"}</td>
                      <td className="oi-left">
                        <Link className="oi-link" href={`/station/${encodeURIComponent(n.id)}?${qs}`}>
                          Curves
                        </Link>{" "}
                        <Link className="oi-link" href={`/compare?station=${encodeURIComponent(n.id)}&${qs}`}>
                          Compare
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="oi-aside mt-2">Distances are approximate: ECCC gives station coordinates to the whole minute, about 1 to 2 km. Direction is from your place to the station.</p>
          </>
        )}
        {at && (
          <p className="mt-3 text-sm">
            <a className="oi-link" href={stormwatchIdfUrl({ lat: at.lat, lon: at.lon, station: near[0]?.id ?? null })}>
              Open this place in Stormwatch
            </a>{" "}
            for the annual maxima and the live storms.
          </p>
        )}
      </Block>

      <Block id="metro" title="Metro Vancouver (GHD 2025 regional curves)">
        <div className="oi-prose">
          <p>
            Metro Vancouver is covered by six rainfall zones from the 2025 GHD report. OpenIDF cannot tell you which zone a point is in: the zone boundaries are drawn on maps in the report and are not in the data files, so pick the zone from the report&apos;s map.
          </p>
        </div>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="GHD rainfall zones">
          {ZONES.map((z) => (
            <Link key={z} className="oi-btn" href={`/metro-vancouver?zone=${z}${qs ? `&${qs}` : ""}`}>
              Zone {z}
            </Link>
          ))}
        </div>
        <p className="oi-aside mt-2">
          To set a zone against a station, open a station above and choose Compare.
        </p>
      </Block>
    </div>
  );
}
