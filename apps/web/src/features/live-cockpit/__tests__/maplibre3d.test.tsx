import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pothikApi } from "@/api/client";
import type { RoutePlanResponse } from "@/api/types";
import { PothikMotionProvider } from "@/design-system/motion";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useTripStore } from "@/store/useTripStore";
import {
  normalizeCorridorsFromPlan,
  REGIONAL_COCKPIT_WAYPOINTS,
} from "../corridorGeometry";
import { LiveCockpitPage } from "../LiveCockpitPage";
import {
  build3DTerrainStyle,
  computeMapLibreBounds,
  corridorsToGeoJson,
  MAPLIBRE_STREET_TILE_URL,
  MAPLIBRE_TERRARIUM_TILE_URL,
  MAPLIBRE_TOPO_TILE_URL,
  resolveAtmospherePreset,
  TERRAIN_EXAGGERATION,
  toLngLat,
} from "../maplibreAdapters";
import MapLibre3DCanvas from "../MapLibre3DCanvas";

type MapEventHandler = (event?: unknown) => void;

interface MockSource {
  type: string;
  data?: unknown;
  setData: ReturnType<typeof vi.fn>;
  setTiles: ReturnType<typeof vi.fn>;
}

const maplibreHarness = vi.hoisted(() => {
  const canvas = document.createElement("canvas");
  const sources = new Map<string, MockSource>();
  const layers: Record<string, unknown>[] = [];
  const handlers = new Map<string, MapEventHandler[]>();
  const mapInitOptions: Record<string, unknown>[] = [];

  const setTerrain = vi.fn();
  const setSky = vi.fn();
  const fitBounds = vi.fn();
  const addControl = vi.fn();
  const remove = vi.fn();
  const setWorkerUrl = vi.fn();

  const addSource = vi.fn((id: string, spec: Record<string, unknown>) => {
    const source: MockSource = {
      type: typeof spec.type === "string" ? spec.type : "geojson",
      data: spec.data,
      setData: vi.fn((nextData: unknown) => {
        source.data = nextData;
      }),
      setTiles: vi.fn(),
    };
    sources.set(id, source);
  });

  const getSource = vi.fn((id: string) => sources.get(id));

  const addLayer = vi.fn((spec: Record<string, unknown>) => {
    layers.push(spec);
  });

  const on = vi.fn(
    (event: string, layerOrHandler: string | MapEventHandler, maybeHandler?: MapEventHandler) => {
      const key =
        typeof layerOrHandler === "string" ? `${event}:${layerOrHandler}` : event;
      const handler =
        typeof layerOrHandler === "function" ? layerOrHandler : maybeHandler;
      if (!handler) {
        return;
      }
      const list = handlers.get(key) ?? [];
      list.push(handler);
      handlers.set(key, list);
    }
  );

  const mockMapInstance = {
    getCanvas: () => canvas,
    addControl,
    addSource,
    getSource,
    addLayer,
    setTerrain,
    setSky,
    fitBounds,
    on,
    remove,
  };

  const MapConstructor = vi.fn(function MockMap(options: Record<string, unknown>) {
    mapInitOptions.push(options);
    // Register style base source so layer-swap effects can call setTiles cleanly
    sources.set("osm-base", {
      type: "raster",
      setData: vi.fn(),
      setTiles: vi.fn(),
    });
    return mockMapInstance;
  });

  const NavigationControlConstructor = vi.fn(function MockNavControl(
    options: Record<string, unknown>
  ) {
    return options;
  });

  const emit = (event: string): void => {
    const list = handlers.get(event) ?? [];
    for (const fn of list) {
      fn();
    }
  };

  const reset = (): void => {
    sources.clear();
    layers.length = 0;
    handlers.clear();
    mapInitOptions.length = 0;
    setTerrain.mockClear();
    setSky.mockClear();
    fitBounds.mockClear();
    addControl.mockClear();
    remove.mockClear();
    addSource.mockClear();
    getSource.mockClear();
    addLayer.mockClear();
    on.mockClear();
    MapConstructor.mockClear();
    NavigationControlConstructor.mockClear();
  };

  return {
    canvas,
    sources,
    layers,
    mapInitOptions,
    setTerrain,
    setSky,
    fitBounds,
    addControl,
    remove,
    setWorkerUrl,
    addSource,
    getSource,
    addLayer,
    MapConstructor,
    NavigationControlConstructor,
    emit,
    reset,
  };
});

const leafletStub = vi.hoisted(() => {
  const group = {
    addTo: vi.fn().mockReturnThis(),
    clearLayers: vi.fn(),
  };
  const map = {
    fitBounds: vi.fn(),
    remove: vi.fn(),
    removeLayer: vi.fn(),
  };
  const tile = { addTo: vi.fn().mockReturnThis() };
  const shape = {
    bindTooltip: vi.fn().mockReturnThis(),
    on: vi.fn().mockReturnThis(),
    addTo: vi.fn().mockReturnThis(),
  };
  return {
    map: vi.fn(() => map),
    control: { zoom: vi.fn(() => ({ addTo: vi.fn().mockReturnThis() })) },
    layerGroup: vi.fn(() => group),
    tileLayer: vi.fn(() => tile),
    polyline: vi.fn(() => shape),
    circleMarker: vi.fn(() => shape),
  };
});

vi.mock("maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url", () => ({
  default: "mock-maplibre-worker-url",
}));

vi.mock("maplibre-gl", () => ({
  Map: maplibreHarness.MapConstructor,
  NavigationControl: maplibreHarness.NavigationControlConstructor,
  setWorkerUrl: maplibreHarness.setWorkerUrl,
}));

vi.mock("leaflet", () => ({
  default: leafletStub,
}));

vi.mock("@/design-system/haptics", () => ({
  triggerLightTick: vi.fn(async () => true),
  triggerSuccessPulse: vi.fn(async () => true),
  triggerWarningPulse: vi.fn(async () => true),
  isNativeHapticsAvailable: vi.fn(() => false),
  registerHapticsDriver: vi.fn(),
}));

function makeMockRoutePlan(): RoutePlanResponse {
  return {
    origin: "Siliguri",
    destination: "Gangtok",
    origin_resolved: { name: "Siliguri", lat: 26.7271, lng: 88.3953 },
    destination_resolved: { name: "Gangtok", lat: 27.3314, lng: 88.6138 },
    routing_source: "regional-profiles",
    data_quality: "verified",
    detour_notice: "",
    active_route_id: "nh10-rangpo-gangtok",
    routes: [
      {
        id: "nh10-rangpo-gangtok",
        name: "NH10 Arterial Corridor via Sevoke & Rangpo",
        is_primary: true,
        is_recommended: true,
        blocked: false,
        block_reason: "",
        distance_km: 114,
        duration_min: 255,
        slope_grade: "Gradual River Ascent",
        landslide_risk: "Moderate",
        vehicle_note: "Allow 45 min buffer at Rangpo checkpost.",
        highlights: ["Sevoke Bridge", "Rangpo Gate"],
        coordinates: [
          [26.7271, 88.3953],
          [27.041, 88.266],
          [27.3314, 88.6138],
        ],
      },
    ],
    enroute_stops: [],
    constraint_report: {
      status: "verified",
      summary: "All regional rules clear.",
      checks_passed: ["Daylight window clear"],
      warnings: [],
      auto_adjustments: {
        recommended_departure_hour: null,
        extra_buffer_mins: 0,
        suggested_staging_hub: null,
        notes: [],
      },
      rules_evaluated: 5,
      badges: ["Verified"],
    },
  };
}

function mockWebGL2Context(supported: boolean): void {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    ((contextId: string) => {
      if (contextId === "webgl2") {
        return supported ? ({} as RenderingContext) : null;
      }
      return null;
    }) as typeof HTMLCanvasElement.prototype.getContext
  );
}

function renderCockpit() {
  return render(
    <PothikMotionProvider reducedMotion="always">
      <MemoryRouter>
        <LiveCockpitPage />
      </MemoryRouter>
    </PothikMotionProvider>
  );
}

beforeEach(() => {
  maplibreHarness.reset();
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  usePreferencesStore.getState().reset();
  delete document.documentElement.dataset.trailMode;
  useTripStore.getState().setTripParams({
    origin: "Siliguri",
    destination: "Gangtok",
    travelMonth: 11,
    departureHour: "10:00",
  });
  vi.spyOn(pothikApi, "planRoutes").mockResolvedValue(makeMockRoutePlan());
});

afterEach(() => {
  vi.restoreAllMocks();
  delete document.documentElement.dataset.trailMode;
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  usePreferencesStore.getState().reset();
});

describe("Lazy WebGL2 3D MapLibre Terrain & Atmosphere (Phase 4B)", () => {
  it("converts [lat, lng] coordinates strictly into GeoJSON [lng, lat] and valid bounds", () => {
    expect(toLngLat([27.041, 88.266])).toEqual([88.266, 27.041]);

    const corridors = normalizeCorridorsFromPlan(
      makeMockRoutePlan(),
      "Siliguri",
      "Gangtok"
    );
    const geoJson = corridorsToGeoJson(corridors, "nh10-rangpo-gangtok");

    expect(geoJson.type).toBe("FeatureCollection");
    expect(geoJson.features).toHaveLength(1);
    expect(geoJson.features[0]?.geometry.coordinates[1]).toEqual([
      88.266,
      27.041,
    ]);
    expect(geoJson.features[0]?.properties.isActive).toBe(true);

    const bounds = computeMapLibreBounds(corridors);
    expect(bounds[0][0]).toBeCloseTo(88.266, 3);
    expect(bounds[0][1]).toBeCloseTo(26.7271, 3);
    expect(bounds[1][0]).toBeCloseTo(88.6138, 3);
    expect(bounds[1][1]).toBeCloseTo(27.3314, 3);
  });

  it("resolves accurate atmospheric sky presets across seasons and departure hours", () => {
    expect(resolveAtmospherePreset(12, "15:30").mode).toBe("winter_dusk");
    expect(resolveAtmospherePreset(7, "09:00").mode).toBe("monsoon_mist");
    expect(resolveAtmospherePreset(4, "06:00").mode).toBe("dawn");
    expect(resolveAtmospherePreset(11, "10:00").mode).toBe("daylight");
  });

  it("builds Terrarium DEM 3D terrain styles and swaps Street vs Topo raster tiles", () => {
    const streetStyle = build3DTerrainStyle("street");
    const topoStyle = build3DTerrainStyle("topo");

    const streetSource = streetStyle.sources["osm-base"];
    const topoSource = topoStyle.sources["osm-base"];
    const demSource = streetStyle.sources["terrarium-dem"];

    expect(streetSource && "tiles" in streetSource ? streetSource.tiles : []).toEqual([
      MAPLIBRE_STREET_TILE_URL,
    ]);
    expect(topoSource && "tiles" in topoSource ? topoSource.tiles : []).toEqual([
      MAPLIBRE_TOPO_TILE_URL,
    ]);
    expect(demSource && "encoding" in demSource ? demSource.encoding : "").toBe(
      "terrarium"
    );
    expect(demSource && "tiles" in demSource ? demSource.tiles : []).toEqual([
      MAPLIBRE_TERRARIUM_TILE_URL,
    ]);
    expect(streetStyle.terrain?.source).toBe("terrarium-dem");
    expect(streetStyle.terrain?.exaggeration).toBe(TERRAIN_EXAGGERATION);
  });

  it("initializes MapLibre map with pitch 58, terrain, sky, GeoJSON sources, and removes on unmount", () => {
    const corridors = normalizeCorridorsFromPlan(
      makeMockRoutePlan(),
      "Siliguri",
      "Gangtok"
    );
    const { unmount } = render(
      <PothikMotionProvider reducedMotion="never">
        <MapLibre3DCanvas
          corridors={corridors}
          activeCorridorId="nh10-rangpo-gangtok"
          layerMode="street"
          waypoints={REGIONAL_COCKPIT_WAYPOINTS.slice(0, 3)}
          travelMonth={12}
          departureHour="15:30"
          recenterNonce={0}
        />
      </PothikMotionProvider>
    );

    expect(maplibreHarness.MapConstructor).toHaveBeenCalledTimes(1);
    expect(maplibreHarness.mapInitOptions[0]?.pitch).toBe(58);
    expect(maplibreHarness.addControl).toHaveBeenCalledTimes(1);

    act(() => {
      maplibreHarness.emit("load");
    });

    expect(maplibreHarness.setTerrain).toHaveBeenCalledWith({
      source: "terrarium-dem",
      exaggeration: 1.35,
    });
    expect(maplibreHarness.setSky).toHaveBeenCalledWith(
      expect.objectContaining({
        "sky-color": "#132625",
        "horizon-color": "#C97A1B",
      })
    );
    expect(maplibreHarness.sources.has("corridors-source")).toBe(true);
    expect(maplibreHarness.sources.has("endpoints-source")).toBe(true);
    expect(maplibreHarness.sources.has("waypoints-source")).toBe(true);
    expect(maplibreHarness.fitBounds).toHaveBeenCalledTimes(1);

    unmount();
    expect(maplibreHarness.remove).toHaveBeenCalledTimes(1);
  });

  it("sets camera transition duration to 0 when reduced motion or Trail Mode is active", () => {
    document.documentElement.dataset.trailMode = "true";
    const corridors = normalizeCorridorsFromPlan(
      makeMockRoutePlan(),
      "Siliguri",
      "Gangtok"
    );

    render(
      <PothikMotionProvider reducedMotion="always">
        <MapLibre3DCanvas
          corridors={corridors}
          activeCorridorId="nh10-rangpo-gangtok"
          layerMode="street"
          waypoints={[]}
          travelMonth={11}
          departureHour="10:00"
          recenterNonce={0}
        />
      </PothikMotionProvider>
    );

    expect(screen.getByTestId("maplibre-3d-canvas")).toHaveAttribute(
      "data-camera-duration",
      "0"
    );

    act(() => {
      maplibreHarness.emit("load");
    });

    expect(maplibreHarness.fitBounds).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({ duration: 0 })
    );
  });

  it("invokes onWebglContextLost when canvas loses WebGL context", () => {
    const onWebglContextLost = vi.fn();
    const corridors = normalizeCorridorsFromPlan(
      makeMockRoutePlan(),
      "Siliguri",
      "Gangtok"
    );

    render(
      <PothikMotionProvider reducedMotion="always">
        <MapLibre3DCanvas
          corridors={corridors}
          activeCorridorId="nh10-rangpo-gangtok"
          layerMode="street"
          waypoints={[]}
          travelMonth={11}
          departureHour="10:00"
          recenterNonce={0}
          onWebglContextLost={onWebglContextLost}
        />
      </PothikMotionProvider>
    );

    const event = new Event("webglcontextlost", { cancelable: true });
    act(() => {
      maplibreHarness.canvas.dispatchEvent(event);
    });

    expect(event.defaultPrevented).toBe(true);
    expect(onWebglContextLost).toHaveBeenCalledTimes(1);
  });

  it("defaults to 2D Leaflet and lazy-mounts 3D Terrain with atmosphere badge when WebGL2 is supported", async () => {
    mockWebGL2Context(true);
    useTripStore.getState().setTripParams({
      travelMonth: 12,
      departureHour: "15:30",
    });

    renderCockpit();

    expect(screen.getByTestId("leaflet-map-canvas")).toBeInTheDocument();
    expect(screen.queryByTestId("maplibre-3d-canvas")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("view-toggle-3d"));

    expect(
      await screen.findByTestId("maplibre-3d-canvas", undefined, {
        timeout: 3000,
      })
    ).toBeInTheDocument();
    expect(screen.getByTestId("atmosphere-badge")).toHaveTextContent(
      "Hill Dusk Glow"
    );
    expect(screen.queryByTestId("leaflet-map-canvas")).not.toBeInTheDocument();
  });

  it("stays on 2D Leaflet and displays calm notice when WebGL2 is unavailable", async () => {
    mockWebGL2Context(false);
    renderCockpit();

    fireEvent.click(screen.getByTestId("view-toggle-3d"));

    expect(screen.getByTestId("leaflet-map-canvas")).toBeInTheDocument();
    expect(screen.queryByTestId("maplibre-3d-canvas")).not.toBeInTheDocument();
    expect(screen.getByTestId("map-fallback-notice")).toHaveTextContent(
      "3D terrain view is unavailable on this device. Showing 2D corridor map."
    );
  });

  it("blocks 3D entry and auto-falls back to 2D when Battery-Saver Trail Mode activates", async () => {
    mockWebGL2Context(true);
    renderCockpit();

    fireEvent.click(screen.getByTestId("view-toggle-3d"));
    expect(
      await screen.findByTestId("maplibre-3d-canvas", undefined, {
        timeout: 3000,
      })
    ).toBeInTheDocument();

    act(() => {
      usePreferencesStore.getState().setTrailMode(true);
    });

    await waitFor(() => {
      expect(screen.getByTestId("leaflet-map-canvas")).toBeInTheDocument();
    });
    expect(screen.getByTestId("map-fallback-notice")).toHaveTextContent(
      "3D terrain pauses automatically in Battery-Saver Trail Mode."
    );

    fireEvent.click(screen.getByTestId("view-toggle-3d"));
    expect(screen.getByTestId("leaflet-map-canvas")).toBeInTheDocument();
    expect(screen.queryByTestId("maplibre-3d-canvas")).not.toBeInTheDocument();
  });

  it("recovers cleanly to 2D Leaflet on webglcontextlost while preserving active corridor", async () => {
    mockWebGL2Context(true);
    renderCockpit();

    await waitFor(() => {
      expect(
        screen.getByTestId("corridor-chip-nh10-rangpo-gangtok")
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("view-toggle-3d"));
    expect(
      await screen.findByTestId("maplibre-3d-canvas", undefined, {
        timeout: 3000,
      })
    ).toBeInTheDocument();

    act(() => {
      maplibreHarness.canvas.dispatchEvent(
        new Event("webglcontextlost", { cancelable: true })
      );
    });

    await waitFor(() => {
      expect(screen.getByTestId("leaflet-map-canvas")).toBeInTheDocument();
    });
    expect(screen.getByTestId("leaflet-map-canvas")).toHaveAttribute(
      "data-active-corridor-id",
      "nh10-rangpo-gangtok"
    );
    expect(screen.getByTestId("map-fallback-notice")).toHaveTextContent(
      "3D terrain view paused on this device. Showing 2D corridor map."
    );
  });
});
