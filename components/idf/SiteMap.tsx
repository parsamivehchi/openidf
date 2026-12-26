"use client";

// Map for the place page: a dot for every ECCC station, click to set the place, larger markers for
// the nearest stations, and the search radius. Ported from Stormwatch components/idf/IdfMap.tsx (commit c62d9c9), trimmed to what
// this page needs. Same base map and the same worker file route.

import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import "@/components/map/map.css";
import type { FeatureCollection } from "geojson";
import { asset } from "@/lib/base";
import { basemapStyle, fillMissingDots, firstLabelLayerId } from "@/lib/basemaps";
import { useResolvedTheme } from "@/components/ThemeToggle";
import { directionOf, type Near } from "@/lib/idf/near";
import type { IdfStationSummary } from "@/lib/idf/types";
import { closestDot, DOT_RADIUS_STOPS, dotReachPx, placeOfClick, STATION_BOUNDS, stationDots, type DotProps } from "@/lib/idf/map-points";
import { MapBox } from "@/components/idf/MapBox";

let workerSet = false;

interface Props {
  site: { lat: number; lon: number } | null;
  /** Every station in the list the page already holds, one small dot each. */
  stations: readonly IdfStationSummary[];
  pins: Near[];
  radiusKm: number;
  onSite: (lat: number, lon: number) => void;
}

const SRC_STATIONS = "idf-stations";
const SRC_PINS = "idf-pins";
const SRC_SITE = "idf-site";
const SRC_RADIUS = "idf-radius";

function circle(lat: number, lon: number, km: number): GeoJSON.Polygon {
  const pts: [number, number][] = [];
  const dLat = km / 111.32;
  const dLon = km / (111.32 * Math.max(0.05, Math.cos((lat * Math.PI) / 180)));
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * 2 * Math.PI;
    pts.push([lon + dLon * Math.sin(a), lat + dLat * Math.cos(a)]);
  }
  return { type: "Polygon", coordinates: [pts] };
}

function boundsFor(lat: number, lon: number, km: number): [number, number, number, number] {
  const dLat = km / 111.32;
  const dLon = km / (111.32 * Math.max(0.05, Math.cos((lat * Math.PI) / 180)));
  return [lon - dLon, lat - dLat, lon + dLon, lat + dLat];
}

/** Room round the whole-country view. On a narrow map the scale and credit lines would sit on the East Coast. */
const overviewPadding = (width: number) => ({ top: 16, bottom: width < 600 ? 72 : 28, left: 16, right: 16 });

const pinsData = (pins: Near[]): FeatureCollection => ({
  type: "FeatureCollection",
  features: pins.map((c) => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: [c.lon, c.lat] },
    properties: { text: `${c.name} (${c.id}): about ${c.distanceKm.toFixed(0)} km${directionOf(c) && ` ${directionOf(c)}`}` },
  })),
});
const siteData = (site: Props["site"]): FeatureCollection => ({
  type: "FeatureCollection",
  features: site ? [{ type: "Feature", geometry: { type: "Point", coordinates: [site.lon, site.lat] }, properties: {} }] : [],
});
const radiusData = (site: Props["site"], km: number): FeatureCollection => ({
  type: "FeatureCollection",
  features: site ? [{ type: "Feature", geometry: circle(site.lat, site.lon, km), properties: {} }] : [],
});

function addLayers(map: maplibregl.Map, p: Props) {
  if (!map.getSource(SRC_STATIONS)) map.addSource(SRC_STATIONS, { type: "geojson", data: stationDots(p.stations) });
  if (!map.getLayer("stations")) {
    // Under the place names, so cities stay readable among the dots.
    map.addLayer(
      {
        id: "stations",
        type: "circle",
        source: SRC_STATIONS,
        paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], ...DOT_RADIUS_STOPS.flat()] as maplibregl.ExpressionSpecification, "circle-color": "#7C5CFF" },
      },
      firstLabelLayerId(map.getStyle().layers),
    );
  }
  if (!map.getSource(SRC_RADIUS)) map.addSource(SRC_RADIUS, { type: "geojson", data: radiusData(p.site, p.radiusKm) });
  if (!map.getSource(SRC_PINS)) map.addSource(SRC_PINS, { type: "geojson", data: pinsData(p.pins) });
  if (!map.getSource(SRC_SITE)) map.addSource(SRC_SITE, { type: "geojson", data: siteData(p.site) });
  if (!map.getLayer("radius-fill")) {
    map.addLayer({ id: "radius-fill", type: "fill", source: SRC_RADIUS, paint: { "fill-color": "#0b6bcb", "fill-opacity": 0.06 } });
    map.addLayer({ id: "radius-line", type: "line", source: SRC_RADIUS, paint: { "line-color": "#0b6bcb", "line-width": 1.5, "line-dasharray": [3, 2] } });
  }
  if (!map.getLayer("pins")) {
    map.addLayer({
      id: "pins",
      type: "circle",
      source: SRC_PINS,
      paint: { "circle-radius": 6, "circle-color": "#7C5CFF", "circle-stroke-color": "rgba(10,16,24,0.7)", "circle-stroke-width": 1.2 },
    });
  }
  if (!map.getLayer("site-halo")) {
    map.addLayer({ id: "site-halo", type: "circle", source: SRC_SITE, paint: { "circle-radius": 13, "circle-color": "#e52713", "circle-opacity": 0.2 } });
    map.addLayer({ id: "site-dot", type: "circle", source: SRC_SITE, paint: { "circle-radius": 6, "circle-color": "#e52713", "circle-stroke-color": "#ffffff", "circle-stroke-width": 2.5 } });
  }
}

/** The station dot under a click or tap, if there is one. */
function dotAt(map: maplibregl.Map, at: { x: number; y: number }): DotProps | null {
  if (!map.getLayer("stations")) return null;
  const r = dotReachPx(window.matchMedia("(pointer: coarse)").matches, map.getZoom());
  // The square only narrows the search; closestDot holds the pick to a circle of the same reach.
  const hits = map.queryRenderedFeatures(
    [
      [at.x - r, at.y - r],
      [at.x + r, at.y + r],
    ],
    { layers: ["stations"] },
  );
  return closestDot(at, hits.map((h) => h.properties as DotProps), (d) => map.project([d.lon, d.lat]), r);
}

function setData(map: maplibregl.Map, id: string, data: FeatureCollection) {
  (map.getSource(id) as maplibregl.GeoJSONSource | undefined)?.setData(data);
}

export function SiteMap(props: Props) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const latest = useRef(props);
  const theme = useResolvedTheme();
  const themeFor = useRef(theme);
  const fromClick = useRef(false);
  const popup = useRef<maplibregl.Popup | null>(null);

  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    if (!box.current) return;
    if (!workerSet) {
      maplibregl.setWorkerUrl(asset("/maplibre/maplibre-gl-worker.mjs"));
      workerSet = true;
    }
    let cancelled = false;
    let map: maplibregl.Map | null = null;
    void basemapStyle("map", themeFor.current).then((style) => {
      if (cancelled || !box.current) return;
      const first = latest.current;
      map = new maplibregl.Map({
        container: box.current,
        style,
        ...(first.site
          ? { bounds: boundsFor(first.site.lat, first.site.lon, first.radiusKm), fitBoundsOptions: { padding: 24, maxZoom: 13 } }
          : { bounds: STATION_BOUNDS, fitBoundsOptions: { padding: overviewPadding(box.current.clientWidth) } }),
        // Low enough for a phone to hold the whole width of Canada.
        minZoom: 1,
        maxZoom: 15,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        maxPitch: 0,
        attributionControl: { compact: true },
        cooperativeGestures: true,
      });
      const m = map;
      mapRef.current = m;
      fillMissingDots(m);
      m.touchZoomRotate.disableRotation();
      m.keyboard.disableRotation();
      m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
      m.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-right");
      m.on("style.load", () => addLayers(m, latest.current));
      m.on("click", (e) => {
        // The second half of a double click or double tap, and a press on a map still flying to the
        // first one, must not pick another place.
        if (e.originalEvent.detail > 1 || m.isMoving()) return;
        const hit = m.getLayer("pins") ? m.queryRenderedFeatures(e.point, { layers: ["pins"] })[0] : undefined;
        if (hit) {
          popup.current?.remove();
          popup.current = new maplibregl.Popup({ closeButton: false, offset: 10 })
            .setLngLat(e.lngLat)
            .setText(String((hit.properties as { text?: string } | null)?.text ?? ""))
            .addTo(m);
          return;
        }
        popup.current?.remove();
        // A dot is a search at that station, so the map flies to it. A bare click leaves the view alone.
        const dot = dotAt(m, e.point);
        fromClick.current = !dot;
        if (dot) {
          latest.current.onSite(dot.lat, dot.lon);
          return;
        }
        const place = placeOfClick(e.lngLat.lat, e.lngLat.lng);
        latest.current.onSite(place.lat, place.lon);
      });
      m.on("mousemove", (e) => {
        const over = m.getLayer("pins") ? m.queryRenderedFeatures(e.point, { layers: ["pins"] }).length > 0 : false;
        m.getCanvas().style.cursor = over || dotAt(m, e.point) ? "pointer" : "crosshair";
      });
    });
    return () => {
      cancelled = true;
      popup.current?.remove();
      map?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || themeFor.current === theme) return;
    themeFor.current = theme;
    void basemapStyle("map", theme).then((style) => {
      if (mapRef.current === map) map.setStyle(style, { diff: false });
    });
  }, [theme]);

  const { site, stations, pins, radiusKm } = props;
  const lat = site ? site.lat : null;
  const lon = site ? site.lon : null;

  // Before the style is ready there is nothing to update: style.load reads the latest list itself.
  useEffect(() => {
    const map = mapRef.current;
    if (map?.getSource(SRC_STATIONS)) setData(map, SRC_STATIONS, stationDots(stations));
  }, [stations]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      addLayers(map, latest.current);
      setData(map, SRC_PINS, pinsData(pins));
      setData(map, SRC_SITE, siteData(site));
      setData(map, SRC_RADIUS, radiusData(site, radiusKm));
    };
    if (map.getSource(SRC_PINS)) {
      apply();
      return;
    }
    map.once("style.load", apply);
    return () => {
      map.off("style.load", apply);
    };
  }, [site, pins, radiusKm]);

  const hadSite = useRef(!!site);
  useEffect(() => {
    const map = mapRef.current;
    if (lat === null || lon === null) {
      // Back to the address with no place: back to the view of every station.
      if (hadSite.current) map?.fitBounds(STATION_BOUNDS, { padding: overviewPadding(map.getContainer().clientWidth), duration: 400 });
      hadSite.current = false;
      return;
    }
    hadSite.current = true;
    if (fromClick.current) {
      fromClick.current = false;
      return;
    }
    map?.fitBounds(boundsFor(lat, lon, radiusKm), { padding: 24, duration: 400, maxZoom: 13 });
  }, [lat, lon, radiusKm]);

  return (
    <MapBox>
      {/* Inline position: maplibre-gl.css sets .maplibregl-map to position: relative outside any CSS
          layer, which beats Tailwind's layered "absolute inset-0" and leaves the map 0 px tall. */}
      <div ref={box} style={{ position: "absolute", inset: 0 }} role="application" aria-label="Map of ECCC IDF stations. Click a dot or any place to set your place, or search by name above." />
      <ul className="pointer-events-none absolute left-2 top-2 flex flex-col gap-0.5 rounded-[12px] bg-panel px-3 py-2 text-[13px] text-text shadow-[var(--sh-float)]">
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-2 w-2 rounded-full bg-[#7C5CFF]" />
          IDF station
        </li>
        {/* Only once there is one: the shorter key covers fewer stations on a phone. */}
        {props.site && (
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="inline-block h-2 w-2 rounded-full bg-[#e52713]" />
            Your place
          </li>
        )}
      </ul>
    </MapBox>
  );
}
