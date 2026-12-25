import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, pothikApi } from "@/api/client";
import type { RoutePlanResponse } from "@/api/types";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useTripStore } from "@/store/useTripStore";
import {
  computeCorridorBounds,
  DEFAULT_CORRIDOR_BOUNDS,
  filterWaypointsNearCorridor,
  haversineKm,
  normalizeCorridorsFromPlan,
  REGIONAL_COCKPIT_WAYPOINTS,
  TILE_LAYER_CONFIG,
} from "../corridorGeometry";
import { LeafletMapCanvas } from "../LeafletMapCanvas";
import { LiveCockpitPage } from "../LiveCockpitPage";

interface MockLayerGroup {
  addTo: ReturnType<typeof vi.fn>;
  clearLayers: ReturnType<typeof vi.fn>;
}

interface MockTileLayer {
  url: string;
  options: Record<string, unknown>;
  addTo: ReturnType<typeof vi.fn>;
}

interface MockPolyline {
  points: [number, number][];
  options: Record<string, unknown>;
  bindTooltip: ReturnType<typeof vi.fn>;
  on: ReturnType<typeof vi.fn>;
  addTo: ReturnType<typeof vi.fn>;
  handlers: Record<string, () => void>;
}

interface MockCircleMarker {
  latlng: [number, number];
  options: Record<string, unknown>;
  bindTooltip: ReturnType<typeof vi.fn>;
  on: ReturnType<typeof vi.fn>;
  addTo: ReturnType<typeof vi.fn>;
  handlers: Record<string, () => void>;
}

const leafletHarness = vi.hoisted(() => {
  const layerGroups: MockLayerGroup[] = [];
  const tileLayers: MockTileLayer[] = [];
  const polylines: MockPolyline[] = [];
  const circleMarkers: MockCircleMarker[] = [];

  const mockMap = {
    fitBounds: vi.fn(),
    remove: vi.fn(),
    removeLayer: vi.fn(),
  };

  const zoomControl = {
    addTo: vi.fn().mockReturnThis(),
  };

  const mapFactory = vi.fn(() => mockMap);
  const zoomFactory = vi.fn(() => zoomControl);

  const layerGroupFactory = vi.fn((): MockLayerGroup => {
    const group: MockLayerGroup = {
      addTo: vi.fn().mockReturnThis(),
      clearLayers: vi.fn(),
    };
    layerGroups.push(group);
    return group;
  });

  const tileLayerFactory = vi.fn(
    (url: string, options: Record<string, unknown>): MockTileLayer => {
      const layer: MockTileLayer = {
        url,
        options,
        addTo: vi.fn().mockReturnThis(),
      };
      tileLayers.push(layer);
      return layer;
    }
  );

  const polylineFactory = vi.fn(
    (
      points: [number, number][],
      options: Record<string, unknown>
    ): MockPolyline => {
      const handlers: Record<string, () => void> = {};
      const poly: MockPolyline = {
        points,
        options,
        handlers,
        bindTooltip: vi.fn().mockReturnThis(),
        on: vi.fn((event: string, handler: () => void) => {
          handlers[event] = handler;
          return poly;
        }),
        addTo: vi.fn().mockReturnThis(),
      };
      polylines.push(poly);
      return poly;
    }
  );

  const circleMarkerFactory = vi.fn(
    (
      latlng: [number, number],
      options: Record<string, unknown>
    ): MockCircleMarker => {
      const handlers: Record<string, () => void> = {};
      const marker: MockCircleMarker = {
        latlng,
        options,
        handlers,
        bindTooltip: vi.fn().mockReturnThis(),
        on: vi.fn((event: string, handler: () => void) => {
          handlers[event] = handler;
          return marker;
        }),
        addTo: vi.fn().mockReturnThis(),
      };
      circleMarkers.push(marker);
      return marker;
    }
  );

  const reset = (): void => {
    layerGroups.length = 0;
    tileLayers.length = 0;
    polylines.length = 0;
    circleMarkers.length = 0;
    mockMap.fitBounds.mockClear();
    mockMap.remove.mockClear();
    mockMap.removeLayer.mockClear();
    zoomControl.addTo.mockClear();
    mapFactory.mockClear();
    zoomFactory.mockClear();
    layerGroupFactory.mockClear();
    tileLayerFactory.mockClear();
    polylineFactory.mockClear();
    circleMarkerFactory.mockClear();
  };

  return {
    layerGroups,
    tileLayers,
    polylines,
    circleMarkers,
    mockMap,
    zoomControl,
    mapFactory,
    zoomFactory,
    layerGroupFactory,
    tileLayerFactory,
    polylineFactory,
    circleMarkerFactory,
    reset,
  };
});

const hapticSpies = vi.hoisted(() => ({
  triggerLightTick: vi.fn(async () => true),
}));

vi.mock("leaflet", () => ({
  default: {
    map: leafletHarness.mapFactory,
    control: {
      zoom: leafletHarness.zoomFactory,
    },
    layerGroup: leafletHarness.layerGroupFactory,
    tileLayer: leafletHarness.tileLayerFactory,
    polyline: leafletHarness.polylineFactory,
    circleMarker: leafletHarness.circleMarkerFactory,
  },
}));

vi.mock("@/design-system/haptics", () => ({
  triggerLightTick: hapticSpies.triggerLightTick,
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
        vehicle_note: "Main Sikkim lifeline; allow 45 min buffer at Rangpo.",
        highlights: ["Sevoke Bridge", "Rangpo Gate", "Singtam Valley"],
        coordinates: [
          [26.7271, 88.3953],
          [26.8842, 88.4728],
          [27.1756, 88.5318],
          [27.3314, 88.6138],
        ],
      },
      {
        id: "kalimpong-pedong-reshi",
        name: "Kalimpong - Pedong - Reshi Alternate",
        is_primary: false,
        is_recommended: false,
        blocked: false,
        block_reason: "",
        distance_km: 134,
        duration_min: 310,
        slope_grade: "Moderate Hill Ridge",
        landslide_risk: "Low",
        vehicle_note: "Reliable bypass when lower NH10 canyon slows.",
        highlights: ["Kalimpong Deolo", "Pedong Cross Hill"],
        coordinates: [
          [26.7271, 88.3953],
          [27.0594, 88.4695],
          [27.152, 88.612],
          [27.3314, 88.6138],
        ],
      },
    ],
    enroute_stops: [],
    constraint_report: {
      status: "verified",
      summary: "Corridor timing and handoff requirements clear.",
      checks_passed: ["Daylight transit window verified"],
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

function renderLiveCockpit() {
  return render(
    <MemoryRouter>
      <LiveCockpitPage />
    </MemoryRouter>
  );
}

beforeEach(() => {
  leafletHarness.reset();
  hapticSpies.triggerLightTick.mockClear();
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  usePreferencesStore.getState().reset();
  useTripStore.getState().setTripParams({
    origin: "Siliguri",
    destination: "Gangtok",
  });
  vi.spyOn(pothikApi, "planRoutes").mockResolvedValue(makeMockRoutePlan());
});

afterEach(() => {
  vi.restoreAllMocks();
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  usePreferencesStore.getState().reset();
});

describe("Live Map Cockpit (Phase 4A)", () => {
  it("normalizes backend RoutePlanResponse corridors and synthesizes offline fallbacks", () => {
    const plan = makeMockRoutePlan();
    const parsed = normalizeCorridorsFromPlan(plan, "Siliguri", "Gangtok");

    expect(parsed).toHaveLength(2);
    expect(parsed[0]?.id).toBe("nh10-rangpo-gangtok");
    expect(parsed[0]?.distanceKm).toBe(114);
    expect(parsed[0]?.durationMinutes).toBe(255);
    expect(parsed[0]?.riskLevel).toBe("moderate");
    expect(parsed[0]?.borderHandoffHub).toBe("Rangpo Checkpost");
    expect(parsed[1]?.borderHandoffHub).toBe("Reshi / Pedong Crossing");

    const fallback = normalizeCorridorsFromPlan(null, "Siliguri", "Gangtok");
    expect(fallback.length).toBeGreaterThanOrEqual(2);
    expect(fallback[0]?.borderHandoffHub).toBe("Rangpo Checkpost");
    expect(fallback[0]?.points.length).toBeGreaterThanOrEqual(4);
    expect(fallback[1]?.isPrimary).toBe(false);
  });

  it("computes finite haversine distances, nearby waypoints, and regional bounds", () => {
    const siliguriToGangtokKm = haversineKm(
      [26.7271, 88.3953],
      [27.3314, 88.6138]
    );
    expect(siliguriToGangtokKm).toBeGreaterThan(60);
    expect(siliguriToGangtokKm).toBeLessThan(85);

    const [primary] = normalizeCorridorsFromPlan(null, "Siliguri", "Gangtok");
    expect(primary).toBeDefined();
    if (!primary) return;

    const filtered = filterWaypointsNearCorridor(primary, [
      "checkpost",
      "hospital",
    ]);
    expect(filtered.length).toBeGreaterThan(0);
    expect(
      filtered.every(
        (wp) => wp.category === "checkpost" || wp.category === "hospital"
      )
    ).toBe(true);
    expect(filtered.some((wp) => wp.id === "chk_rangpo")).toBe(true);

    expect(filterWaypointsNearCorridor(primary, [])).toEqual([]);

    const bounds = computeCorridorBounds([primary]);
    expect(bounds[0][0]).toBeLessThan(bounds[1][0]);
    expect(bounds[0][1]).toBeLessThan(bounds[1][1]);
    expect(computeCorridorBounds([])).toEqual(DEFAULT_CORRIDOR_BOUNDS);
  });

  it("initializes Leaflet map with isolated layer groups and cleans up on unmount", () => {
    const corridors = normalizeCorridorsFromPlan(null, "Siliguri", "Gangtok");
    const waypoints = REGIONAL_COCKPIT_WAYPOINTS.slice(0, 3);

    const { unmount } = render(
      <LeafletMapCanvas
        corridors={corridors}
        activeCorridorId={corridors[0]?.id ?? null}
        layerMode="street"
        waypoints={waypoints}
        recenterNonce={0}
      />
    );

    expect(leafletHarness.mapFactory).toHaveBeenCalledTimes(1);
    expect(leafletHarness.zoomFactory).toHaveBeenCalledWith({
      position: "bottomright",
    });
    expect(leafletHarness.layerGroupFactory).toHaveBeenCalledTimes(2);
    expect(leafletHarness.polylines).toHaveLength(corridors.length);
    // 2 endpoint markers (start + destination) + 3 waypoint markers
    expect(leafletHarness.circleMarkers).toHaveLength(5);
    expect(leafletHarness.mockMap.fitBounds).toHaveBeenCalledTimes(1);

    const corridorGroup = leafletHarness.layerGroups[0];
    const waypointGroup = leafletHarness.layerGroups[1];
    expect(corridorGroup).toBeDefined();
    expect(waypointGroup).toBeDefined();

    unmount();

    expect(corridorGroup?.clearLayers).toHaveBeenCalled();
    expect(waypointGroup?.clearLayers).toHaveBeenCalled();
    expect(leafletHarness.mockMap.remove).toHaveBeenCalledTimes(1);
  });

  it("swaps Street to OpenTopoMap tile layer without recreating map or corridor layers", () => {
    const corridors = normalizeCorridorsFromPlan(null, "Siliguri", "Gangtok");
    const waypoints = REGIONAL_COCKPIT_WAYPOINTS.slice(0, 2);

    const { rerender } = render(
      <LeafletMapCanvas
        corridors={corridors}
        activeCorridorId={corridors[0]?.id ?? null}
        layerMode="street"
        waypoints={waypoints}
        recenterNonce={0}
      />
    );

    expect(leafletHarness.tileLayers).toHaveLength(1);
    expect(leafletHarness.tileLayers[0]?.url).toBe(TILE_LAYER_CONFIG.street.url);

    const corridorGroup = leafletHarness.layerGroups[0];
    const corridorClearsBefore = corridorGroup?.clearLayers.mock.calls.length ?? 0;

    rerender(
      <LeafletMapCanvas
        corridors={corridors}
        activeCorridorId={corridors[0]?.id ?? null}
        layerMode="topo"
        waypoints={waypoints}
        recenterNonce={0}
      />
    );

    expect(leafletHarness.mapFactory).toHaveBeenCalledTimes(1);
    expect(leafletHarness.mockMap.removeLayer).toHaveBeenCalledTimes(1);
    expect(leafletHarness.tileLayers).toHaveLength(2);
    expect(leafletHarness.tileLayers[1]?.url).toBe(TILE_LAYER_CONFIG.topo.url);
    expect(corridorGroup?.clearLayers.mock.calls.length).toBe(corridorClearsBefore);
  });

  it("renders full-bleed map stage, corridor HUD, layer toggles, and filter chips", async () => {
    renderLiveCockpit();

    expect(screen.getByTestId("live-cockpit-stage")).toBeInTheDocument();
    expect(screen.getByTestId("leaflet-map-canvas")).toHaveAttribute(
      "data-layer-mode",
      "street"
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Siliguri"
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Gangtok"
    );
    expect(screen.getByTestId("layer-toggle-street")).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(screen.getByTestId("layer-toggle-topo")).toHaveAttribute(
      "aria-pressed",
      "false"
    );
    expect(screen.getByTestId("waypoint-filter-checkpost")).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(screen.getByTestId("waypoint-filter-atm")).toHaveAttribute(
      "aria-pressed",
      "false"
    );

    await waitFor(() => {
      expect(
        screen.getByTestId("corridor-chip-kalimpong-pedong-reshi")
      ).toBeInTheDocument();
    });
  });

  it("switches to Terrain Topo mode and fires a light haptic tick", async () => {
    renderLiveCockpit();

    const topoButton = screen.getByTestId("layer-toggle-topo");
    fireEvent.click(topoButton);

    expect(screen.getByTestId("leaflet-map-canvas")).toHaveAttribute(
      "data-layer-mode",
      "topo"
    );
    expect(topoButton).toHaveAttribute("aria-pressed", "true");
    expect(hapticSpies.triggerLightTick).toHaveBeenCalled();

    await waitFor(() => {
      expect(leafletHarness.tileLayers.some((t) => t.url === TILE_LAYER_CONFIG.topo.url)).toBe(true);
    });
  });

  it("updates activeCorridorId in trip store and redraws corridor layer on chip click", async () => {
    renderLiveCockpit();

    const altChip = await screen.findByTestId(
      "corridor-chip-kalimpong-pedong-reshi"
    );
    const corridorGroup = leafletHarness.layerGroups[0];
    const clearsBefore = corridorGroup?.clearLayers.mock.calls.length ?? 0;

    fireEvent.click(altChip);

    expect(useTripStore.getState().activeCorridorId).toBe(
      "kalimpong-pedong-reshi"
    );
    expect(screen.getByTestId("leaflet-map-canvas")).toHaveAttribute(
      "data-active-corridor-id",
      "kalimpong-pedong-reshi"
    );
    expect(corridorGroup?.clearLayers.mock.calls.length).toBeGreaterThan(
      clearsBefore
    );
  });

  it("updates waypoint markers when toggling ATM and Dead Zone filter chips", async () => {
    renderLiveCockpit();

    await waitFor(() => {
      expect(
        screen.getByTestId("corridor-chip-nh10-rangpo-gangtok")
      ).toBeInTheDocument();
    });

    const canvas = screen.getByTestId("leaflet-map-canvas");
    const countBefore = Number(canvas.getAttribute("data-waypoint-count"));
    expect(countBefore).toBeGreaterThan(0);

    fireEvent.click(screen.getByTestId("waypoint-filter-atm"));
    const countAfterAddingAtms = Number(
      canvas.getAttribute("data-waypoint-count")
    );
    expect(countAfterAddingAtms).toBeGreaterThan(countBefore);

    fireEvent.click(screen.getByTestId("waypoint-filter-dead_zone"));
    const countAfterRemovingDeadZones = Number(
      canvas.getAttribute("data-waypoint-count")
    );
    expect(countAfterRemovingDeadZones).toBeLessThan(countAfterAddingAtms);
  });

  it("lazy-mounts CorridorDetailSheet with distance, duration, handoff, and waypoints", async () => {
    renderLiveCockpit();

    await waitFor(() => {
      expect(
        screen.getByTestId("corridor-chip-nh10-rangpo-gangtok")
      ).toBeInTheDocument();
    });

    expect(screen.queryByTestId("tactile-sheet-content")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("open-corridor-sheet"));

    expect(
      await screen.findByText(
        "Corridor Brief & Field Waypoints",
        undefined,
        { timeout: 3000 }
      )
    ).toBeInTheDocument();
    expect(screen.getByText("114")).toBeInTheDocument();
    expect(screen.getByText("~4h 15m")).toBeInTheDocument();
    expect(
      screen.getByText("State Taxi Handoff at Rangpo Checkpost")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Rangpo Checkpost (WB-SK Border)")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Adjust in Trip Studio/i })
    ).toHaveAttribute("href", "/plan");
    expect(
      screen.getByRole("link", { name: /Open Permit Desk/i })
    ).toHaveAttribute("href", "/permits");
  });

  it("falls back calmly to offline corridor map when planRoutes rejects offline", async () => {
    vi.spyOn(pothikApi, "planRoutes").mockRejectedValueOnce(
      new ApiClientError({
        code: "OFFLINE",
        isOffline: true,
        userMessage: "You appear to be offline.",
      })
    );

    renderLiveCockpit();

    expect(
      await screen.findByText("Offline Corridor View")
    ).toBeInTheDocument();
    expect(screen.getByTestId("leaflet-map-canvas")).toBeInTheDocument();
    expect(
      screen.getByTestId("corridor-chip-nh10-rangpo-gangtok")
    ).toBeInTheDocument();
    expect(leafletHarness.polylines.length).toBeGreaterThanOrEqual(2);
  });

  it("recenters map bounds and opens selected waypoint detail banner on marker click", async () => {
    renderLiveCockpit();

    await waitFor(() => {
      expect(
        screen.getByTestId("corridor-chip-nh10-rangpo-gangtok")
      ).toBeInTheDocument();
    });

    const fitCallsBefore = leafletHarness.mockMap.fitBounds.mock.calls.length;
    fireEvent.click(screen.getByTestId("recenter-map-button"));
    expect(leafletHarness.mockMap.fitBounds.mock.calls.length).toBe(
      fitCallsBefore + 1
    );

    const waypointMarker = [...leafletHarness.circleMarkers]
      .reverse()
      .find((marker) => marker.handlers.click !== undefined);
    expect(waypointMarker).toBeDefined();
    act(() => {
      waypointMarker?.handlers.click?.();
    });

    const banner = await screen.findByTestId("selected-waypoint-banner");
    expect(banner).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Details" }));

    expect(
      await screen.findByLabelText("Selected waypoint detail", undefined, {
        timeout: 3000,
      })
    ).toBeInTheDocument();
  });
});
