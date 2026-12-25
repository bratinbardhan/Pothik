import { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
import { useShouldDisableMotion } from "@/design-system/motion";
import type { CorridorPackBounds } from "@/sync/corridorPackManager";
import { cn } from "@/utils/cn";
import type {
  CockpitWaypoint,
  MapLayerMode,
  NormalizedCorridor,
} from "./corridorGeometry";
import {
  build3DTerrainStyle,
  computeMapLibreBounds,
  corridorsToGeoJson,
  endpointsToGeoJson,
  getRasterTileUrl,
  resolveAtmospherePreset,
  TERRAIN_EXAGGERATION,
  waypointsToGeoJson,
  type AtmospherePreset,
  type CorridorFeatureProperties,
  type EndpointFeatureProperties,
  type GeoJsonFeatureCollection,
  type LineStringGeometry,
  type PointGeometry,
  type WaypointFeatureProperties,
} from "./maplibreAdapters";
import {
  proactiveOverlayToGeoJson,
  type ProactiveLineProperties,
  type ProactiveMapOverlay,
} from "./proactiveOverlay";

if (typeof maplibregl.setWorkerUrl === "function") {
  maplibregl.setWorkerUrl(maplibreWorkerUrl);
}

export interface MapLibre3DCanvasProps {
  corridors: readonly NormalizedCorridor[];
  activeCorridorId: string | null;
  layerMode: MapLayerMode;
  waypoints: readonly CockpitWaypoint[];
  travelMonth: number;
  departureHour: string;
  recenterNonce: number;
  proactiveOverlay?: ProactiveMapOverlay | null;
  packPreviewBounds?: CorridorPackBounds | null;
  onSelectCorridor?: (corridorId: string) => void;
  onSelectWaypoint?: (waypoint: CockpitWaypoint) => void;
  onWebglContextLost?: () => void;
  className?: string;
}

const DEFAULT_CENTER_LNGLAT: [number, number] = [88.45, 27.1];
const DEFAULT_ZOOM = 9.2;
const DEFAULT_PITCH = 58;
const DEFAULT_BEARING = -18;
const CAMERA_SWEEP_MS = 900;

function applyAtmosphere(
  map: maplibregl.Map,
  preset: AtmospherePreset
): void {
  if (typeof map.setSky !== "function") {
    return;
  }
  try {
    map.setSky({
      "sky-color": preset.skyColor,
      "horizon-color": preset.horizonColor,
      "fog-color": preset.fogColor,
      "sky-horizon-blend": preset.skyHorizonBlend,
      "horizon-fog-blend": preset.horizonFogBlend,
      "fog-ground-blend": preset.fogGroundBlend,
      "atmosphere-blend": preset.atmosphereBlend,
    });
  } catch {
    // Ignore sky errors on partial WebGL2 implementations.
  }
}

interface PolygonGeometry {
  type: "Polygon";
  coordinates: [number, number][][];
}

interface PackPreviewProperties {
  label: string;
}

type PackPreviewGeoJson = GeoJsonFeatureCollection<
  PolygonGeometry,
  PackPreviewProperties
>;

function packPreviewBoundsToGeoJson(
  bounds: CorridorPackBounds | null
): PackPreviewGeoJson {
  if (!bounds) {
    return {
      type: "FeatureCollection",
      features: [],
    };
  }

  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [bounds.west, bounds.south],
              [bounds.east, bounds.south],
              [bounds.east, bounds.north],
              [bounds.west, bounds.north],
              [bounds.west, bounds.south],
            ],
          ],
        },
        properties: {
          label: "Offline download corridor footprint",
        },
      },
    ],
  };
}

type CockpitGeoJsonData =
  | GeoJsonFeatureCollection<LineStringGeometry, CorridorFeatureProperties>
  | GeoJsonFeatureCollection<PointGeometry, EndpointFeatureProperties>
  | GeoJsonFeatureCollection<PointGeometry, WaypointFeatureProperties>
  | GeoJsonFeatureCollection<LineStringGeometry, ProactiveLineProperties>
  | PackPreviewGeoJson;

function isMutableGeoJsonSource(
  source: unknown
): source is { setData: (data: CockpitGeoJsonData) => unknown } {
  return (
    typeof source === "object" &&
    source !== null &&
    "type" in source &&
    source.type === "geojson" &&
    "setData" in source &&
    typeof source.setData === "function"
  );
}

function isMutableRasterSource(
  source: unknown
): source is { setTiles: (tiles: string[]) => unknown } {
  return (
    typeof source === "object" &&
    source !== null &&
    "type" in source &&
    source.type === "raster" &&
    "setTiles" in source &&
    typeof source.setTiles === "function"
  );
}

function updateGeoJsonSource(
  map: maplibregl.Map,
  sourceId: string,
  data: CockpitGeoJsonData
): void {
  const source = map.getSource(sourceId);
  if (isMutableGeoJsonSource(source)) {
    source.setData(data);
  }
}

export default function MapLibre3DCanvas({
  corridors,
  activeCorridorId,
  layerMode,
  waypoints,
  travelMonth,
  departureHour,
  recenterNonce,
  proactiveOverlay = null,
  packPreviewBounds = null,
  onSelectCorridor,
  onSelectWaypoint,
  onWebglContextLost,
  className,
}: MapLibre3DCanvasProps) {
  const disableMotion = useShouldDisableMotion();
  const cameraDuration = disableMotion ? 0 : CAMERA_SWEEP_MS;

  const atmosphere = useMemo(
    () => resolveAtmospherePreset(travelMonth, departureHour),
    [travelMonth, departureHour]
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const isDisposedRef = useRef(false);
  const skipFirstReadyFitRef = useRef(true);
  const initialLayerModeRef = useRef<MapLayerMode>(layerMode);
  const appliedLayerModeRef = useRef<MapLayerMode>(layerMode);
  const initialAtmosphereRef = useRef<AtmospherePreset>(atmosphere);
  const initialCorridorsRef = useRef(corridors);
  const initialActiveCorridorIdRef = useRef(activeCorridorId);
  const initialProactiveOverlayRef = useRef<ProactiveMapOverlay | null>(
    proactiveOverlay
  );
  const initialPackPreviewBoundsRef = useRef<CorridorPackBounds | null>(
    packPreviewBounds
  );
  const waypointsRef = useRef(waypoints);
  const cameraDurationRef = useRef(cameraDuration);

  const onSelectCorridorRef = useRef(onSelectCorridor);
  const onSelectWaypointRef = useRef(onSelectWaypoint);
  const onWebglContextLostRef = useRef(onWebglContextLost);

  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    onSelectCorridorRef.current = onSelectCorridor;
  }, [onSelectCorridor]);

  useEffect(() => {
    onSelectWaypointRef.current = onSelectWaypoint;
  }, [onSelectWaypoint]);

  useEffect(() => {
    onWebglContextLostRef.current = onWebglContextLost;
  }, [onWebglContextLost]);

  useEffect(() => {
    waypointsRef.current = waypoints;
  }, [waypoints]);

  useEffect(() => {
    cameraDurationRef.current = cameraDuration;
  }, [cameraDuration]);

  /* Effect 1: Initialize isolated 3D map instance once per mount */
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) {
      return;
    }

    isDisposedRef.current = false;
    let mapInstance: maplibregl.Map;

    try {
      mapInstance = new maplibregl.Map({
        container,
        style: build3DTerrainStyle(initialLayerModeRef.current),
        center: DEFAULT_CENTER_LNGLAT,
        zoom: DEFAULT_ZOOM,
        pitch: DEFAULT_PITCH,
        bearing: DEFAULT_BEARING,
        maxPitch: 75,
        attributionControl: { compact: true },
      });
    } catch {
      onWebglContextLostRef.current?.();
      return;
    }

    mapRef.current = mapInstance;
    appliedLayerModeRef.current = initialLayerModeRef.current;

    mapInstance.addControl(
      new maplibregl.NavigationControl({ visualizePitch: true }),
      "bottom-right"
    );

    const canvas = mapInstance.getCanvas();
    const handleContextLost = (event: Event): void => {
      event.preventDefault();
      if (!isDisposedRef.current) {
        onWebglContextLostRef.current?.();
      }
    };
    canvas.addEventListener("webglcontextlost", handleContextLost, false);

    mapInstance.on("load", () => {
      if (isDisposedRef.current) {
        return;
      }

      if (typeof mapInstance.setTerrain === "function") {
        try {
          mapInstance.setTerrain({
            source: "terrarium-dem",
            exaggeration: TERRAIN_EXAGGERATION,
          });
        } catch {
          // Ignore terrain errors on partial WebGL2 implementations.
        }
      }

      applyAtmosphere(mapInstance, initialAtmosphereRef.current);

      mapInstance.addSource("corridors-source", {
        type: "geojson",
        data: corridorsToGeoJson(
          initialCorridorsRef.current,
          initialActiveCorridorIdRef.current
        ),
      });

      mapInstance.addSource("endpoints-source", {
        type: "geojson",
        data: endpointsToGeoJson(
          initialCorridorsRef.current,
          initialActiveCorridorIdRef.current
        ),
      });

      mapInstance.addSource("waypoints-source", {
        type: "geojson",
        data: waypointsToGeoJson(waypointsRef.current),
      });

      mapInstance.addSource("proactive-overlay-source", {
        type: "geojson",
        data: proactiveOverlayToGeoJson(initialProactiveOverlayRef.current),
      });

      mapInstance.addSource("pack-preview-source", {
        type: "geojson",
        data: packPreviewBoundsToGeoJson(initialPackPreviewBoundsRef.current),
      });

      mapInstance.addLayer({
        id: "corridors-alternate",
        type: "line",
        source: "corridors-source",
        filter: [
          "all",
          ["==", ["get", "isActive"], false],
          ["==", ["get", "isBlocked"], false],
        ],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#3B5250",
          "line-width": 3.5,
          "line-opacity": 0.72,
          "line-dasharray": [2.2, 1.6],
        },
      });

      mapInstance.addLayer({
        id: "corridors-blocked",
        type: "line",
        source: "corridors-source",
        filter: ["==", ["get", "isBlocked"], true],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#B83227",
          "line-width": 4,
          "line-opacity": 0.88,
          "line-dasharray": [1.6, 1.4],
        },
      });

      mapInstance.addLayer({
        id: "corridors-active",
        type: "line",
        source: "corridors-source",
        filter: [
          "all",
          ["==", ["get", "isActive"], true],
          ["==", ["get", "isBlocked"], false],
        ],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#1B5E3F",
          "line-width": 5,
          "line-opacity": 0.96,
        },
      });

      mapInstance.addLayer({
        id: "endpoints-circle",
        type: "circle",
        source: "endpoints-source",
        paint: {
          "circle-radius": [
            "case",
            ["==", ["get", "role"], "destination"],
            8,
            7,
          ],
          "circle-color": [
            "case",
            ["==", ["get", "role"], "origin"],
            "#132625",
            ["==", ["get", "isBlocked"], true],
            "#B83227",
            "#1B5E3F",
          ],
          "circle-stroke-color": "#FBF9F4",
          "circle-stroke-width": 2.5,
        },
      });

      mapInstance.addLayer({
        id: "waypoints-circle",
        type: "circle",
        source: "waypoints-source",
        paint: {
          "circle-radius": 6,
          "circle-color": ["get", "color"],
          "circle-stroke-color": "#FBF9F4",
          "circle-stroke-width": 2,
          "circle-opacity": 0.95,
        },
      });

      mapInstance.addLayer({
        id: "proactive-primary-disrupted-layer",
        type: "line",
        source: "proactive-overlay-source",
        filter: ["==", ["get", "role"], "primary_disrupted"],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#B83227",
          "line-width": 4.5,
          "line-opacity": 0.92,
          "line-dasharray": [2, 1.5],
        },
      });

      mapInstance.addLayer({
        id: "proactive-bypass-layer",
        type: "line",
        source: "proactive-overlay-source",
        filter: ["==", ["get", "role"], "proposed_bypass"],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#1B5E3F",
          "line-width": 5,
          "line-opacity": 0.98,
        },
      });

      mapInstance.addLayer({
        id: "pack-preview-fill",
        type: "fill",
        source: "pack-preview-source",
        paint: {
          "fill-color": "#C97A1B",
          "fill-opacity": 0.12,
        },
      });

      mapInstance.addLayer({
        id: "pack-preview-outline",
        type: "line",
        source: "pack-preview-source",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#C97A1B",
          "line-width": 2.5,
          "line-dasharray": [2, 1.5],
        },
      });

      mapInstance.on("click", "corridors-alternate", (event) => {
        const feature = event.features?.[0];
        const corridorId = feature?.properties?.id;
        if (typeof corridorId === "string" && corridorId.length > 0) {
          onSelectCorridorRef.current?.(corridorId);
        }
      });

      mapInstance.on("click", "corridors-blocked", (event) => {
        const feature = event.features?.[0];
        const corridorId = feature?.properties?.id;
        if (typeof corridorId === "string" && corridorId.length > 0) {
          onSelectCorridorRef.current?.(corridorId);
        }
      });

      mapInstance.on("click", "waypoints-circle", (event) => {
        const feature = event.features?.[0];
        const waypointId = feature?.properties?.id;
        if (typeof waypointId !== "string") {
          return;
        }
        const matched = waypointsRef.current.find(
          (item) => item.id === waypointId
        );
        if (matched) {
          onSelectWaypointRef.current?.(matched);
        }
      });

      mapInstance.fitBounds(
        computeMapLibreBounds(initialCorridorsRef.current),
        {
          pitch: DEFAULT_PITCH,
          bearing: DEFAULT_BEARING,
          padding: 48,
          maxZoom: 13,
          duration: cameraDurationRef.current,
        }
      );

      setMapReady(true);
    });

    return () => {
      isDisposedRef.current = true;
      skipFirstReadyFitRef.current = true;
      setMapReady(false);
      canvas.removeEventListener("webglcontextlost", handleContextLost, false);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  /* Effect 2: Swap base raster tile layer cleanly when layerMode toggles */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || appliedLayerModeRef.current === layerMode) {
      return;
    }

    const baseSource = map.getSource("osm-base");
    if (isMutableRasterSource(baseSource)) {
      baseSource.setTiles([getRasterTileUrl(layerMode)]);
    }
    appliedLayerModeRef.current = layerMode;
  }, [layerMode, mapReady]);

  /* Effect 3: Update sky and horizon atmosphere smoothly */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) {
      return;
    }
    applyAtmosphere(map, atmosphere);
  }, [atmosphere, mapReady]);

  /* Effect 4: Update corridors & endpoints GeoJSON sources */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) {
      return;
    }
    updateGeoJsonSource(
      map,
      "corridors-source",
      corridorsToGeoJson(corridors, activeCorridorId)
    );
    updateGeoJsonSource(
      map,
      "endpoints-source",
      endpointsToGeoJson(corridors, activeCorridorId)
    );
  }, [corridors, activeCorridorId, mapReady]);

  /* Effect 5: Update waypoint GeoJSON source */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) {
      return;
    }
    updateGeoJsonSource(
      map,
      "waypoints-source",
      waypointsToGeoJson(waypoints)
    );
  }, [waypoints, mapReady]);

  /* Effect 6: Sweep camera bounds when corridors change or user recenters */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) {
      return;
    }
    if (skipFirstReadyFitRef.current) {
      skipFirstReadyFitRef.current = false;
      return;
    }
    try {
      map.fitBounds(computeMapLibreBounds(corridors), {
        pitch: DEFAULT_PITCH,
        bearing: DEFAULT_BEARING,
        padding: 48,
        maxZoom: 13,
        duration: cameraDurationRef.current,
      });
    } catch {
      // Ignore camera transition errors during teardown.
    }
  }, [corridors, recenterNonce, mapReady]);

  /* Effect 7: Update proactive disruption comparison GeoJSON source */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) {
      return;
    }
    updateGeoJsonSource(
      map,
      "proactive-overlay-source",
      proactiveOverlayToGeoJson(proactiveOverlay)
    );
  }, [proactiveOverlay, mapReady]);

  /* Effect 8: Update offline pack bounding-box preview GeoJSON polygon */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) {
      return;
    }
    updateGeoJsonSource(
      map,
      "pack-preview-source",
      packPreviewBoundsToGeoJson(packPreviewBounds)
    );
  }, [packPreviewBounds, mapReady]);

  return (
    <div
      ref={containerRef}
      data-testid="maplibre-3d-canvas"
      data-atmosphere-mode={atmosphere.mode}
      data-layer-mode={layerMode}
      data-camera-duration={cameraDuration}
      data-proactive-overlay={proactiveOverlay?.hasBypassProposal ? "active" : "none"}
      data-pack-preview={packPreviewBounds ? "active" : "none"}
      className={cn("h-full w-full bg-[#F1ECE1]", className)}
    />
  );
}
