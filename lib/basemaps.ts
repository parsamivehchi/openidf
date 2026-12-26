// Copied from Stormwatch lib/basemaps.ts at commit c62d9c9 (parsamivehchi/stormwatch).
// Base maps the visitor can choose. Each is a complete MapLibre style (or the URL of one).
//
// Licences, checked 2026-11-27:
// - OpenFreeMap styles and tiles: free to use, attribution to OpenFreeMap, OpenMapTiles and
//   OpenStreetMap contributors (carried by the style itself).
// - Sentinel-2 cloudless by EOX: free for NON-COMMERCIAL use with attribution (CC BY-NC-SA 4.0
//   for the 2018 and later mosaics). This app is free and non-commercial; anyone reusing the code
//   commercially must pick another imagery source.
// - Terrain: Mapzen Terrarium elevation tiles on AWS Open Data.

import type { LayerSpecification, StyleSpecification } from "maplibre-gl";

export type BasemapId = "map" | "satellite";

export interface Basemap {
  id: BasemapId;
  label: string;
  /** One line for the picker. */
  about: string;
}

export const BASEMAPS: Basemap[] = [
  { id: "map", label: "Map", about: "Clean street and terrain map that follows the light or dark theme." },
  { id: "satellite", label: "Satellite", about: "Cloud-free satellite imagery (Sentinel-2, 10 m) with place names on top." },
];

const OPENFREEMAP = {
  light: "https://tiles.openfreemap.org/styles/positron",
  dark: "https://tiles.openfreemap.org/styles/dark",
};

const SENTINEL_TILES = "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/{z}/{y}/{x}.jpg";
const SENTINEL_ATTRIBUTION =
  '<a href="https://cloudless.eox.at" target="_blank" rel="noreferrer">EOxCloudless</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2024)';

let labelsOverImagery: Promise<StyleSpecification> | null = null;

/** Keep only what should sit on top of imagery: place and road names, and borders. */
function keepOverImagery(layer: LayerSpecification): boolean {
  if (layer.type === "symbol") return true;
  if (layer.type === "line") return /boundary|admin|border/i.test(layer.id);
  return false;
}

/** White names with a dark edge, so they read over forest, snow and water alike. */
function brightenLabels(layer: LayerSpecification): LayerSpecification {
  if (layer.type !== "symbol") return layer;
  return {
    ...layer,
    paint: { ...layer.paint, "text-color": "#ffffff", "text-halo-color": "rgba(8, 14, 22, 0.8)", "text-halo-width": 1.3 },
  };
}

async function satelliteStyle(): Promise<StyleSpecification> {
  // The dark style's labels are light with a dark halo, which reads well over imagery.
  labelsOverImagery ??= fetch(OPENFREEMAP.dark).then(async (res) => {
    if (!res.ok) throw new Error(`Base map style answered ${res.status}`);
    const style = (await res.json()) as StyleSpecification;
    const imagery: LayerSpecification = { id: "imagery", type: "raster", source: "imagery" };
    return {
      ...style,
      name: "Satellite",
      sources: {
        ...style.sources,
        imagery: { type: "raster", tiles: [SENTINEL_TILES], tileSize: 256, maxzoom: 15, attribution: SENTINEL_ATTRIBUTION },
      },
      layers: [imagery, ...style.layers.filter(keepOverImagery).map(brightenLabels)],
    };
  });
  try {
    return await labelsOverImagery;
  } catch (e) {
    labelsOverImagery = null;
    throw e;
  }
}

/**
 * The style to hand to MapLibre for a base map and theme. The plain map is a URL; satellite is
 * built once in the browser (imagery underneath, the vector style's labels and borders on top).
 */
export async function basemapStyle(id: BasemapId, theme: "light" | "dark"): Promise<string | StyleSpecification> {
  if (id === "satellite") return satelliteStyle();
  return OPENFREEMAP[theme];
}

/**
 * Id of the first label layer in a loaded style. Data layers are inserted BEFORE it, so place
 * names always stay readable on top of rain, radar and station marks.
 */
export function firstLabelLayerId(layers: readonly LayerSpecification[]): string | undefined {
  return layers.find((l) => l.type === "symbol")?.id;
}

/** Elevation tiles for hillshade (Terrarium encoding). */
export const TERRAIN_SOURCE = {
  type: "raster-dem" as const,
  tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
  encoding: "terrarium" as const,
  tileSize: 256,
  maxzoom: 14,
  attribution: "Terrain: Mapzen, AWS Open Data",
};

/** OpenFreeMap's dark style names a small dot it does not ship. An empty picture stands in, so the console stays quiet. */
export function fillMissingDots(map: import("maplibre-gl").Map): void {
  map.setMissingStyleImageResolver((id) => {
    if (/^circle-\d+$/.test(id) && !map.hasImage(id)) map.addImage(id, { width: 1, height: 1, data: new Uint8Array(4) });
  });
}
