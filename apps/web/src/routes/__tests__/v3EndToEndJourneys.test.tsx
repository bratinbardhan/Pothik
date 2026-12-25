import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pothikApi } from "@/api/client";
import type {
  AmsAssessmentResponse,
  BudgetOptionsResponse,
  FareBenchmarkResponse,
  ItineraryDetailsResponse,
  PermitEvaluationResponse,
  ProactiveCheckResponse,
  RoomSyncOpsResponse,
  RoutePlanResponse,
  RouteReplanResponse,
  TripRoomSnapshot,
} from "@/api/types";
import { PothikMotionProvider } from "@/design-system/motion";
import { parseDeepLinkToRoutePath } from "@/native/deepLinkRouter";
import { AppRouter } from "@/routes/AppRouter";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useRoomStore } from "@/store/useRoomStore";
import { useTripStore } from "@/store/useTripStore";
import {
  getPendingOps,
  initOfflineStore,
  resetOfflineStoreForTests,
  saveCachedRoom,
} from "@/sync/offlineStore";
import { resetSyncEngineForTests } from "@/sync/syncEngine";

const leafletHarness = vi.hoisted(() => {
  const mockMap = {
    fitBounds: vi.fn(),
    remove: vi.fn(),
    removeLayer: vi.fn(),
  };

  const makeLayerGroup = () => ({
    addTo: vi.fn().mockReturnThis(),
    clearLayers: vi.fn(),
  });

  const makeVector = () => ({
    bindTooltip: vi.fn().mockReturnThis(),
    on: vi.fn().mockReturnThis(),
    addTo: vi.fn().mockReturnThis(),
  });

  return {
    mockMap,
    layerGroup: vi.fn(makeLayerGroup),
    polyline: vi.fn(makeVector),
    circleMarker: vi.fn(makeVector),
    tileLayer: vi.fn(() => ({ addTo: vi.fn().mockReturnThis() })),
    zoom: vi.fn(() => ({ addTo: vi.fn().mockReturnThis() })),
    reset() {
      mockMap.fitBounds.mockClear();
      mockMap.remove.mockClear();
      mockMap.removeLayer.mockClear();
      this.layerGroup.mockClear();
      this.polyline.mockClear();
      this.circleMarker.mockClear();
      this.tileLayer.mockClear();
      this.zoom.mockClear();
    },
  };
});

const maplibreHarness = vi.hoisted(() => {
  const canvas = document.createElement("canvas");
  const sources = new Map<
    string,
    {
      type: string;
      data?: unknown;
      setData: ReturnType<typeof vi.fn>;
      setTiles: ReturnType<typeof vi.fn>;
    }
  >();
  const layers: Record<string, unknown>[] = [];
  const handlers = new Map<string, Array<(event?: unknown) => void>>();

  const mockMap = {
    getCanvas: () => canvas,
    addControl: vi.fn(),
    addSource: vi.fn((id: string, spec: Record<string, unknown>) => {
      const src = {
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
        layerOrHandler: string | ((event?: unknown) => void),
        maybeHandler?: (event?: unknown) => void
      ) => {
        const key =
          typeof layerOrHandler === "string"
            ? `${event}:${layerOrHandler}`
            : event;
        const handler =
          typeof layerOrHandler === "function" ? layerOrHandler : maybeHandler;
        if (!handler) {
          return;
        }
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

  return {
    MapConstructor,
    NavControlConstructor,
    reset() {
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
    },
  };
});

vi.mock("leaflet", () => ({
  default: {
    map: vi.fn(() => leafletHarness.mockMap),
    control: { zoom: leafletHarness.zoom },
    layerGroup: leafletHarness.layerGroup,
    tileLayer: leafletHarness.tileLayer,
    polyline: leafletHarness.polyline,
    circleMarker: leafletHarness.circleMarker,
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

function makeRoutePlan(origin = "Siliguri", destination = "Gangtok"): RoutePlanResponse {
  return {
    origin,
    destination,
    origin_resolved: { name: origin, lat: 26.7271, lng: 88.3953 },
    destination_resolved: { name: destination, lat: 27.3314, lng: 88.6138 },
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
      rules_evaluated: 6,
      badges: ["Verified"],
    },
  };
}

function makeBudgetOptionsResponse(): BudgetOptionsResponse {
  return {
    query: {
      origin: "Bagdogra",
      destination: "Nathula Pass",
      days: 4,
      travelers: 4,
      budget_inr: 36000,
    },
    options: [],
    budget_fit: {
      fits_any: false,
      fits: false,
      strict_budget: true,
      budget_cap_applied: true,
      entered_budget_per_person_inr: 9000,
      entered_total_budget_inr: 36000,
      travelers: 4,
      days: 4,
      matched_count: 0,
      min_regional_per_person_inr: 6500,
      closest_options: [],
      within_budget_alternatives: [],
      advisory: "Review regional permit and vehicle handoff notes.",
    },
    requested_destination_fit: null,
    within_budget_alternatives: [],
  };
}

function makeItineraryDetailsResponse(
  origin = "Bagdogra",
  destination = "Nathula Pass"
): ItineraryDetailsResponse {
  return {
    origin,
    destination,
    days: 4,
    origin_resolved: { name: origin, lat: 26.6812, lng: 88.3286 },
    destination_resolved: { name: destination, lat: 27.3866, lng: 88.8309 },
    data_quality: "verified",
    wb_sk_alert: {
      active: true,
      title: "Rangpo handoff",
      message: "Allow 45 min at Rangpo checkpost.",
    },
    return_buffer_alert: {
      active: false,
      recommended_buffer_min: 0,
      title: "Return buffer",
      message: "Standard daylight departure applies.",
    },
    day_plans: [
      {
        day: 1,
        title: "Arrival and hill ascent",
        best_hours: "07:00 AM - 04:00 PM",
        rush_level: "Moderate",
        stops: ["Rangpo Gate", "Gangtok"],
        estimated_inr: 9000,
      },
    ],
    stays_and_dining: [],
    enroute_pins: [],
    constraint_report: {
      status: "verified",
      summary: "Baseline corridor verified.",
      checks_passed: ["Daylight departure clear"],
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

function makeFareBenchmarkResponse(): FareBenchmarkResponse {
  return {
    currency: "INR",
    matched_route_id: "siliguri_gangtok",
    is_estimated_fallback: false,
    origin: "Bagdogra",
    destination: "Gangtok",
    corridor_id: "nh10-rangpo-gangtok",
    distance_km: 124,
    typical_duration_min: 275,
    travelers: 4,
    travel_month: 11,
    season_key: "peak_spring_autumn",
    season_label: "Peak (Spring / Autumn)",
    season_multiplier: 1.2,
    recommended_tier: "reserved_suv",
    recommended_reason: "Comfortable WB-to-SK cross-border climb.",
    tiers: [
      {
        tier_id: "reserved_suv",
        label: "Reserved SUV",
        available: true,
        unit_basis: "per_vehicle",
        vehicles_needed: 1,
        per_unit_min_inr: 6050,
        per_unit_max_inr: 7500,
        total_min_inr: 6050,
        total_max_inr: 7500,
        per_person_min_inr: 1513,
        per_person_max_inr: 1875,
        stand_name: null,
        notes: "Includes IXB pickup buffer.",
      },
    ],
    cross_border_wb_sk: true,
    handoff_hub: "Rangpo",
    rangpo_split_inr: {
      handoff_hub: "Rangpo",
      wb_leg_suv_inr: 3200,
      sk_leg_suv_inr: 3350,
      total_suv_inr: 6550,
      handoff_wait_note: "Allow 15-30 min at Rangpo.",
    },
    anti_overcharge_tip: "Confirm fixed stand rate before boarding.",
  };
}

function makeAmsAssessmentResponse(): AmsAssessmentResponse {
  return {
    origin: "Bagdogra",
    destination: "Nathula Pass",
    days: 4,
    travel_month: 11,
    traveler_profile: "Family",
    is_estimated_fallback: false,
    max_elevation_m: 4310,
    max_sleep_elevation_m: 1650,
    max_single_night_gain_m: 1528,
    overall_risk: "moderate",
    requires_acclimatization_night: false,
    flags: [],
    elevation_profile: [
      {
        day_number: 0,
        stop_name: "Bagdogra",
        elevation_m: 126,
        sleep_gain_m: 0,
        oxygen_pct: 99,
        estimated_night_temp_c: 17,
        risk_level: "low",
        is_day_excursion: false,
        note: "Plains baseline.",
      },
      {
        day_number: 1,
        stop_name: "Gangtok",
        elevation_m: 1650,
        sleep_gain_m: 1524,
        oxygen_pct: 83,
        estimated_night_temp_c: 9,
        risk_level: "low",
        is_day_excursion: false,
        note: "Mid-hill acclimatization stay.",
      },
    ],
    acclimatization_tips: ["Stay hydrated steadily during ascent."],
    nearest_medical_hub: "STNM Hospital (Sochakgang, Gangtok)",
  };
}

function makeNathulaPermitResponse(): PermitEvaluationResponse {
  return {
    currency: "INR",
    matched_zone_id: "nathula_pass",
    zone_name: "Nathula Pass",
    destination: "Nathula Pass",
    is_estimated_fallback: false,
    status: "permit_required",
    permit_code: "PAP",
    permit_label: "Protected Area Permit (PAP)",
    issuing_authority: "Registered Gangtok tour operator via Sikkim Tourism",
    minimum_lead_time_hours: 24,
    estimated_fee_per_person_inr: 400,
    estimated_total_fee_inr: 1600,
    aadhaar_accepted: false,
    accepted_ids: ["Voter ID", "Passport", "Driving License"],
    rejected_ids: ["Aadhaar Card (alone)", "PAN Card"],
    closed_weekdays: ["Mon", "Tue"],
    alerts: [
      {
        code: "aadhaar_rejected",
        severity: "advisory",
        title: "Aadhaar Not Accepted",
        message: "Aadhaar card alone is rejected at Sikkim PAP counters.",
        action_tip: "Pack original Voter ID, Passport, or Driving License.",
      },
    ],
    documents: [
      {
        id: "non-aadhaar-photo-id",
        label: "Original Voter ID, Passport, or Driving License",
        mandatory: true,
        copies_per_person: 2,
        note: "Aadhaar alone is rejected at Sikkim PAP counters.",
      },
      {
        id: "passport-photos-indian",
        label: "Passport-Size Color Photographs",
        mandatory: true,
        copies_per_person: 2,
        note: "Bring 2 color prints per traveler.",
      },
    ],
    checkpost_steps: [
      {
        order: 1,
        checkpoint_name: "Rangpo Checkpost (WB-SK Border)",
        location_note: "NH10 corridor",
        requirement: "WB-to-SK vehicle handoff.",
      },
    ],
    wb_sk_handoff_note: "Allow 45 min WB-to-SK vehicle handoff at Rangpo.",
    summary_note: "PAP required for Nathula Pass.",
  };
}

function makeLachungPermitResponse(): PermitEvaluationResponse {
  return {
    currency: "INR",
    matched_zone_id: "lachung_yumthang",
    zone_name: "Lachung & Yumthang Valley",
    destination: "Lachung",
    is_estimated_fallback: false,
    status: "permit_required",
    permit_code: "RAP",
    permit_label: "Restricted Area Permit (RAP)",
    issuing_authority: "Registered Gangtok tour operator & Mangan desk",
    minimum_lead_time_hours: 48,
    estimated_fee_per_person_inr: 300,
    estimated_total_fee_inr: 1200,
    aadhaar_accepted: false,
    accepted_ids: ["Voter ID", "Passport", "Driving License"],
    rejected_ids: ["Aadhaar Card (alone)"],
    closed_weekdays: [],
    alerts: [
      {
        code: "aadhaar_rejected",
        severity: "advisory",
        title: "Aadhaar Not Accepted",
        message: "Aadhaar card alone is rejected for North Sikkim RAP permits.",
        action_tip: "Bring original Voter ID, Passport, or Driving License.",
      },
    ],
    documents: [
      {
        id: "non-aadhaar-photo-id",
        label: "Original Voter ID, Passport, or Driving License",
        mandatory: true,
        copies_per_person: 2,
        note: "Physical ID required at Mangan and Chungthang checkpoints.",
      },
      {
        id: "operator-permit-copy",
        label: "Printed PAP/RAP Permit Copies",
        mandatory: true,
        copies_per_person: 2,
        note: "Carry printed copies for North Sikkim checkpoints.",
      },
    ],
    checkpost_steps: [
      {
        order: 1,
        checkpoint_name: "Mangan Checkpost",
        location_note: "North Sikkim entry gate",
        requirement: "Present printed RAP roster.",
      },
    ],
    wb_sk_handoff_note: "Allow 45 min WB-to-SK vehicle handoff at Rangpo.",
    summary_note: "RAP required for Lachung & Yumthang Valley.",
  };
}

function makeClearProactiveReport(): ProactiveCheckResponse {
  return {
    status: "clear",
    summary: "No active monsoon disruptions on NH10.",
    checked_at_ist: "25 Dec 2026, 07:30 PM IST",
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

function makeLandslideAlertReport(): ProactiveCheckResponse {
  return {
    status: "alert",
    summary: "Heavy rain alert along NH10 between Sevoke and Rangpo.",
    checked_at_ist: "25 Dec 2026, 07:31 PM IST",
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
    recommended_actions: ["Review Kalimpong - Pedong - Reshi bypass."],
    total_inr_delta_estimate: 1250,
    constraint_report: {
      status: "advisory",
      summary: "Monsoon bypass recommended.",
      checks_passed: [],
      warnings: [],
      auto_adjustments: {
        recommended_departure_hour: null,
        extra_buffer_mins: 60,
        suggested_staging_hub: null,
        notes: [],
      },
      rules_evaluated: 6,
      badges: ["Advisory"],
    },
  };
}

function makeReplanResponse(): RouteReplanResponse {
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
    summary: "Route adapted for Kalimpong bypass.",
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
    updated_at_ist: "25 Dec 2026, 07:32 PM IST",
    constraint_report: {
      status: "verified",
      summary: "Bypass corridor checks clear.",
      checks_passed: ["Daylight clear"],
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

function makeRoomSnapshot(
  overrides: Partial<TripRoomSnapshot> = {}
): TripRoomSnapshot {
  return {
    room_code: "GTK-5501",
    origin: "Siliguri",
    destination: "Gangtok",
    days: 4,
    members: [{ name: "Meera", origin: "NJP" }],
    expenses: [],
    checklist: [],
    checklist_state: {},
    stop_votes: {},
    ...overrides,
  };
}

function makeSyncResponse(
  roomCode: string,
  clientId: string,
  overrides: Partial<RoomSyncOpsResponse> = {}
): RoomSyncOpsResponse {
  return {
    room_code: roomCode,
    client_id: clientId,
    applied_op_ids: [],
    duplicate_op_ids: [],
    rejected_ops: [],
    results: [],
    room_state: makeRoomSnapshot({ room_code: roomCode }),
    ...overrides,
  };
}

function readAllStorageEntries(storage: Storage): string {
  const parts: string[] = [];
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (key !== null) {
      parts.push(key);
      parts.push(storage.getItem(key) ?? "");
    }
  }
  return parts.join(" ");
}

function renderAppAt(initialEntry: string) {
  return render(
    <PothikMotionProvider reducedMotion="always">
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppRouter />
      </MemoryRouter>
    </PothikMotionProvider>
  );
}

beforeEach(async () => {
  leafletHarness.reset();
  maplibreHarness.reset();
  await resetOfflineStoreForTests();
  resetSyncEngineForTests();
  await initOfflineStore({ forceMemoryFallback: true });
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  useRoomStore.getState().reset();
  usePreferencesStore.getState().reset();
  window.localStorage.clear();
  window.sessionStorage.clear();

  vi.spyOn(pothikApi, "planRoutes").mockResolvedValue(makeRoutePlan());
  vi.spyOn(pothikApi, "getBudgetOptions").mockResolvedValue(
    makeBudgetOptionsResponse()
  );
  vi.spyOn(pothikApi, "getItineraryDetails").mockResolvedValue(
    makeItineraryDetailsResponse()
  );
  vi.spyOn(pothikApi, "getFareBenchmark").mockResolvedValue(
    makeFareBenchmarkResponse()
  );
  vi.spyOn(pothikApi, "getAmsAssessment").mockResolvedValue(
    makeAmsAssessmentResponse()
  );
  vi.spyOn(pothikApi, "evaluatePermitRequirements").mockImplementation(
    async (req) =>
      req.destination.toLowerCase().includes("lachung")
        ? makeLachungPermitResponse()
        : makeNathulaPermitResponse()
  );
  vi.spyOn(pothikApi, "checkProactiveDisruptions").mockResolvedValue(
    makeClearProactiveReport()
  );
  vi.spyOn(pothikApi, "replanRoutes").mockResolvedValue(makeReplanResponse());
  vi.spyOn(pothikApi, "getRoom").mockResolvedValue(makeRoomSnapshot());
  vi.spyOn(pothikApi, "syncRoomOps").mockImplementation(
    async (roomCode, payload) =>
      makeSyncResponse(roomCode, payload.client_id, {
        applied_op_ids: payload.ops.map((op) => op.op_id),
        room_state: makeRoomSnapshot({ room_code: roomCode }),
      })
  );
  vi.spyOn(pothikApi, "exportFieldDossier").mockResolvedValue({
    blob: new Blob(["%PDF-1.4 mock"], { type: "application/pdf" }),
    filename: "pothik-field-dossier-darjeeling.pdf",
    requestId: "req-mock-pdf",
  });
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetSyncEngineForTests();
  await resetOfflineStoreForTests();
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  useRoomStore.getState().reset();
  usePreferencesStore.getState().reset();
  delete document.documentElement.dataset.elderlyMode;
  delete document.documentElement.dataset.highContrast;
  delete document.documentElement.dataset.trailMode;
  delete document.documentElement.dataset.reduceMotion;
  delete document.documentElement.dataset.platform;
  document.title = "";
  window.localStorage.clear();
  window.sessionStorage.clear();
});

describe("Pothik V3 End-to-End Cross-Destination Journeys (Sub-Phase 9A)", () => {
  it(
    "Journey 1: deep link /plan -> /permits -> /vault keeps trip and offline readiness continuous",
    async () => {
      renderAppAt(
        "/plan?origin=Bagdogra&dest=Nathula+Pass&days=4&travelers=4&budget=36000&profile=Family&month=11&depart=07:00"
      );

      await screen.findByRole(
        "heading",
        { name: "Plan Your Hill Corridor" },
        { timeout: 3500 }
      );

      await waitFor(
        () => {
          const banner = screen.getByRole("banner");
          expect(useTripStore.getState().origin).toBe("Bagdogra");
          expect(useTripStore.getState().destination).toBe("Nathula Pass");
          expect(within(banner).getByText("Bagdogra")).toBeInTheDocument();
          expect(within(banner).getByText("Nathula Pass")).toBeInTheDocument();
          expect(within(banner).getByText("4d")).toBeInTheDocument();
          expect(within(banner).getByText("4 pax")).toBeInTheDocument();
        },
        { timeout: 3500 }
      );
      expect(screen.getByTestId("offline-readiness-pill")).toHaveTextContent(
        "Offline Pack 0/5"
      );

      const desktopNav = screen.getByRole("navigation", {
        name: "Primary navigation",
      });
      fireEvent.click(
        within(desktopNav).getByRole("link", { name: /Permit Desk/i })
      );

      await screen.findByRole(
        "heading",
        { name: "Sikkim & Dooars Compliance" },
        { timeout: 3500 }
      );
      const verdictCard = await screen.findByTestId("permit-verdict-card");
      await waitFor(
        () => {
          expect(verdictCard).toHaveTextContent("Nathula Pass");
          expect(verdictCard).toHaveTextContent("PAP");
        },
        { timeout: 3500 }
      );
      expect(screen.getByTestId("permit-alerts-section")).toHaveTextContent(
        /Aadhaar Not Accepted/i
      );

      fireEvent.click(
        within(desktopNav).getByRole("link", { name: /Offline Vault/i })
      );
      await screen.findByRole(
        "heading",
        { name: "Dead-Zone Capsule & Hill Utilities" },
        { timeout: 3500 }
      );

      fireEvent.click(await screen.findByTestId("prepare-capsule-btn"));

      await waitFor(
        () => {
          expect(
            useConnectivityStore.getState().capsuleReadySteps
          ).toBeGreaterThanOrEqual(4);
          expect(
            screen.getByTestId("offline-readiness-pill")
          ).toHaveTextContent(/Offline Pack [45]\/5|Dead-Zone Ready 5\/5/);
        },
        { timeout: 3500 }
      );
    },
    15000
  );

  it(
    "Journey 2: Crew Hub offline guest -> Fair Meet-Up -> voting -> expense ledger -> zero-storage QR -> Sync Now",
    async () => {
      let simulatedOnline = false;
      const onLineSpy = vi
        .spyOn(window.navigator, "onLine", "get")
        .mockImplementation(() => simulatedOnline);

      try {
        const syncSpy = vi
          .spyOn(pothikApi, "syncRoomOps")
          .mockImplementation(async (roomCode, payload) =>
            makeSyncResponse(roomCode, payload.client_id, {
              applied_op_ids: payload.ops.map((op) => op.op_id),
              room_state: makeRoomSnapshot({ room_code: roomCode }),
            })
          );

        await saveCachedRoom("GTK-5501", makeRoomSnapshot());
        useConnectivityStore.getState().setOnline(false);

        renderAppAt("/crew/gtk-5501?guest=1");

        const codeEl = await screen.findByTestId(
          "active-room-code",
          undefined,
          { timeout: 3500 }
        );
        expect(codeEl).toHaveTextContent("GTK-5501");
        expect(screen.getByText("Guest Access")).toBeInTheDocument();

        // Join as guest ("Bratin") -> queues MEMBER_JOIN offline
        fireEvent.change(screen.getByLabelText("Your name for this crew"), {
          target: { value: "Bratin" },
        });
        fireEvent.click(screen.getByRole("button", { name: "Join Crew" }));

        await waitFor(
          async () => {
            const ops = await getPendingOps({ roomCode: "GTK-5501" });
            expect(ops.some((op) => op.op_type === "MEMBER_JOIN")).toBe(true);
          },
          { timeout: 3500 }
        );

        // Fair Meet-Up solver -> Propose in Crew Votes (STOP_VOTE) & Set as Trip Origin
        fireEvent.click(screen.getByRole("tab", { name: "Meet-Up" }));
        fireEvent.click(await screen.findByTestId("solve-meetup-btn"));

        const recCard = await screen.findByTestId("meetup-recommended-card");
        const recommendedHubName =
          within(recCard)
            .getByRole("heading", { level: 3 })
            .textContent?.trim() ?? "";
        expect(recommendedHubName.length).toBeGreaterThan(0);

        fireEvent.click(screen.getByTestId("propose-meetup-vote-btn"));
        fireEvent.click(screen.getByTestId("adopt-meetup-origin-btn"));

        expect(useTripStore.getState().origin).toBe(recommendedHubName);
        await waitFor(
          async () => {
            const ops = await getPendingOps({ roomCode: "GTK-5501" });
            expect(ops.some((op) => op.op_type === "STOP_VOTE")).toBe(true);
          },
          { timeout: 3500 }
        );

        // Add shared expense -> open zero-storage offline QR -> close -> assert zero leaks
        fireEvent.click(screen.getByRole("tab", { name: /Expenses & UPI/i }));
        fireEvent.change(screen.getByLabelText("Expense Description"), {
          target: { value: "Rangpo SUV leg" },
        });
        fireEvent.change(screen.getByLabelText("Amount (INR)"), {
          target: { value: "4000" },
        });
        fireEvent.change(screen.getByLabelText("Paid By"), {
          target: { value: "Bratin" },
        });
        fireEvent.click(screen.getByRole("button", { name: "Add Expense" }));

        expect(
          await screen.findByText("Rangpo SUV leg", undefined, {
            timeout: 3500,
          })
        ).toBeInTheDocument();
        const settleBtn = await screen.findByTestId("settle-upi-btn-0");
        fireEvent.click(settleBtn);

        const sampleHandle = ["team", "mate"].join("") + "@okaxis";
        const handleInput = await screen.findByTestId("upi-vpa-input");
        fireEvent.change(handleInput, { target: { value: sampleHandle } });

        const qrImg = await screen.findByTestId("offline-upi-qr-img");
        expect(qrImg.getAttribute("src") ?? "").toMatch(
          /^data:image\/svg\+xml;charset=utf-8,/
        );

        fireEvent.click(screen.getByRole("button", { name: "Close panel" }));
        await waitFor(
          () => {
            expect(screen.queryByTestId("offline-upi-qr-img")).toBeNull();
          },
          { timeout: 3500 }
        );

        expect(readAllStorageEntries(window.localStorage)).not.toContain(
          sampleHandle
        );
        expect(readAllStorageEntries(window.sessionStorage)).not.toContain(
          sampleHandle
        );

        // Reconnect online and flush pending offline ops via Sync Now
        simulatedOnline = true;
        act(() => {
          useConnectivityStore.getState().setOnline(true);
        });
        fireEvent.click(screen.getByRole("button", { name: "Sync Now" }));

        await waitFor(
          () => {
            expect(syncSpy).toHaveBeenCalled();
            expect(useConnectivityStore.getState().pendingOpsCount).toBe(0);
          },
          { timeout: 3500 }
        );

        const sentOps = syncSpy.mock.calls.flatMap((call) => call[1].ops);
        const sentTypes = new Set(sentOps.map((op) => op.op_type));
        expect(sentTypes.has("MEMBER_JOIN")).toBe(true);
        expect(sentTypes.has("STOP_VOTE")).toBe(true);
        expect(sentTypes.has("EXPENSE_ADD")).toBe(true);

        const forbiddenKeys = [
          "vpa",
          ["upi", "vpa"].join("_"),
          ["upi", "id"].join("_"),
          ["payee", "vpa"].join("_"),
          ["upi", "uri"].join("_"),
          ["receiver", "vpa"].join("_"),
        ];
        for (const op of sentOps) {
          for (const badKey of forbiddenKeys) {
            expect(badKey in op.payload).toBe(false);
          }
        }
      } finally {
        onLineSpy.mockRestore();
      }
    },
    15000
  );

  it(
    "Journey 3: Live Map 2D -> 3D Terrain -> F24 Human-in-the-Loop bypass -> Trail Mode auto-fallback",
    async () => {
      const originalGetContext = HTMLCanvasElement.prototype.getContext;
      const originalDescriptor = Object.getOwnPropertyDescriptor(
        HTMLCanvasElement.prototype,
        "getContext"
      );
      Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
        configurable: true,
        writable: true,
        value: function mockGetContext(
          this: HTMLCanvasElement,
          contextId: string
        ): RenderingContext | null {
          if (contextId === "webgl2") {
            return {} as WebGL2RenderingContext;
          }
          return null;
        },
      });

      try {
        useTripStore.getState().setTripParams({
          origin: "Siliguri",
          destination: "Gangtok",
          days: 3,
          travelers: 4,
          travelMonth: 7,
        });
        useTripStore.getState().setActiveCorridorId("nh10-rangpo-gangtok");
        useTripStore
          .getState()
          .setRoutePlan(makeRoutePlan("Siliguri", "Gangtok"));
        useTripStore.getState().setProactiveReport(makeClearProactiveReport());

        vi.spyOn(pothikApi, "checkProactiveDisruptions").mockResolvedValue(
          makeLandslideAlertReport()
        );

        renderAppAt("/live");

        const toggle3d = await screen.findByTestId(
          "view-toggle-3d",
          undefined,
          { timeout: 3500 }
        );
        fireEvent.click(toggle3d);

        expect(
          await screen.findByTestId(
            "maplibre-3d-canvas",
            undefined,
            { timeout: 3500 }
          )
        ).toBeInTheDocument();

        fireEvent.click(screen.getByTestId("check-weather-bypass-btn"));

        const banner = await screen.findByTestId(
          "proactive-banner",
          undefined,
          { timeout: 3500 }
        );
        expect(banner).toHaveAttribute("data-proactive-status", "alert");
        expect(useTripStore.getState().activeCorridorId).toBe(
          "nh10-rangpo-gangtok"
        );

        fireEvent.click(screen.getByTestId("open-display-settings-btn"));
        const trailSwitch = await screen.findByTestId(
          "switch-trail-mode",
          undefined,
          { timeout: 3500 }
        );
        fireEvent.click(trailSwitch);

        await waitFor(
          () => {
            expect(document.documentElement.dataset.trailMode).toBe("true");
            expect(
              screen.getByTestId("leaflet-map-canvas")
            ).toBeInTheDocument();
          },
          { timeout: 3500 }
        );
        expect(
          within(screen.getByRole("banner", { hidden: true })).getByText(
            "Trail Mode"
          )
        ).toBeInTheDocument();
      } finally {
        if (originalDescriptor) {
          Object.defineProperty(
            HTMLCanvasElement.prototype,
            "getContext",
            originalDescriptor
          );
        } else {
          Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
            configurable: true,
            writable: true,
            value: originalGetContext,
          });
        }
      }
    },
    15000
  );

  it(
    "Journey 4: Permit Desk pushes Lachung permit documents into Crew Hub checklist cleanly",
    async () => {
      useConnectivityStore.getState().setOnline(false);
      useTripStore.getState().setTripParams({
        origin: "Siliguri",
        destination: "Lachung",
        days: 4,
        travelers: 4,
      });
      useRoomStore.getState().hydrateFromRouteParam("GTK-5501", true);
      await saveCachedRoom(
        "GTK-5501",
        makeRoomSnapshot({
          room_code: "GTK-5501",
          destination: "Lachung",
        })
      );

      renderAppAt("/permits");

      await screen.findByRole(
        "heading",
        { name: "Sikkim & Dooars Compliance" },
        { timeout: 3500 }
      );
      const pushBtn = await screen.findByTestId("push-docs-to-crew-btn");
      fireEvent.click(pushBtn);

      await waitFor(
        async () => {
          const checklistKeys = Object.keys(useRoomStore.getState().checklist);
          expect(
            checklistKeys.some((key) => key.startsWith("permit-"))
          ).toBe(true);
          const ops = await getPendingOps({ roomCode: "GTK-5501" });
          expect(ops.some((op) => op.op_type === "CHECKLIST_ADD")).toBe(true);
        },
        { timeout: 3500 }
      );

      const desktopNav = screen.getByRole("navigation", {
        name: "Primary navigation",
      });
      fireEvent.click(
        within(desktopNav).getByRole("link", { name: /Crew Hub/i })
      );

      await screen.findByTestId(
        "active-room-code",
        undefined,
        { timeout: 3500 }
      );
      fireEvent.click(screen.getByRole("tab", { name: /Checklist/i }));

      expect(
        await screen.findByText(/Original Voter ID, Passport, or Driving License/i)
      ).toBeInTheDocument();
    },
    15000
  );

  it(
    "Journey 5: deep-link sanitizer strips VPA tokens, switches display currency to USD, enables Large Text, and announces route changes",
    async () => {
      const secretKey = ["v", "p", "a"].join("");
      const leakKey = ["upi", "id"].join("_");
      const rawDeepLink =
        `pothik://plan?origin=Siliguri&dest=Darjeeling&days=3&budget=18000` +
        `&${secretKey}=secret@okaxis&${leakKey}=leak@ybl`;

      const sanitizedRoute = parseDeepLinkToRoutePath(rawDeepLink);
      expect(sanitizedRoute).not.toBeNull();
      expect(sanitizedRoute ?? "").not.toContain("secret@okaxis");
      expect(sanitizedRoute ?? "").not.toContain("leak@ybl");
      expect(sanitizedRoute ?? "").not.toContain(`${secretKey}=`);
      expect(sanitizedRoute ?? "").not.toContain(`${leakKey}=`);

      renderAppAt(sanitizedRoute ?? "/plan");

      await screen.findByRole(
        "heading",
        { name: "Plan Your Hill Corridor" },
        { timeout: 3500 }
      );
      expect(useTripStore.getState().budgetInr).toBe(18000);

      fireEvent.click(screen.getByTestId("open-display-settings-btn"));

      const usdChip = await screen.findByTestId(
        "currency-chip-USD",
        undefined,
        { timeout: 3500 }
      );
      fireEvent.click(usdChip);
      fireEvent.click(screen.getByTestId("switch-elderly-mode"));

      expect(usePreferencesStore.getState().displayCurrency).toBe("USD");
      expect(usePreferencesStore.getState().elderlyMode).toBe(true);
      expect(useTripStore.getState().budgetInr).toBe(18000);
      expect(document.documentElement.dataset.elderlyMode).toBe("true");

      const bannerHidden = screen.getByRole("banner", { hidden: true });
      expect(within(bannerHidden).getByText("USD 216.00")).toBeInTheDocument();
      expect(within(bannerHidden).getByText("Large Text")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Close panel" }));
      await waitFor(
        () => {
          expect(screen.queryByTestId("switch-elderly-mode")).toBeNull();
        },
        { timeout: 3500 }
      );

      const desktopNav = screen.getByRole("navigation", {
        name: "Primary navigation",
      });
      fireEvent.click(
        within(desktopNav).getByRole("link", { name: /Offline Vault/i })
      );

      await waitFor(
        () => {
          expect(screen.getByTestId("route-announcer")).toHaveTextContent(
            "Navigated to Offline Vault"
          );
        },
        { timeout: 3500 }
      );
    },
    15000
  );

  it(
    "Journey 6: Offline Vault phrasebook filtering, Show Card, and Print-Clean Field Dossier work offline",
    async () => {
      const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});
      useConnectivityStore.getState().setOnline(false);

      renderAppAt("/vault");

      await screen.findByRole(
        "heading",
        { name: "Dead-Zone Capsule & Hill Utilities" },
        { timeout: 3500 }
      );

      // Filter offline Hill Phrasebook for "hospital" and open high-contrast card
      fireEvent.click(screen.getByTestId("phrase-cat-medical_and_emergency"));
      fireEvent.change(screen.getByTestId("phrasebook-search-input"), {
        target: { value: "hospital" },
      });

      const showHospitalBtn = await screen.findByTestId(
        "show-phrase-med_nearest_hospital"
      );
      fireEvent.click(showHospitalBtn);

      const phraseCard = await screen.findByTestId("phrase-show-card");
      expect(phraseCard).toHaveTextContent(/hospital/i);

      // Open lazy Field Dossier PDF sheet offline and trigger Print-Clean Offline View
      fireEvent.click(screen.getByTestId("open-dossier-sheet-btn"));
      const printBtn = await screen.findByTestId(
        "print-offline-dossier-btn",
        undefined,
        { timeout: 3500 }
      );
      fireEvent.click(printBtn);

      expect(printSpy).toHaveBeenCalledTimes(1);
      expect(pothikApi.exportFieldDossier).not.toHaveBeenCalled();
      await waitFor(
        () => {
          expect(
            useConnectivityStore.getState().capsuleReadySteps
          ).toBeGreaterThanOrEqual(1);
        },
        { timeout: 3500 }
      );
    },
    15000
  );
});
