import type { StyleSpecification } from "maplibre-gl";
import {
  DEFAULT_CORRIDOR_BOUNDS,
  WAYPOINT_CATEGORY_META,
  type CockpitWaypoint,
  type MapLayerMode,
  type NormalizedCorridor,
  type WaypointCategory,
} from "./corridorGeometry";

export type AtmosphereMode =
  | "dawn"
  | "daylight"
  | "winter_dusk"
  | "monsoon_mist";

export interface AtmospherePreset {
  readonly mode: AtmosphereMode;
  readonly label: string;
  readonly skyColor: string;
  readonly horizonColor: string;
  readonly fogColor: string;
  readonly horizonFogBlend: number;
  readonly skyHorizonBlend: number;
  readonly fogGroundBlend: number;
  readonly atmosphereBlend: number;
  readonly sunPitch: number;
}

export interface CorridorFeatureProperties {
  id: string;
  name: string;
  isActive: boolean;
  isBlocked: boolean;
  riskLevel: NormalizedCorridor["riskLevel"];
}

export interface EndpointFeatureProperties {
  role: "origin" | "destination";
  label: string;
  isBlocked: boolean;
}

export interface WaypointFeatureProperties {
  id: string;
  name: string;
  category: WaypointCategory;
  elevationM: number;
  networkNote: string;
  fieldTip: string;
  color: string;
}

export interface LineStringGeometry {
  type: "LineString";
  coordinates: [number, number][];
}

export interface PointGeometry {
  type: "Point";
  coordinates: [number, number];
}

export interface GeoJsonFeature<G, P> {
  type: "Feature";
  geometry: G;
  properties: P;
}

export interface GeoJsonFeatureCollection<G, P> {
  type: "FeatureCollection";
  features: GeoJsonFeature<G, P>[];
}

export const MAPLIBRE_TERRARIUM_TILE_URL =
  "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";

export const MAPLIBRE_STREET_TILE_URL =
  "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

export const MAPLIBRE_TOPO_TILE_URL =
  "https://tile.opentopomap.org/{z}/{x}/{y}.png";

export const TERRAIN_EXAGGERATION = 1.35;

export function getRasterTileUrl(layerMode: MapLayerMode): string {
  return layerMode === "topo"
    ? MAPLIBRE_TOPO_TILE_URL
    : MAPLIBRE_STREET_TILE_URL;
}

function parseDepartureHourInteger(departureHour: string): number {
  const match = /^(\d{1,2})(?::(\d{2}))?/.exec(departureHour.trim());
  if (!match || !match[1]) {
    return 8;
  }
  const parsedHour = Number.parseInt(match[1], 10);
  if (!Number.isFinite(parsedHour) || parsedHour < 0 || parsedHour > 23) {
    return 8;
  }
  return parsedHour;
}

const ATMOSPHERE_PRESETS: Record<AtmosphereMode, AtmospherePreset> = {
  dawn: {
    mode: "dawn",
    label: "Early Mountain Dawn",
    skyColor: "#3B5250",
    horizonColor: "#F1ECE1",
    fogColor: "#FBF9F4",
    horizonFogBlend: 0.55,
    skyHorizonBlend: 0.5,
    fogGroundBlend: 0.3,
    atmosphereBlend: 0.72,
    sunPitch: 60,
  },
  daylight: {
    mode: "daylight",
    label: "Clear Himalayan Daylight",
    skyColor: "#5B87A8",
    horizonColor: "#F1ECE1",
    fogColor: "#FBF9F4",
    horizonFogBlend: 0.4,
    skyHorizonBlend: 0.5,
    fogGroundBlend: 0.2,
    atmosphereBlend: 0.65,
    sunPitch: 58,
  },
  winter_dusk: {
    mode: "winter_dusk",
    label: "Hill Dusk Glow",
    skyColor: "#132625",
    horizonColor: "#C97A1B",
    fogColor: "#E8D8BE",
    horizonFogBlend: 0.6,
    skyHorizonBlend: 0.45,
    fogGroundBlend: 0.35,
    atmosphereBlend: 0.85,
    sunPitch: 62,
  },
  monsoon_mist: {
    mode: "monsoon_mist",
    label: "Monsoon Mist",
    skyColor: "#6E8587",
    horizonColor: "#C8D3D1",
    fogColor: "#DDE3DF",
    horizonFogBlend: 0.65,
    skyHorizonBlend: 0.55,
    fogGroundBlend: 0.45,
    atmosphereBlend: 0.7,
    sunPitch: 52,
  },
};

export function resolveAtmospherePreset(
  travelMonth: number,
  departureHour: string
): AtmospherePreset {
  const month =
    Number.isFinite(travelMonth) && travelMonth >= 1 && travelMonth <= 12
      ? Math.round(travelMonth)
      : 10;
  const hour = parseDepartureHourInteger(departureHour);

  if (month === 6 || month === 7 || month === 8 || month === 9) {
    return ATMOSPHERE_PRESETS.monsoon_mist;
  }

  const isWinterMonth =
    month === 11 || month === 12 || month === 1 || month === 2;
  if (hour >= 16 || (hour >= 15 && isWinterMonth)) {
    return ATMOSPHERE_PRESETS.winter_dusk;
  }

  if (hour < 7) {
    return ATMOSPHERE_PRESETS.dawn;
  }

  return ATMOSPHERE_PRESETS.daylight;
}

export function detectWebGL2Support(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2");
    return Boolean(gl);
  } catch {
    return false;
  }
}

/** Converts Leaflet [lat, lng] tuple strictly to GeoJSON/MapLibre [lng, lat]. */
export function toLngLat(point: readonly [number, number]): [number, number] {
  return [point[1], point[0]];
}

function resolveActiveCorridor(
  corridors: readonly NormalizedCorridor[],
  activeCorridorId: string | null
): NormalizedCorridor | null {
  if (corridors.length === 0) {
    return null;
  }
  if (activeCorridorId) {
    const matched = corridors.find((item) => item.id === activeCorridorId);
    if (matched) {
      return matched;
    }
  }
  return (
    corridors.find((item) => item.isPrimary && !item.isBlocked) ??
    corridors.find((item) => !item.isBlocked) ??
    corridors[0] ??
    null
  );
}

function resolveWaypointColor(category: WaypointCategory): string {
  if (category === "hospital") {
    return "#1B5E3F";
  }
  if (category === "dead_zone") {
    return "#B83227";
  }
  return WAYPOINT_CATEGORY_META[category].color;
}

export function corridorsToGeoJson(
  corridors: readonly NormalizedCorridor[],
  activeCorridorId: string | null
): GeoJsonFeatureCollection<LineStringGeometry, CorridorFeatureProperties> {
  const active = resolveActiveCorridor(corridors, activeCorridorId);
  const activeId = active?.id ?? null;

  const features: GeoJsonFeature<
    LineStringGeometry,
    CorridorFeatureProperties
  >[] = [];

  for (const corridor of corridors) {
    if (corridor.points.length < 2) {
      continue;
    }
    features.push({
      type: "Feature",
      geometry: {
        type: "LineString",
        coordinates: corridor.points.map((pt) => toLngLat(pt)),
      },
      properties: {
        id: corridor.id,
        name: corridor.name,
        isActive: corridor.id === activeId,
        isBlocked: corridor.isBlocked,
        riskLevel: corridor.riskLevel,
      },
    });
  }

  return {
    type: "FeatureCollection",
    features,
  };
}

export function endpointsToGeoJson(
  corridors: readonly NormalizedCorridor[],
  activeCorridorId: string | null
): GeoJsonFeatureCollection<PointGeometry, EndpointFeatureProperties> {
  const active = resolveActiveCorridor(corridors, activeCorridorId);
  const features: GeoJsonFeature<PointGeometry, EndpointFeatureProperties>[] =
    [];

  if (active && active.points.length >= 2) {
    const startPoint = active.points[0];
    const endPoint = active.points[active.points.length - 1];

    if (startPoint) {
      features.push({
        type: "Feature",
        geometry: {
          type: "Point",
          coordinates: toLngLat(startPoint),
        },
        properties: {
          role: "origin",
          label: "Start",
          isBlocked: active.isBlocked,
        },
      });
    }

    if (endPoint) {
      features.push({
        type: "Feature",
        geometry: {
          type: "Point",
          coordinates: toLngLat(endPoint),
        },
        properties: {
          role: "destination",
          label: "Destination",
          isBlocked: active.isBlocked,
        },
      });
    }
  }

  return {
    type: "FeatureCollection",
    features,
  };
}

export function waypointsToGeoJson(
  waypoints: readonly CockpitWaypoint[]
): GeoJsonFeatureCollection<PointGeometry, WaypointFeatureProperties> {
  return {
    type: "FeatureCollection",
    features: waypoints.map((wp) => ({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: toLngLat([wp.lat, wp.lng]),
      },
      properties: {
        id: wp.id,
        name: wp.name,
        category: wp.category,
        elevationM: wp.elevationM,
        networkNote: wp.networkNote,
        fieldTip: wp.fieldTip,
        color: resolveWaypointColor(wp.category),
      },
    })),
  };
}

/** Returns [[minLng, minLat], [maxLng, maxLat]] for MapLibre fitBounds. */
export function computeMapLibreBounds(
  corridors: readonly NormalizedCorridor[]
): [[number, number], [number, number]] {
  let minLat = Number.POSITIVE_INFINITY;
  let maxLat = Number.NEGATIVE_INFINITY;
  let minLng = Number.POSITIVE_INFINITY;
  let maxLng = Number.NEGATIVE_INFINITY;
  let count = 0;

  for (const corridor of corridors) {
    for (const point of corridor.points) {
      const [lat, lng] = point;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        continue;
      }
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
      count += 1;
    }
  }

  if (count === 0) {
    return [
      toLngLat(DEFAULT_CORRIDOR_BOUNDS[0]),
      toLngLat(DEFAULT_CORRIDOR_BOUNDS[1]),
    ];
  }

  if (Math.abs(maxLat - minLat) < 0.01) {
    minLat -= 0.04;
    maxLat += 0.04;
  }
  if (Math.abs(maxLng - minLng) < 0.01) {
    minLng -= 0.04;
    maxLng += 0.04;
  }

  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}

export function build3DTerrainStyle(
  layerMode: MapLayerMode
): StyleSpecification {
  const isTopo = layerMode === "topo";

  return {
    version: 8,
    sources: {
      "osm-base": {
        type: "raster",
        tiles: [getRasterTileUrl(layerMode)],
        tileSize: 256,
        maxzoom: isTopo ? 17 : 18,
        attribution: isTopo
          ? "Map data © OpenStreetMap contributors, SRTM | Style © OpenTopoMap"
          : "Map data © OpenStreetMap contributors",
      },
      "terrarium-dem": {
        type: "raster-dem",
        tiles: [MAPLIBRE_TERRARIUM_TILE_URL],
        encoding: "terrarium",
        tileSize: 256,
        maxzoom: 14,
      },
      "hillshade-dem": {
        type: "raster-dem",
        tiles: [MAPLIBRE_TERRARIUM_TILE_URL],
        encoding: "terrarium",
        tileSize: 256,
        maxzoom: 14,
      },
    },
    layers: [
      {
        id: "base-raster",
        type: "raster",
        source: "osm-base",
      },
      {
        id: "terrain-hillshade",
        type: "hillshade",
        source: "hillshade-dem",
        paint: {
          "hillshade-exaggeration": 0.35,
          "hillshade-shadow-color": "#132625",
          "hillshade-highlight-color": "#FBF9F4",
        },
      },
    ],
    terrain: {
      source: "terrarium-dem",
      exaggeration: TERRAIN_EXAGGERATION,
    },
  };
}
