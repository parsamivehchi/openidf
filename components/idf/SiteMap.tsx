"use client";

// Map for the home page: click to set the place, markers for the nearest ECCC stations, and the
// search radius. Ported from Stormwatch components/idf/IdfMap.tsx (commit c62d9c9), trimmed to what
// this page needs. Same base map and the same worker file route.

import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import "@/components/map/map.css";
import type { FeatureCollection } from "geojson";
import { asset } from "@/lib/base";
import { basemapStyle } from "@/lib/basemaps";
import { useResolvedTheme } from "@/components/ThemeToggle";
import type { Near } from "@/lib/idf/near";

let workerSet = false;

interface Props {
  site: { lat: number; lon: number } | null;
  pins: Near[];
  radiusKm: number;
  onSite: (lat: number, lon: number) => void;
}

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

const pinsData = (pins: Near[]): FeatureCollection => ({
  type: "FeatureCollection",
  features: pins.map((c) => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: [c.lon, c.lat] },
    properties: { text: `${c.name} (${c.id}): about ${c.distanceKm.toFixed(0)} km ${c.compass}` },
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
          : { center: [-96, 56] as [number, number], zoom: 2.6 }),
        minZoom: 2,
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
      m.touchZoomRotate.disableRotation();
      m.keyboard.disableRotation();
      m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
      m.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-right");
      m.on("style.load", () => addLayers(m, latest.current));
      m.on("click", (e) => {
        const hit = m.getLayer("pins") ? m.queryRenderedFeatures(e.point, { layers: ["pins"] })[0] : undefined;
        if (hit) {
          popup.current?.remove();
          popup.current = new maplibregl.Popup({ closeButton: false, offset: 10 })
            .setLngLat(e.lngLat)
            .setText(String((hit.properties as { text?: string } | null)?.text ?? ""))
            .addTo(m);
          return;
        }
        fromClick.current = true;
        latest.current.onSite(Math.round(e.lngLat.lat * 1e5) / 1e5, Math.round(e.lngLat.lng * 1e5) / 1e5);
      });
      m.on("mousemove", (e) => {
        const over = m.getLayer("pins") ? m.queryRenderedFeatures(e.point, { layers: ["pins"] }).length > 0 : false;
        m.getCanvas().style.cursor = over ? "pointer" : "crosshair";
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

  const { site, pins, radiusKm } = props;
  const lat = site ? site.lat : null;
  const lon = site ? site.lon : null;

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

  useEffect(() => {
    const map = mapRef.current;
    if (lat === null || lon === null) return;
    if (fromClick.current) {
      fromClick.current = false;
      return;
    }
    map?.fitBounds(boundsFor(lat, lon, radiusKm), { padding: 24, duration: 400, maxZoom: 13 });
  }, [lat, lon, radiusKm]);

  return (
    <div className="relative h-72 overflow-hidden rounded-lg border border-border bg-panel-2 sm:h-96">
      {/* Inline position: maplibre-gl.css sets .maplibregl-map to position: relative outside any CSS
          layer, which beats Tailwind's layered "absolute inset-0" and leaves the map 0 px tall. */}
      <div ref={box} style={{ position: "absolute", inset: 0 }} role="application" aria-label="Map of the chosen place and nearby IDF stations. Click to set the place." />
      <ul className="pointer-events-none absolute left-2 top-2 flex flex-col gap-0.5 rounded-md border border-border bg-panel/85 px-2 py-1 text-[11px] text-text">
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-2 w-2 rounded-[2px] bg-[#7C5CFF]" />
          IDF station
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-2 w-2 rounded-[2px] bg-[#e52713]" />
          Your place
        </li>
      </ul>
    </div>
  );
}
