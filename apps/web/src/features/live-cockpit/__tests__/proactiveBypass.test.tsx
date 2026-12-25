import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, pothikApi } from "@/api/client";
import type {
  ProactiveCheckResponse,
  RoutePlanResponse,
  RouteReplanResponse,
} from "@/api/types";
import { PothikMotionProvider } from "@/design-system/motion";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useTripStore } from "@/store/useTripStore";
import { normalizeCorridorsFromPlan } from "../corridorGeometry";
import { LeafletMapCanvas } from "../LeafletMapCanvas";
import { LiveCockpitPage } from "../LiveCockpitPage";
import MapLibre3DCanvas from "../MapLibre3DCanvas";
import { ProactiveBanner } from "../ProactiveBanner";
import ProactiveBypassSheet from "../ProactiveBypassSheet";
import {
  buildProactiveOverlay,
  proactiveOverlayToGeoJson,
} from "../proactiveOverlay";

interface MockLeafletLayerGroup {
  addTo: ReturnType<typeof vi.fn>;
  clearLayers: ReturnType<typeof vi.fn>;
}

interface MockLeafletPolyline {
  points: [number, number][];
  options: Record<string, unknown>;
  bindTooltip: ReturnType<typeof vi.fn>;
  on: ReturnType<typeof vi.fn>;
  addTo: ReturnType<typeof vi.fn>;
}

const leafletHarness = vi.hoisted(() => {
  const layerGroups: MockLeafletLayerGroup[] = [];
  const polylines: MockLeafletPolyline[] = [];
  const circleMarkers: {
    latlng: [number, number];
    options: Record<string, unknown>;
  }[] = [];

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

  const polylineFactory = vi.fn(
    (
      points: [number, number][],
      options: Record<string, unknown>
    ): MockLeafletPolyline => {
      const poly: MockLeafletPolyline = {
        points,
        options,
        bindTooltip: vi.fn().mockReturnThis(),
        on: vi.fn().mockReturnThis(),
        addTo: vi.fn().mockReturnThis(),
      };
      polylines.push(poly);
      return poly;
    }
  );

  const circleMarkerFactory = vi.fn(
    (latlng: [number, number], options: Record<string, unknown>) => {
      circleMarkers.push({ latlng, options });
      return {
        bindTooltip: vi.fn().mockReturnThis(),
        on: vi.fn().mockReturnThis(),
        addTo: vi.fn().mockReturnThis(),
      };
    }
  );

  const reset = (): void => {
    layerGroups.length = 0;
    polylines.length = 0;
    circleMarkers.length = 0;
    mockMap.fitBounds.mockClear();
    mockMap.remove.mockClear();
    mockMap.removeLayer.mockClear();
    layerGroupFactory.mockClear();
    polylineFactory.mockClear();
    circleMarkerFactory.mockClear();
  };

  return {
    layerGroups,
    polylines,
    circleMarkers,
    mockMap,
    layerGroupFactory,
    polylineFactory,
    circleMarkerFactory,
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
    polyline: leafletHarness.polylineFactory,
    circleMarker: leafletHarness.circleMarkerFactory,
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
        vehicle_note: "Main Sikkim corridor; keep 45 min Rangpo buffer.",
        highlights: ["Sevoke Bridge", "Rangpo Gate"],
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
        vehicle_note: "Safer ridge bypass during heavy monsoon rain.",
        highlights: ["Kalimpong Deolo", "Pedong Ridge"],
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

function makeLandslideAlertReport(): ProactiveCheckResponse {
  return {
    status: "alert",
    summary: "Heavy rain alert along NH10 between Sevoke and Rangpo.",
    checked_at_ist: "25 Dec 2026, 04:25 PM IST",
    source: "provided",
    triggers: [
      {
        code: "LANDSLIDE_WEATHER_RISK",
        severity: "alert",
        title: "Severe Landslide and Heavy Rain Risk",
        reason: "Rainfall exceeds 22 mm/hr near Teesta gorge bends.",
        remediation:
          "Review Kalimpong - Pedong - Reshi bypass (+65 mins) before departing.",
        bypass_corridor: "Kalimpong - Pedong - Reshi Alternate Corridor",
        inr_delta_estimate: 1250,
        time_buffer_mins: 65,
        action_type: "SWITCH_BYPASS",
        suggested_window: null,
        recommended_departure_shift: null,
      },
    ],
    recommended_actions: [
      "Review bypass via Kalimpong - Pedong - Reshi (+65 min, ~INR 1,250).",
    ],
    total_inr_delta_estimate: 1250,
    constraint_report: {
      status: "advisory",
      summary: "Monsoon bypass recommended before leaving Sevoke.",
      checks_passed: ["Rangpo handoff window tracked"],
      warnings: [
        {
          code: "NH10_MONSOON_RISK",
          severity: "advisory",
          title: "Teesta Gorge rain buffer",
          reason: "Allow an extra hour on the ridge bypass before dusk.",
          remediation: "Start earlier to reach Gangtok in daylight.",
          time_buffer_mins: 60,
        },
      ],
      auto_adjustments: {
        recommended_departure_hour: null,
        extra_buffer_mins: 60,
        suggested_staging_hub: null,
        notes: ["Keep printed photo ID ready for Rangpo/Reshi checks."],
      },
      rules_evaluated: 6,
      badges: ["Advisory"],
    },
  };
}

function makeFogDuskAdvisoryReport(): ProactiveCheckResponse {
  return {
    status: "advisory",
    summary: "Dense morning fog and dusk slippage advisory.",
    checked_at_ist: "25 Dec 2026, 04:25 PM IST",
    source: "provided",
    triggers: [
      {
        code: "GOLDEN_WINDOW_ADVISORY",
        severity: "advisory",
        title: "Dense hill fog — shift sightseeing window",
        reason: "Visibility drops below 900 m along upper ridge viewpoints.",
        remediation: "Shift ridge stops to 10:30 - 13:30 IST.",
        bypass_corridor: null,
        inr_delta_estimate: 0,
        time_buffer_mins: 0,
        action_type: "SWAP_VIEWPOINT",
        suggested_window: "10:30 - 13:30 IST",
        recommended_departure_shift: null,
      },
      {
        code: "ETA_DUSK_DELAY",
        severity: "advisory",
        title: "Shift departure to preserve daylight",
        reason: "Current departure pushes arrival near the winter dusk cutoff.",
        remediation: "Start at 07:00 IST instead of mid-morning.",
        bypass_corridor: null,
        inr_delta_estimate: 0,
        time_buffer_mins: 30,
        action_type: "SHIFT_DEPARTURE",
        suggested_window: null,
        recommended_departure_shift: "07:00 IST",
      },
    ],
    recommended_actions: ["Start at 07:00 IST for clear daylight arrival."],
    total_inr_delta_estimate: 0,
    constraint_report: {
      status: "advisory",
      summary: "Earlier departure recommended.",
      checks_passed: [],
      warnings: [],
      auto_adjustments: {
        recommended_departure_hour: "07:00 IST",
        extra_buffer_mins: 30,
        suggested_staging_hub: null,
        notes: [],
      },
      rules_evaluated: 5,
      badges: ["Advisory"],
    },
  };
}

function makeClearReport(): ProactiveCheckResponse {
  return {
    status: "clear",
    summary: "Clear advisory for Siliguri to Gangtok.",
    checked_at_ist: "25 Dec 2026, 04:25 PM IST",
    source: "forecast",
    triggers: [],
    recommended_actions: [],
    total_inr_delta_estimate: 0,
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

function makeMockReplanResponse(): RouteReplanResponse {
  return {
    destination: "Gangtok",
    origin: "Siliguri",
    disruption: "Severe Landslide and Heavy Rain Risk",
    disruption_type: "rain_landslide",
    days_left: 3,
    remaining_days: 3,
    action_title: "Bypass applied via Kalimpong ridge",
    added_buffer_min: 65,
    estimated_cost_delta_inr: 1250,
    summary: "Updated route advisory for the Kalimpong - Pedong - Reshi bypass.",
    applied_changes: ["Locked Day 1 preserved"],
    adjusted_steps: ["Depart via Kalimpong ridge"],
    updated_days_plan: [],
    recommend_corridor_switch: true,
    corridor_guidance: "Use Kalimpong - Pedong - Reshi corridor.",
    budget_adjustment: {
      delta_inr: 1250,
      suggested_tier: null,
      adjusted_total_inr: null,
      adjusted_per_person_inr: null,
      note: "Indicative ridge bypass buffer.",
    },
    packing_additions: [],
    custom_note_applied: null,
    updated_at_ist: "25 Dec 2026, 04:26 PM IST",
    constraint_report: {
      status: "verified",
      summary: "Bypass corridor checks clear.",
      checks_passed: ["Daylight bypass window verified"],
      warnings: [],
      auto_adjustments: {
        recommended_departure_hour: null,
        extra_buffer_mins: 0,
        suggested_staging_hub: null,
        notes: [],
      },
      rules_evaluated: 6,
      badges: ["Verified"],
    },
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
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  usePreferencesStore.getState().reset();
  useTripStore.getState().setTripParams({
    origin: "Siliguri",
    destination: "Gangtok",
    days: 3,
    travelers: 4,
    departureHour: "08:00",
    travelMonth: 7,
  });
  useTripStore.getState().setActiveCorridorId("nh10-rangpo-gangtok");
  useTripStore.getState().setRoutePlan(makeMockRoutePlan());
  vi.spyOn(pothikApi, "planRoutes").mockResolvedValue(makeMockRoutePlan());
  vi.spyOn(pothikApi, "checkProactiveDisruptions").mockResolvedValue(
    makeClearReport()
  );
  vi.spyOn(pothikApi, "replanRoutes").mockResolvedValue(makeMockReplanResponse());
});

afterEach(() => {
  vi.restoreAllMocks();
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  usePreferencesStore.getState().reset();
});

describe("Proactive Weather Disruption Overlay & Human-Confirmed Bypass (Phase 4C / F24)", () => {
  it("maps heavy-rain landslide alerts to primary vs bypass overlay and [lng, lat] GeoJSON", () => {
    const corridors = normalizeCorridorsFromPlan(
      makeMockRoutePlan(),
      "Siliguri",
      "Gangtok"
    );
    const overlay = buildProactiveOverlay(
      makeLandslideAlertReport(),
      corridors,
      "nh10-rangpo-gangtok"
    );

    expect(overlay).not.toBeNull();
    expect(overlay?.hasBypassProposal).toBe(true);
    expect(overlay?.extraMinutes).toBe(65);
    expect(overlay?.costDeltaInr).toBe(1250);
    expect(overlay?.bypassCorridorId).toBe("kalimpong-pedong-reshi");
    expect(overlay?.hazardMidpoint).not.toBeNull();

    const geoJson = proactiveOverlayToGeoJson(overlay);
    expect(geoJson.features).toHaveLength(2);
    expect(geoJson.features[0]?.properties.role).toBe("primary_disrupted");
    expect(geoJson.features[0]?.geometry.coordinates[0]).toEqual([
      88.3953,
      26.7271,
    ]);
    expect(geoJson.features[1]?.properties.role).toBe("proposed_bypass");
    expect(geoJson.features[1]?.geometry.coordinates[1]).toEqual([
      88.4695,
      27.0594,
    ]);
  });

  it("maps clear weather checks to hasBypassProposal false and empty GeoJSON", () => {
    const corridors = normalizeCorridorsFromPlan(
      makeMockRoutePlan(),
      "Siliguri",
      "Gangtok"
    );
    const overlay = buildProactiveOverlay(
      makeClearReport(),
      corridors,
      "nh10-rangpo-gangtok"
    );

    expect(overlay?.status).toBe("clear");
    expect(overlay?.hasBypassProposal).toBe(false);
    expect(proactiveOverlayToGeoJson(overlay).features).toEqual([]);
  });

  it("draws dashed Vermilion primary and solid Emerald bypass on isolated Leaflet layer and clears cleanly", () => {
    const corridors = normalizeCorridorsFromPlan(
      makeMockRoutePlan(),
      "Siliguri",
      "Gangtok"
    );
    const overlay = buildProactiveOverlay(
      makeLandslideAlertReport(),
      corridors,
      "nh10-rangpo-gangtok"
    );

    const { rerender } = render(
      <LeafletMapCanvas
        corridors={corridors}
        activeCorridorId="nh10-rangpo-gangtok"
        layerMode="street"
        waypoints={[]}
        recenterNonce={0}
        proactiveOverlay={overlay}
      />
    );

    expect(screen.getByTestId("leaflet-map-canvas")).toHaveAttribute(
      "data-proactive-overlay",
      "active"
    );
    expect(
      leafletHarness.polylines.some(
        (poly) =>
          poly.options.color === "#B83227" && poly.options.dashArray === "8 6"
      )
    ).toBe(true);
    expect(
      leafletHarness.polylines.some(
        (poly) => poly.options.color === "#1B5E3F" && poly.options.weight === 5
      )
    ).toBe(true);

    const proactiveGroup = leafletHarness.layerGroups[2];
    expect(proactiveGroup).toBeDefined();
    const clearsBefore = proactiveGroup?.clearLayers.mock.calls.length ?? 0;

    rerender(
      <LeafletMapCanvas
        corridors={corridors}
        activeCorridorId="nh10-rangpo-gangtok"
        layerMode="street"
        waypoints={[]}
        recenterNonce={0}
        proactiveOverlay={null}
      />
    );

    expect(screen.getByTestId("leaflet-map-canvas")).toHaveAttribute(
      "data-proactive-overlay",
      "none"
    );
    expect(proactiveGroup?.clearLayers.mock.calls.length).toBeGreaterThan(
      clearsBefore
    );
  });

  it("registers proactive GeoJSON source and Vermilion/Emerald layers on MapLibre 3D canvas", () => {
    const corridors = normalizeCorridorsFromPlan(
      makeMockRoutePlan(),
      "Siliguri",
      "Gangtok"
    );
    const overlay = buildProactiveOverlay(
      makeLandslideAlertReport(),
      corridors,
      "nh10-rangpo-gangtok"
    );

    render(
      <PothikMotionProvider reducedMotion="always">
        <MapLibre3DCanvas
          corridors={corridors}
          activeCorridorId="nh10-rangpo-gangtok"
          layerMode="street"
          waypoints={[]}
          travelMonth={7}
          departureHour="08:00"
          recenterNonce={0}
          proactiveOverlay={overlay}
        />
      </PothikMotionProvider>
    );

    act(() => {
      maplibreHarness.emit("load");
    });

    expect(screen.getByTestId("maplibre-3d-canvas")).toHaveAttribute(
      "data-proactive-overlay",
      "active"
    );
    expect(maplibreHarness.sources.has("proactive-overlay-source")).toBe(true);
    expect(
      maplibreHarness.layers.some(
        (layer) => layer.id === "proactive-primary-disrupted-layer"
      )
    ).toBe(true);
    expect(
      maplibreHarness.layers.some(
        (layer) => layer.id === "proactive-bypass-layer"
      )
    ).toBe(true);
  });

  it("never auto-mutates activeCorridorId when Weather Check returns a landslide bypass", async () => {
    vi.spyOn(pothikApi, "checkProactiveDisruptions").mockResolvedValue(
      makeLandslideAlertReport()
    );

    renderCockpit();
    fireEvent.click(screen.getByTestId("check-weather-bypass-btn"));

    const banner = await screen.findByTestId("proactive-banner");
    expect(banner).toHaveAttribute("data-proactive-status", "alert");
    expect(banner).toHaveTextContent("+65 min");
    expect(banner).toHaveTextContent("+INR 1,250");
    expect(screen.getByTestId("leaflet-map-canvas")).toHaveAttribute(
      "data-proactive-overlay",
      "active"
    );
    expect(useTripStore.getState().activeCorridorId).toBe("nh10-rangpo-gangtok");
    expect(pothikApi.replanRoutes).not.toHaveBeenCalled();
  });

  it("applies bypass, calls replanRoutes with locked_days, and clears overlay on Confirm & Apply Bypass", async () => {
    useTripStore.getState().toggleLockedDay(1);
    vi.spyOn(pothikApi, "checkProactiveDisruptions").mockResolvedValue(
      makeLandslideAlertReport()
    );

    renderCockpit();
    fireEvent.click(screen.getByTestId("check-weather-bypass-btn"));

    const reviewBtn = await screen.findByTestId("review-bypass-btn");
    fireEvent.click(reviewBtn);

    expect(
      await screen.findByText(
        "Weather Disruption & Proposed Bypass",
        undefined,
        { timeout: 3000 }
      )
    ).toBeInTheDocument();
    expect(screen.getByText("Current Primary Route")).toBeInTheDocument();
    expect(screen.getByText("Proposed Safer Bypass")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("confirm-apply-bypass-btn"));

    await waitFor(() => {
      expect(screen.getByTestId("proactive-banner")).toHaveAttribute(
        "data-proactive-status",
        "applied"
      );
    });
    expect(useTripStore.getState().activeCorridorId).toBe(
      "kalimpong-pedong-reshi"
    );
    expect(pothikApi.replanRoutes).toHaveBeenCalledWith(
      expect.objectContaining({
        origin: "Siliguri",
        destination: "Gangtok",
        locked_days: [1],
      })
    );
    expect(screen.getByTestId("leaflet-map-canvas")).toHaveAttribute(
      "data-proactive-overlay",
      "none"
    );
    expect(screen.getByTestId("proactive-banner")).toHaveTextContent(
      "Confirmed bypass active"
    );
  });

  it("keeps primary route and departureHour untouched on Keep Primary Route", async () => {
    vi.spyOn(pothikApi, "checkProactiveDisruptions").mockResolvedValue(
      makeLandslideAlertReport()
    );

    renderCockpit();
    fireEvent.click(screen.getByTestId("check-weather-bypass-btn"));
    fireEvent.click(await screen.findByTestId("review-bypass-btn"));

    const keepBtn = await screen.findByTestId("keep-primary-route-btn", undefined, {
      timeout: 3000,
    });
    fireEvent.click(keepBtn);

    await waitFor(() => {
      expect(screen.queryByTestId("proactive-banner")).not.toBeInTheDocument();
    });
    expect(screen.getByTestId("leaflet-map-canvas")).toHaveAttribute(
      "data-proactive-overlay",
      "none"
    );
    expect(useTripStore.getState().activeCorridorId).toBe("nh10-rangpo-gangtok");
    expect(useTripStore.getState().departureHour).toBe("08:00");
    expect(pothikApi.replanRoutes).not.toHaveBeenCalled();
  });

  it("surfaces dense fog and dusk shift advisory and applies suggested 07:00 departure on confirm", async () => {
    vi.spyOn(pothikApi, "checkProactiveDisruptions").mockResolvedValue(
      makeFogDuskAdvisoryReport()
    );

    renderCockpit();
    fireEvent.click(screen.getByTestId("check-weather-bypass-btn"));

    const banner = await screen.findByTestId("proactive-banner");
    expect(banner).toHaveAttribute("data-proactive-status", "advisory");

    fireEvent.click(screen.getByTestId("review-bypass-btn"));
    expect(
      await screen.findByText(/Suggested start: 07:00 IST/i, undefined, {
        timeout: 3000,
      })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("confirm-apply-bypass-btn"));

    await waitFor(() => {
      expect(useTripStore.getState().departureHour).toBe("07:00");
    });
  });

  it("shows calm non-blocking fallback notice when interactive Weather Check fails offline", async () => {
    vi.spyOn(pothikApi, "checkProactiveDisruptions").mockRejectedValue(
      new ApiClientError({
        code: "OFFLINE",
        isOffline: true,
        userMessage: "You appear to be offline.",
      })
    );

    renderCockpit();
    fireEvent.click(screen.getByTestId("check-weather-bypass-btn"));

    expect(await screen.findByTestId("map-fallback-notice")).toHaveTextContent(
      "Weather updates are unavailable right now. Showing your active corridor map."
    );
    expect(screen.getByTestId("leaflet-map-canvas")).toBeInTheDocument();
  });

  it("formats cost delta via displayCurrency in both ProactiveBanner and ProactiveBypassSheet", () => {
    const corridors = normalizeCorridorsFromPlan(
      makeMockRoutePlan(),
      "Siliguri",
      "Gangtok"
    );
    const overlay = buildProactiveOverlay(
      makeLandslideAlertReport(),
      corridors,
      "nh10-rangpo-gangtok"
    );
    expect(overlay).not.toBeNull();
    if (!overlay) return;

    const { rerender, unmount } = render(
      <ProactiveBanner
        overlay={overlay}
        bypassApplied={false}
        displayCurrency="INR"
        onReviewBypass={vi.fn()}
        onDismiss={vi.fn()}
      />
    );
    expect(screen.getByTestId("proactive-banner")).toHaveTextContent(
      "+INR 1,250"
    );

    rerender(
      <ProactiveBanner
        overlay={overlay}
        bypassApplied={false}
        displayCurrency="USD"
        onReviewBypass={vi.fn()}
        onDismiss={vi.fn()}
      />
    );
    expect(screen.getByTestId("proactive-banner")).toHaveTextContent(
      "+USD 15.00"
    );

    unmount();

    render(
      <ProactiveBypassSheet
        open
        onOpenChange={vi.fn()}
        overlay={overlay}
        displayCurrency="USD"
        isApplying={false}
        onConfirmBypass={vi.fn()}
        onKeepPrimary={vi.fn()}
      />
    );
    expect(screen.getByText("+USD 15.00")).toBeInTheDocument();
  });
});
