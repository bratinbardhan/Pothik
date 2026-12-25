import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pothikApi } from "@/api/client";
import type { ProactiveCheckResponse, RoutePlanResponse } from "@/api/types";
import { PothikMotionProvider } from "@/design-system/motion";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useTripStore } from "@/store/useTripStore";
import * as packManager from "@/sync/corridorPackManager";
import { registerServiceWorker } from "@/sync/registerServiceWorker";
import { normalizeCorridorsFromPlan } from "../corridorGeometry";
import { LiveCockpitPage } from "../LiveCockpitPage";
import MapLibre3DCanvas from "../MapLibre3DCanvas";
import OfflinePacksSheet from "../OfflinePacksSheet";

interface MockLeafletLayerGroup {
  addTo: ReturnType<typeof vi.fn>;
  clearLayers: ReturnType<typeof vi.fn>;
}

interface MockLeafletRectangle {
  bounds: [[number, number], [number, number]];
  options: Record<string, unknown>;
  bindTooltip: ReturnType<typeof vi.fn>;
  addTo: ReturnType<typeof vi.fn>;
}

const leafletHarness = vi.hoisted(() => {
  const layerGroups: MockLeafletLayerGroup[] = [];
  const rectangles: MockLeafletRectangle[] = [];

  const mockMap = {
    fitBounds: vi.fn(),
    remove: vi.fn(),
    removeLayer: vi.fn(),
  };

  const layerGroupFactory = vi.fn((): MockLeafletLayerGroup => {
    const group: MockLeafletLayerGroup = {
      addTo: vi.fn().mockReturnThis(),
      clearLayers: vi.fn(),
    };
    layerGroups.push(group);
    return group;
  });

  const rectangleFactory = vi.fn(
    (
      bounds: [[number, number], [number, number]],
      options: Record<string, unknown>
    ): MockLeafletRectangle => {
      const rect: MockLeafletRectangle = {
        bounds,
        options,
        bindTooltip: vi.fn().mockReturnThis(),
        addTo: vi.fn().mockReturnThis(),
      };
      rectangles.push(rect);
      return rect;
    }
  );

  const shape = {
    bindTooltip: vi.fn().mockReturnThis(),
    on: vi.fn().mockReturnThis(),
    addTo: vi.fn().mockReturnThis(),
  };

  const reset = (): void => {
    layerGroups.length = 0;
    rectangles.length = 0;
    mockMap.fitBounds.mockClear();
    mockMap.remove.mockClear();
    mockMap.removeLayer.mockClear();
    layerGroupFactory.mockClear();
    rectangleFactory.mockClear();
  };

  return {
    layerGroups,
    rectangles,
    mockMap,
    layerGroupFactory,
    rectangleFactory,
    shape,
    reset,
  };
});

interface MockMapLibreSource {
  type: string;
  data?: unknown;
  setData: ReturnType<typeof vi.fn>;
  setTiles: ReturnType<typeof vi.fn>;
}

type MapEventHandler = (event?: unknown) => void;

const maplibreHarness = vi.hoisted(() => {
  const canvas = document.createElement("canvas");
  const sources = new Map<string, MockMapLibreSource>();
  const layers: Record<string, unknown>[] = [];
  const handlers = new Map<string, MapEventHandler[]>();

  const mockMap = {
    getCanvas: () => canvas,
    addControl: vi.fn(),
    addSource: vi.fn((id: string, spec: Record<string, unknown>) => {
      const src: MockMapLibreSource = {
        type: typeof spec.type === "string" ? spec.type : "geojson",
        data: spec.data,
        setData: vi.fn((next: unknown) => {
          src.data = next;
        }),
        setTiles: vi.fn(),
      };
      sources.set(id, src);
    }),
    getSource: vi.fn((id: string) => sources.get(id)),
    addLayer: vi.fn((spec: Record<string, unknown>) => {
      layers.push(spec);
    }),
    setTerrain: vi.fn(),
    setSky: vi.fn(),
    fitBounds: vi.fn(),
    on: vi.fn(
      (
        event: string,
        layerOrHandler: string | MapEventHandler,
        maybeHandler?: MapEventHandler
      ) => {
        const key =
          typeof layerOrHandler === "string"
            ? `${event}:${layerOrHandler}`
            : event;
        const handler =
          typeof layerOrHandler === "function" ? layerOrHandler : maybeHandler;
        if (!handler) return;
        const list = handlers.get(key) ?? [];
        list.push(handler);
        handlers.set(key, list);
      }
    ),
    remove: vi.fn(),
  };

  const MapConstructor = vi.fn(function MockMap() {
    sources.set("osm-base", {
      type: "raster",
      setData: vi.fn(),
      setTiles: vi.fn(),
    });
    return mockMap;
  });

  const NavControlConstructor = vi.fn(function MockNavControl() {
    return {};
  });

  const emit = (event: string): void => {
    const list = handlers.get(event) ?? [];
    for (const fn of list) fn();
  };

  const reset = (): void => {
    sources.clear();
    layers.length = 0;
    handlers.clear();
    mockMap.addSource.mockClear();
    mockMap.getSource.mockClear();
    mockMap.addLayer.mockClear();
    mockMap.fitBounds.mockClear();
    mockMap.remove.mockClear();
    MapConstructor.mockClear();
    NavControlConstructor.mockClear();
  };

  return {
    sources,
    layers,
    MapConstructor,
    NavControlConstructor,
    emit,
    reset,
  };
});

vi.mock("leaflet", () => ({
  default: {
    map: vi.fn(() => leafletHarness.mockMap),
    control: { zoom: vi.fn(() => ({ addTo: vi.fn().mockReturnThis() })) },
    layerGroup: leafletHarness.layerGroupFactory,
    tileLayer: vi.fn(() => ({ addTo: vi.fn().mockReturnThis() })),
    polyline: vi.fn(() => leafletHarness.shape),
    circleMarker: vi.fn(() => leafletHarness.shape),
    rectangle: leafletHarness.rectangleFactory,
  },
}));

vi.mock("maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url", () => ({
  default: "mock-maplibre-worker-url",
}));

vi.mock("maplibre-gl", () => ({
  Map: maplibreHarness.MapConstructor,
  NavigationControl: maplibreHarness.NavControlConstructor,
  setWorkerUrl: vi.fn(),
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
    destination: "Darjeeling",
    origin_resolved: { name: "Siliguri", lat: 26.7271, lng: 88.3953 },
    destination_resolved: { name: "Darjeeling", lat: 27.041, lng: 88.2663 },
    routing_source: "regional-profiles",
    data_quality: "verified",
    detour_notice: "",
    active_route_id: "rohini-corridor",
    routes: [
      {
        id: "rohini-corridor",
        name: "Rohini Road via Kurseong",
        is_primary: true,
        is_recommended: true,
        blocked: false,
        block_reason: "",
        distance_km: 68,
        duration_min: 165,
        slope_grade: "Moderate",
        landslide_risk: "Low",
        vehicle_note: "Smooth tarmac.",
        highlights: ["Rohini Viewpoint"],
        coordinates: [
          [26.7271, 88.3953],
          [26.8821, 88.2789],
          [27.041, 88.2663],
        ],
      },
    ],
    enroute_stops: [],
    constraint_report: {
      status: "verified",
      summary: "All rules clear.",
      checks_passed: ["Daylight clear"],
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

function makeClearProactive(): ProactiveCheckResponse {
  return {
    status: "clear",
    summary: "Clear weather.",
    checked_at_ist: "25 Dec 2026, 04:35 PM IST",
    source: "forecast",
    triggers: [],
    recommended_actions: [],
    total_inr_delta_estimate: 0,
    constraint_report: makeMockRoutePlan().constraint_report,
  };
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
  leafletHarness.reset();
  maplibreHarness.reset();
  window.localStorage.clear();
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  usePreferencesStore.getState().reset();
  useTripStore.getState().setTripParams({
    origin: "Siliguri",
    destination: "Darjeeling",
  });
  useTripStore.getState().setRoutePlan(makeMockRoutePlan());
  vi.spyOn(pothikApi, "planRoutes").mockResolvedValue(makeMockRoutePlan());
  vi.spyOn(pothikApi, "checkProactiveDisruptions").mockResolvedValue(
    makeClearProactive()
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
  delete (window as unknown as { Capacitor?: unknown }).Capacitor;
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  usePreferencesStore.getState().reset();
});

describe("Visual Bounded Offline Corridor Map Packs (Phase 4D / F25)", () => {
  it("lazy-mounts OfflinePacksSheet from LiveCockpitPage showing all 6 bounded regional packs", async () => {
    renderCockpit();

    expect(screen.queryByTestId("tactile-sheet-content")).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId("open-offline-packs-btn"));

    expect(
      await screen.findByText("Offline Corridor Map Packs", undefined, {
        timeout: 3000,
      })
    ).toBeInTheDocument();

    for (const pack of packManager.CURATED_CORRIDOR_PACKS) {
      expect(
        screen.getByTestId(`offline-pack-card-${pack.id}`)
      ).toBeInTheDocument();
    }
    expect(screen.getByText("Matches Current Trip")).toBeInTheDocument();
  });

  it("draws dashed Muga Gold L.rectangle footprint on Leaflet when Preview Footprint is clicked", async () => {
    renderCockpit();

    fireEvent.click(screen.getByTestId("open-offline-packs-btn"));
    const previewBtn = await screen.findByTestId(
      "preview-pack-btn-siliguri_darjeeling",
      undefined,
      { timeout: 3000 }
    );
    fireEvent.click(previewBtn);

    expect(screen.getByTestId("leaflet-map-canvas")).toHaveAttribute(
      "data-pack-preview",
      "active"
    );
    expect(leafletHarness.rectangleFactory).toHaveBeenCalledTimes(1);
    expect(leafletHarness.rectangles[0]?.options).toEqual(
      expect.objectContaining({
        color: "#C97A1B",
        dashArray: "6 5",
        fillColor: "#C97A1B",
        fillOpacity: 0.12,
      })
    );
    expect(screen.getByTestId("pack-preview-banner")).toHaveTextContent(
      "Previewing offline map area"
    );

    fireEvent.click(screen.getByTestId("clear-pack-preview-btn"));
    expect(screen.getByTestId("leaflet-map-canvas")).toHaveAttribute(
      "data-pack-preview",
      "none"
    );
  });

  it("renders pack-preview-source GeoJSON polygon in [lng, lat] order on MapLibre3DCanvas", () => {
    const corridors = normalizeCorridorsFromPlan(
      makeMockRoutePlan(),
      "Siliguri",
      "Darjeeling"
    );
    const bounds: packManager.CorridorPackBounds = {
      south: 26.68,
      west: 88.2,
      north: 27.08,
      east: 88.5,
    };

    render(
      <PothikMotionProvider reducedMotion="always">
        <MapLibre3DCanvas
          corridors={corridors}
          activeCorridorId="rohini-corridor"
          layerMode="street"
          waypoints={[]}
          travelMonth={11}
          departureHour="08:00"
          recenterNonce={0}
          packPreviewBounds={bounds}
        />
      </PothikMotionProvider>
    );

    act(() => {
      maplibreHarness.emit("load");
    });

    expect(screen.getByTestId("maplibre-3d-canvas")).toHaveAttribute(
      "data-pack-preview",
      "active"
    );
    const previewSource = maplibreHarness.sources.get("pack-preview-source");
    expect(previewSource).toBeDefined();
    expect(previewSource?.data).toEqual(
      expect.objectContaining({
        type: "FeatureCollection",
        features: [
          expect.objectContaining({
            geometry: {
              type: "Polygon",
              coordinates: [
                [
                  [88.2, 26.68],
                  [88.5, 26.68],
                  [88.5, 27.08],
                  [88.2, 27.08],
                  [88.2, 26.68],
                ],
              ],
            },
          }),
        ],
      })
    );
  });

  it("downloads a pack, shows Saved Offline, and bumps capsuleReadySteps to >= 2", async () => {
    const savedRecord: packManager.SavedCorridorPackRecord = {
      packId: "siliguri_darjeeling",
      savedAt: "2026-12-25T11:00:00.000Z",
      tileCount: 42,
      downloadedCount: 42,
      failedCount: 0,
      estimatedMb: 0.9,
      tileUrls: ["https://tile.openstreetmap.org/10/763/433.png"],
    };

    let currentSaved: packManager.SavedCorridorPackRecord[] = [];
    vi.spyOn(packManager, "isOfflineTileStorageSupported").mockReturnValue(true);
    vi.spyOn(packManager, "listSavedCorridorPacks").mockImplementation(
      () => currentSaved
    );
    vi.spyOn(packManager, "downloadCorridorPack").mockImplementation(
      async (_packId, opts) => {
        opts?.onProgress?.({
          packId: "siliguri_darjeeling",
          completed: 21,
          failed: 0,
          total: 42,
          percent: 50,
        });
        currentSaved = [savedRecord];
        opts?.onProgress?.({
          packId: "siliguri_darjeeling",
          completed: 42,
          failed: 0,
          total: 42,
          percent: 100,
        });
        return savedRecord;
      }
    );

    const onSavedPacksChanged = vi.fn();
    render(
      <OfflinePacksSheet
        open
        onOpenChange={vi.fn()}
        activeDestination="Darjeeling"
        previewPackId={null}
        onPreviewBounds={vi.fn()}
        onSavedPacksChanged={onSavedPacksChanged}
      />
    );

    fireEvent.click(screen.getByTestId("download-pack-btn-siliguri_darjeeling"));

    await waitFor(() => {
      expect(
        screen.getByTestId("offline-pack-card-siliguri_darjeeling")
      ).toHaveTextContent("Saved Offline");
    });
    expect(screen.getByText("1 of 6")).toBeInTheDocument();
    expect(onSavedPacksChanged).toHaveBeenCalledWith(1);
    expect(useConnectivityStore.getState().capsuleReadySteps).toBeGreaterThanOrEqual(
      2
    );
  });

  it("cancels an in-flight download cleanly via AbortController and resets state", async () => {
    vi.spyOn(packManager, "isOfflineTileStorageSupported").mockReturnValue(true);
    vi.spyOn(packManager, "listSavedCorridorPacks").mockReturnValue([]);
    vi.spyOn(packManager, "downloadCorridorPack").mockImplementation(
      (_packId, opts) =>
        new Promise((_resolve, reject) => {
          opts?.signal?.addEventListener("abort", () => {
            const err = new Error("Cancelled");
            err.name = "AbortError";
            reject(err);
          });
        })
    );

    render(
      <OfflinePacksSheet
        open
        onOpenChange={vi.fn()}
        activeDestination="Darjeeling"
        previewPackId={null}
        onPreviewBounds={vi.fn()}
      />
    );

    fireEvent.click(screen.getByTestId("download-pack-btn-siliguri_darjeeling"));

    const cancelBtn = await screen.findByTestId(
      "cancel-pack-btn-siliguri_darjeeling"
    );
    fireEvent.click(cancelBtn);

    expect(
      await screen.findByTestId("offline-packs-status-notice")
    ).toHaveTextContent("Download cancelled");
    expect(
      screen.getByTestId("offline-pack-card-siliguri_darjeeling")
    ).toHaveTextContent("Not Downloaded");
  });

  it("removes a saved pack and surfaces shared-tile preservation notice", async () => {
    let currentSaved: packManager.SavedCorridorPackRecord[] = [
      {
        packId: "siliguri_darjeeling",
        savedAt: "2026-12-25T11:00:00.000Z",
        tileCount: 42,
        downloadedCount: 42,
        failedCount: 0,
        estimatedMb: 0.9,
        tileUrls: ["https://tile.openstreetmap.org/10/763/433.png"],
      },
    ];

    vi.spyOn(packManager, "isOfflineTileStorageSupported").mockReturnValue(true);
    vi.spyOn(packManager, "listSavedCorridorPacks").mockImplementation(
      () => currentSaved
    );
    vi.spyOn(packManager, "deleteCorridorPack").mockImplementation(async () => {
      currentSaved = [];
      return { removedTiles: 19, preservedSharedTiles: 23 };
    });

    render(
      <OfflinePacksSheet
        open
        onOpenChange={vi.fn()}
        activeDestination="Darjeeling"
        previewPackId={null}
        onPreviewBounds={vi.fn()}
      />
    );

    fireEvent.click(screen.getByTestId("remove-pack-btn-siliguri_darjeeling"));

    expect(
      await screen.findByTestId("offline-packs-status-notice")
    ).toHaveTextContent(
      "Removed 19 tiles (23 shared corridor tiles preserved)."
    );
    expect(screen.getByText("0 of 6")).toBeInTheDocument();
  });

  it("displays calm advisory notice and disables downloads when offline storage is unavailable", () => {
    vi.spyOn(packManager, "isOfflineTileStorageSupported").mockReturnValue(
      false
    );
    vi.spyOn(packManager, "listSavedCorridorPacks").mockReturnValue([]);

    render(
      <OfflinePacksSheet
        open
        onOpenChange={vi.fn()}
        activeDestination="Darjeeling"
        previewPackId={null}
        onPreviewBounds={vi.fn()}
      />
    );

    expect(
      screen.getByText(
        "Offline map storage is unavailable in this private browsing window. Live viewing remains active whenever signal returns."
      )
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("download-pack-btn-siliguri_darjeeling")
    ).toBeDisabled();
  });

  it("skips service worker registration gracefully when unsupported or inside Capacitor native shell", async () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(
      navigator,
      "serviceWorker"
    );

    try {
      Object.defineProperty(navigator, "serviceWorker", {
        configurable: true,
        value: undefined,
      });
      const unsupportedResult = await registerServiceWorker();
      expect(unsupportedResult).toBeNull();

      const registerMock = vi.fn();
      Object.defineProperty(navigator, "serviceWorker", {
        configurable: true,
        value: { register: registerMock },
      });
      (
        window as unknown as { Capacitor?: { isNativePlatform: () => boolean } }
      ).Capacitor = {
        isNativePlatform: () => true,
      };

      const nativeResult = await registerServiceWorker();
      expect(nativeResult).toBeNull();
      expect(registerMock).not.toHaveBeenCalled();

      delete (window as unknown as { Capacitor?: unknown }).Capacitor;
      const webRegistration = { scope: "/" } as ServiceWorkerRegistration;
      registerMock.mockResolvedValueOnce(webRegistration);
      const webResult = await registerServiceWorker();
      expect(webResult).toBe(webRegistration);
      expect(registerMock).toHaveBeenCalledWith("/sw.js", { scope: "/" });
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(navigator, "serviceWorker", originalDescriptor);
      } else {
        delete (navigator as unknown as { serviceWorker?: unknown })
          .serviceWorker;
      }
    }
  });
});
