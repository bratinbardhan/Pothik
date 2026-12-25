import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, pothikApi } from "@/api/client";
import type {
  AmsAssessmentResponse,
  BudgetOptionsResponse,
  ConstraintReport,
  FareBenchmarkResponse,
  ItineraryDetailsResponse,
  RoutePlanResponse,
} from "@/api/types";
import { PothikMotionProvider } from "@/design-system/motion";
import { AltitudeAmsChart } from "@/features/trip-studio/AltitudeAmsChart";
import {
  AMS_THRESHOLD_M,
  buildElevationChartGeometry,
  CHART_HEIGHT,
  CHART_WIDTH,
  getAmsRiskColorHex,
} from "@/features/trip-studio/elevationSvgMath";
import { FareBenchmarkCard } from "@/features/trip-studio/FareBenchmarkCard";
import { TripStudioPage } from "@/features/trip-studio/TripStudioPage";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useRoomStore } from "@/store/useRoomStore";
import { useTripStore } from "@/store/useTripStore";

function makeDarjeelingFare(): FareBenchmarkResponse {
  return {
    currency: "INR",
    matched_route_id: "siliguri_darjeeling",
    is_estimated_fallback: false,
    origin: "Siliguri",
    destination: "Darjeeling",
    corridor_id: "rohini-corridor",
    distance_km: 68,
    typical_duration_min: 165,
    travelers: 4,
    travel_month: 11,
    season_key: "peak_spring_autumn",
    season_label: "Peak (Spring / Autumn)",
    season_multiplier: 1.2,
    recommended_tier: "reserved_hatchback",
    recommended_reason:
      "Best value private cab for up to 4 travelers on paved single-state hill roads.",
    tiers: [
      {
        tier_id: "shared_sumo_seat",
        label: "Shared Sumo / Bolero",
        available: true,
        unit_basis: "per_seat",
        vehicles_needed: 1,
        per_unit_min_inr: 360,
        per_unit_max_inr: 420,
        total_min_inr: 1440,
        total_max_inr: 1680,
        per_person_min_inr: 360,
        per_person_max_inr: 420,
        stand_name: "Siliguri Junction / NJP Shared Stand",
        notes: "Per-seat syndicate rate; confirm departure batch at stand counter.",
      },
      {
        tier_id: "reserved_hatchback",
        label: "Reserved Hatchback",
        available: true,
        unit_basis: "per_vehicle",
        vehicles_needed: 1,
        per_unit_min_inr: 3000,
        per_unit_max_inr: 3850,
        total_min_inr: 3000,
        total_max_inr: 3850,
        per_person_min_inr: 750,
        per_person_max_inr: 963,
        stand_name: null,
        notes: "One-way point-to-point drop via Rohini Road.",
      },
      {
        tier_id: "reserved_suv",
        label: "Reserved SUV",
        available: true,
        unit_basis: "per_vehicle",
        vehicles_needed: 1,
        per_unit_min_inr: 4200,
        per_unit_max_inr: 5400,
        total_min_inr: 4200,
        total_max_inr: 5400,
        per_person_min_inr: 1050,
        per_person_max_inr: 1350,
        stand_name: null,
        notes: "Recommended for 5 to 6 travelers or monsoon detour.",
      },
    ],
    cross_border_wb_sk: false,
    handoff_hub: null,
    rangpo_split_inr: null,
    anti_overcharge_tip:
      "Confirm fixed one-way stand rate at Siliguri Junction before loading luggage.",
  };
}

function makeGangtokFare(): FareBenchmarkResponse {
  return {
    currency: "INR",
    matched_route_id: "siliguri_gangtok",
    is_estimated_fallback: false,
    origin: "Siliguri",
    destination: "Gangtok",
    corridor_id: "nh10-rangpo-gangtok",
    distance_km: 114,
    typical_duration_min: 255,
    travelers: 4,
    travel_month: 12,
    season_key: "puja_winter_holiday",
    season_label: "Holiday Peak (Puja / Winter)",
    season_multiplier: 1.35,
    recommended_tier: "reserved_suv",
    recommended_reason:
      "Recommended for WB-to-SK cross-border comfort and luggage clearance.",
    tiers: [
      {
        tier_id: "shared_sumo_seat",
        label: "Shared Sumo / Bolero",
        available: true,
        unit_basis: "per_seat",
        vehicles_needed: 1,
        per_unit_min_inr: 540,
        per_unit_max_inr: 680,
        total_min_inr: 2160,
        total_max_inr: 2720,
        per_person_min_inr: 540,
        per_person_max_inr: 680,
        stand_name: "Siliguri SNT Stand (SK-Plated Shared Cabs)",
        notes: "Per-seat syndicate rate; confirm departure batch at stand counter.",
      },
      {
        tier_id: "reserved_hatchback",
        label: "Reserved Hatchback",
        available: true,
        unit_basis: "per_vehicle",
        vehicles_needed: 1,
        per_unit_min_inr: 4750,
        per_unit_max_inr: 5800,
        total_min_inr: 4750,
        total_max_inr: 5800,
        per_person_min_inr: 1188,
        per_person_max_inr: 1450,
        stand_name: null,
        notes: "Point-to-point drop to Gangtok taxi stand or Deorali.",
      },
      {
        tier_id: "reserved_suv",
        label: "Reserved SUV",
        available: true,
        unit_basis: "per_vehicle",
        vehicles_needed: 1,
        per_unit_min_inr: 6500,
        per_unit_max_inr: 8100,
        total_min_inr: 6500,
        total_max_inr: 8100,
        per_person_min_inr: 1625,
        per_person_max_inr: 2025,
        stand_name: null,
        notes: "Standard Innova/Xylo drop via NH10.",
      },
    ],
    cross_border_wb_sk: true,
    handoff_hub: "Rangpo",
    rangpo_split_inr: {
      handoff_hub: "Rangpo",
      wb_leg_suv_inr: 3250,
      sk_leg_suv_inr: 3800,
      total_suv_inr: 7050,
      handoff_wait_note:
        "Typical 15-30 min WB-to-SK commercial cab handoff wait at Rangpo.",
    },
    anti_overcharge_tip:
      "Check Siliguri SNT Stand for regulated SK-plated cabs to skip the Rangpo transfer queue.",
  };
}

function makeLachungFare(): FareBenchmarkResponse {
  return {
    ...makeDarjeelingFare(),
    matched_route_id: "gangtok_lachung_yumthang",
    origin: "Gangtok",
    destination: "Lachung",
    recommended_tier: "reserved_suv",
    recommended_reason:
      "Only authorized vehicle class for permit-regulated or steep 4x4 terrain.",
    tiers: [
      {
        tier_id: "shared_sumo_seat",
        label: "Shared Sumo / Bolero",
        available: false,
        unit_basis: "per_seat",
        vehicles_needed: 0,
        per_unit_min_inr: null,
        per_unit_max_inr: null,
        total_min_inr: null,
        total_max_inr: null,
        per_person_min_inr: null,
        per_person_max_inr: null,
        stand_name: null,
        notes: "Shared stand seats are not authorized on this permit route.",
      },
      {
        tier_id: "reserved_hatchback",
        label: "Reserved Hatchback",
        available: false,
        unit_basis: "per_vehicle",
        vehicles_needed: 0,
        per_unit_min_inr: null,
        per_unit_max_inr: null,
        total_min_inr: null,
        total_max_inr: null,
        per_person_min_inr: null,
        per_person_max_inr: null,
        stand_name: null,
        notes: "Only registered SK SUVs are cleared on North Sikkim permit circuits.",
      },
      {
        tier_id: "reserved_suv",
        label: "Reserved SUV",
        available: true,
        unit_basis: "per_vehicle",
        vehicles_needed: 1,
        per_unit_min_inr: 11400,
        per_unit_max_inr: 16200,
        total_min_inr: 11400,
        total_max_inr: 16200,
        per_person_min_inr: 2850,
        per_person_max_inr: 4050,
        stand_name: null,
        notes: "Typical 1N/2D Gangtok-Lachung-Yumthang package SUV rate.",
      },
    ],
  };
}

function makeDarjeelingAms(): AmsAssessmentResponse {
  return {
    origin: "Siliguri",
    destination: "Darjeeling",
    days: 3,
    travel_month: 11,
    traveler_profile: "Youth",
    is_estimated_fallback: false,
    max_elevation_m: 2042,
    max_sleep_elevation_m: 2042,
    max_single_night_gain_m: 1920,
    overall_risk: "low",
    requires_acclimatization_night: false,
    flags: [],
    elevation_profile: [
      {
        day_number: 0,
        stop_name: "Siliguri",
        elevation_m: 122,
        sleep_gain_m: 0,
        oxygen_pct: 99,
        estimated_night_temp_c: 17,
        risk_level: "low",
        is_day_excursion: false,
        note: "Plains baseline elevation with full oxygen saturation.",
      },
      {
        day_number: 1,
        stop_name: "Darjeeling",
        elevation_m: 2042,
        sleep_gain_m: 1920,
        oxygen_pct: 78,
        estimated_night_temp_c: 5,
        risk_level: "low",
        is_day_excursion: false,
        note: "Mid-hill acclimatization elevation suitable for relaxed first-night rest.",
      },
    ],
    acclimatization_tips: [
      "Drink warm water steadily through the climb and avoid skipping meals.",
      "Walk at a slow, steady pace on arrival day.",
    ],
    nearest_medical_hub: "Darjeeling Eden District Hospital",
  };
}

function makeGurudongmarAms(days = 2): AmsAssessmentResponse {
  return {
    origin: "Siliguri",
    destination: "Gurudongmar",
    days,
    travel_month: 11,
    traveler_profile: "Youth",
    is_estimated_fallback: false,
    max_elevation_m: 5430,
    max_sleep_elevation_m: 2750,
    max_single_night_gain_m: days <= 2 ? 2628 : 1100,
    overall_risk: "high",
    requires_acclimatization_night: true,
    flags: [
      {
        code: "rapid_sleep_ascent",
        severity: "alert",
        day_number: 1,
        title: "Rapid sleeping ascent to Lachen",
        message:
          "Overnight altitude rises by 2628m to 2750m (exceeds 800m safe single-night step above 2,500m).",
        recommended_action:
          "Add an intermediate acclimatization night and keep Day 1 exertion minimal.",
      },
      {
        code: "extreme_altitude_excursion",
        severity: "alert",
        day_number: 2,
        title: "High-altitude exposure at Gurudongmar (Day Excursion)",
        message:
          "Effective oxygen drops to 50% of sea level at 5430m with estimated night low around -18 C.",
        recommended_action:
          "Limit peak-zone dwell time to 30 to 45 minutes and return lower before afternoon clouds.",
      },
    ],
    elevation_profile: [
      {
        day_number: 0,
        stop_name: "Siliguri",
        elevation_m: 122,
        sleep_gain_m: 0,
        oxygen_pct: 99,
        estimated_night_temp_c: 17,
        risk_level: "low",
        is_day_excursion: false,
        note: "Plains baseline elevation with full oxygen saturation.",
      },
      {
        day_number: 1,
        stop_name: "Lachen",
        elevation_m: 2750,
        sleep_gain_m: 2628,
        oxygen_pct: 71,
        estimated_night_temp_c: 0,
        risk_level: "high",
        is_day_excursion: false,
        note: "Rapid sleeping gain (+2628m above previous night); rest and hydrate.",
      },
      {
        day_number: 2,
        stop_name: "Gurudongmar (Day Excursion)",
        elevation_m: 5430,
        sleep_gain_m: 0,
        oxygen_pct: 50,
        estimated_night_temp_c: -18,
        risk_level: "high",
        is_day_excursion: true,
        note: "Extreme-altitude day visit; descend before afternoon weather shifts.",
      },
    ],
    acclimatization_tips: [
      "Drink warm water steadily through the climb and avoid skipping meals.",
      "Avoid alcohol and heavy sedatives above 2,500m.",
      "Descend immediately if persistent headache or dizziness appears.",
    ],
    nearest_medical_hub: "STNM Hospital (Sochakgang, Gangtok)",
  };
}

function makeReport(): ConstraintReport {
  return {
    status: "verified",
    summary: "All regional rules passed.",
    checks_passed: ["Daylight window verified"],
    warnings: [],
    auto_adjustments: {
      recommended_departure_hour: null,
      extra_buffer_mins: 0,
      suggested_staging_hub: null,
      notes: [],
    },
    rules_evaluated: 4,
    badges: ["Verified"],
  };
}

function makeRoutePlan(): RoutePlanResponse {
  return {
    origin: "Siliguri",
    destination: "Darjeeling",
    origin_resolved: { name: "Siliguri", lat: 26.7271, lng: 88.3953 },
    destination_resolved: { name: "Darjeeling", lat: 27.041, lng: 88.2663 },
    routing_source: "seed",
    data_quality: "verified",
    detour_notice: "",
    active_route_id: "nh110-primary",
    routes: [
      {
        id: "nh110-primary",
        name: "NH110 via Kurseong",
        is_primary: true,
        is_recommended: true,
        blocked: false,
        block_reason: "",
        distance_km: 68,
        duration_min: 180,
        slope_grade: "Moderate",
        landslide_risk: "Low",
        vehicle_note: "Shared Sumo and cabs run daily.",
        highlights: ["Kurseong"],
        coordinates: [
          [26.7271, 88.3953],
          [27.041, 88.2663],
        ],
      },
    ],
    enroute_stops: [],
    constraint_report: makeReport(),
  };
}

function makeBudgetResponse(): BudgetOptionsResponse {
  return {
    query: { origin: "Siliguri", destination: "Darjeeling", days: 3, travelers: 4, budget_inr: 18000 },
    options: [],
    budget_fit: {
      fits_any: false,
      fits: false,
      strict_budget: true,
      budget_cap_applied: true,
      entered_budget_per_person_inr: 4500,
      entered_total_budget_inr: 18000,
      travelers: 4,
      days: 3,
      matched_count: 0,
      min_regional_per_person_inr: 3200,
      closest_options: [],
      within_budget_alternatives: [],
      advisory: "Adjust budget to compare tiers.",
    },
    requested_destination_fit: null,
    within_budget_alternatives: [],
  };
}

function makeItineraryDetails(): ItineraryDetailsResponse {
  return {
    origin: "Siliguri",
    destination: "Darjeeling",
    days: 2,
    origin_resolved: { name: "Siliguri", lat: 26.7271, lng: 88.3953 },
    destination_resolved: { name: "Darjeeling", lat: 27.041, lng: 88.2663 },
    data_quality: "regional-anchored",
    wb_sk_alert: { active: false, title: "", message: "" },
    return_buffer_alert: { active: false, recommended_buffer_min: 0, title: "", message: "" },
    day_plans: [
      {
        day: 1,
        title: "Day 1 Climb",
        best_hours: "07:00 AM - 04:00 PM",
        rush_level: "Moderate",
        stops: ["Morning departure", "Midway stop", "Evening check-in"],
      },
    ],
    stays_and_dining: [],
    enroute_pins: [],
    constraint_report: makeReport(),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  delete document.documentElement.dataset.trailMode;
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  useRoomStore.getState().reset();
  usePreferencesStore.getState().reset();
});

describe("Sub-Phase 3B FareBenchmarkCard (F29) & AltitudeAmsChart (F30)", () => {
  it("computes bounded SVG geometry without NaN for multi-day, single-point, and empty profiles", () => {
    const multi = buildElevationChartGeometry(makeGurudongmarAms().elevation_profile);
    expect(multi.coords).toHaveLength(3);
    expect(multi.maxScaleM).toBe(5500);
    expect(multi.linePath).toContain("M ");
    expect(multi.areaPath).toContain("Z");
    expect(multi.linePath).not.toContain("NaN");
    expect(multi.areaPath).not.toContain("NaN");
    expect(multi.threshold2500Y).toBeGreaterThan(0);
    expect(multi.threshold2500Y).toBeLessThan(multi.baselineY);
    expect(multi.yTicksM).toContain(AMS_THRESHOLD_M);

    for (const coord of multi.coords) {
      expect(coord.x).toBeGreaterThanOrEqual(0);
      expect(coord.x).toBeLessThanOrEqual(CHART_WIDTH);
      expect(coord.y).toBeGreaterThanOrEqual(0);
      expect(coord.y).toBeLessThanOrEqual(CHART_HEIGHT);
    }

    const single = buildElevationChartGeometry([makeDarjeelingAms().elevation_profile[1]!]);
    expect(single.coords).toHaveLength(1);
    expect(single.maxScaleM).toBe(3000);
    expect(single.linePath).not.toContain("NaN");
    expect(single.areaPath).toBe("");

    const empty = buildElevationChartGeometry([]);
    expect(empty.coords).toHaveLength(0);
    expect(empty.linePath).toBe("");
    expect(empty.maxScaleM).toBe(3000);

    expect(getAmsRiskColorHex("low")).toBe("#1B5E3F");
    expect(getAmsRiskColorHex("moderate")).toBe("#C97A1B");
    expect(getAmsRiskColorHex("high")).toBe("#B83227");
  });

  it("renders loading shimmer and calm offline fallback in FareBenchmarkCard", () => {
    const { rerender } = render(
      <FareBenchmarkCard data={null} loading displayCurrency="INR" />
    );
    expect(
      screen.getByRole("status", { name: "Loading regional syndicate fares" })
    ).toBeInTheDocument();

    rerender(
      <FareBenchmarkCard data={null} loading={false} displayCurrency="INR" />
    );
    expect(screen.getByTestId("fare-benchmark-fallback")).toBeInTheDocument();
    expect(
      screen.getByText(/Fare comparisons load automatically/i)
    ).toBeInTheDocument();
  });

  it("renders all 3 tiers, recommended highlight, seasonal badge, and INR/USD conversion", () => {
    const fare = makeDarjeelingFare();
    const { rerender } = render(
      <FareBenchmarkCard data={fare} loading={false} displayCurrency="INR" />
    );

    expect(screen.getByText("Shared Sumo / Bolero")).toBeInTheDocument();
    expect(screen.getByText("Reserved Hatchback")).toBeInTheDocument();
    expect(screen.getByText("Reserved SUV")).toBeInTheDocument();
    expect(
      screen.getByText("Peak (Spring / Autumn) (1.2x)")
    ).toBeInTheDocument();
    expect(screen.getByText("INR 3,000 - INR 3,850")).toBeInTheDocument();

    const hatchCard = screen
      .getByTestId("fare-benchmark-card")
      .querySelector('[data-tier-id="reserved_hatchback"]');
    expect(hatchCard).toHaveAttribute("data-recommended", "true");
    expect(within(hatchCard as HTMLElement).getByText("Recommended")).toBeInTheDocument();

    rerender(
      <FareBenchmarkCard data={fare} loading={false} displayCurrency="USD" />
    );
    expect(screen.getByText("USD 36.00 - USD 46.20")).toBeInTheDocument();
  });

  it("renders Rangpo WB-SK handoff split for Gangtok and unavailable permit badges for Lachung", () => {
    const { rerender } = render(
      <FareBenchmarkCard
        data={makeGangtokFare()}
        loading={false}
        displayCurrency="INR"
      />
    );

    const split = screen.getByTestId("rangpo-handoff-split");
    expect(
      within(split).getByText("Rangpo WB-SK Syndicate Handoff Split")
    ).toBeInTheDocument();
    expect(within(split).getByText("WB Leg SUV")).toBeInTheDocument();
    expect(within(split).getByText("INR 3,250")).toBeInTheDocument();
    expect(within(split).getByText("SK Leg SUV")).toBeInTheDocument();
    expect(within(split).getByText("INR 3,800")).toBeInTheDocument();
    expect(within(split).getByText("Combined SUV")).toBeInTheDocument();
    expect(within(split).getByText("INR 7,050")).toBeInTheDocument();

    rerender(
      <FareBenchmarkCard
        data={makeLachungFare()}
        loading={false}
        displayCurrency="INR"
      />
    );
    expect(
      screen.getAllByText("Not Permitted / Unavailable")
    ).toHaveLength(2);
    const suvCard = screen
      .getByTestId("fare-benchmark-card")
      .querySelector('[data-tier-id="reserved_suv"]');
    expect(suvCard).toHaveAttribute("data-recommended", "true");
  });

  it("renders Low Altitude Risk for Darjeeling and hides the acclimatization night button", () => {
    render(
      <PothikMotionProvider reducedMotion="always">
        <AltitudeAmsChart
          data={makeDarjeelingAms()}
          loading={false}
          onAddAcclimatizationNight={vi.fn()}
        />
      </PothikMotionProvider>
    );

    const chart = screen.getByTestId("altitude-ams-chart");
    expect(chart).toHaveAttribute("data-ams-risk", "low");
    expect(within(chart).getByText("Low Altitude Risk")).toBeInTheDocument();
    expect(within(chart).getByText("2,042 m")).toBeInTheDocument();
    expect(
      within(chart).getByText(/Darjeeling Eden District Hospital/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Add Acclimatization Night (+1 Day)" })
    ).not.toBeInTheDocument();
  });

  it("renders High AMS Risk for Gurudongmar and invokes onAddAcclimatizationNight on click", () => {
    const onAddNight = vi.fn();
    render(
      <PothikMotionProvider reducedMotion="always">
        <AltitudeAmsChart
          data={makeGurudongmarAms()}
          loading={false}
          onAddAcclimatizationNight={onAddNight}
        />
      </PothikMotionProvider>
    );

    const chart = screen.getByTestId("altitude-ams-chart");
    expect(chart).toHaveAttribute("data-ams-risk", "high");
    expect(within(chart).getByText("High AMS Risk")).toBeInTheDocument();
    expect(within(chart).getByText("Rapid sleeping ascent to Lachen")).toBeInTheDocument();
    expect(within(chart).getByText("5,430 m")).toBeInTheDocument();
    expect(within(chart).getByText("50% O2")).toBeInTheDocument();
    expect(
      within(chart).getByText(/STNM Hospital \(Sochakgang, Gangtok\)/i)
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Add Acclimatization Night (+1 Day)" })
    );
    expect(onAddNight).toHaveBeenCalledTimes(1);
  });

  it("switches active stop telemetry cleanly when tapping a stop selector pill", () => {
    render(
      <PothikMotionProvider reducedMotion="always">
        <AltitudeAmsChart data={makeGurudongmarAms()} loading={false} />
      </PothikMotionProvider>
    );

    const telemetry = screen.getByTestId("active-stop-telemetry");
    expect(within(telemetry).getByText("5,430 m")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Day 1 · Lachen" }));

    expect(within(telemetry).getByText("2,750 m")).toBeInTheDocument();
    expect(within(telemetry).getByText("+2,628 m")).toBeInTheDocument();
    expect(within(telemetry).getByText("71% O2")).toBeInTheDocument();
    expect(within(telemetry).getByText("0 C")).toBeInTheDocument();
  });

  it("renders static SVG curve when Battery-Saver Trail Mode is active", () => {
    document.documentElement.dataset.trailMode = "true";

    render(
      <PothikMotionProvider reducedMotion="user">
        <AltitudeAmsChart data={makeGurudongmarAms()} loading={false} />
      </PothikMotionProvider>
    );

    expect(screen.getByTestId("altitude-ams-svg")).toHaveAttribute(
      "data-static",
      "true"
    );
    expect(screen.getByTestId("altitude-curve-path")).toHaveAttribute(
      "data-static",
      "true"
    );
  });

  it("hydrates both intelligence widgets inside TripStudioPage and increments days on acclimatization CTA", async () => {
    useTripStore.getState().setTripParams({
      origin: "Siliguri",
      destination: "Gurudongmar",
      days: 2,
      travelers: 4,
      travelMonth: 11,
    });

    vi.spyOn(pothikApi, "planRoutes").mockResolvedValue(makeRoutePlan());
    vi.spyOn(pothikApi, "getBudgetOptions").mockResolvedValue(makeBudgetResponse());
    vi.spyOn(pothikApi, "getItineraryDetails").mockResolvedValue(makeItineraryDetails());
    vi.spyOn(pothikApi, "getFareBenchmark").mockResolvedValue(makeGangtokFare());
    const amsSpy = vi
      .spyOn(pothikApi, "getAmsAssessment")
      .mockImplementation(async (payload) =>
        makeGurudongmarAms(payload.days ?? 2)
      );

    render(
      <PothikMotionProvider reducedMotion="always">
        <MemoryRouter initialEntries={["/plan"]}>
          <TripStudioPage />
        </MemoryRouter>
      </PothikMotionProvider>
    );

    await waitFor(
      () => {
        expect(screen.getByTestId("fare-benchmark-card")).toBeInTheDocument();
        expect(screen.getByTestId("altitude-ams-chart")).toBeInTheDocument();
      },
      { timeout: 2500 }
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Add Acclimatization Night (+1 Day)" })
    );

    expect(useTripStore.getState().days).toBe(3);

    await waitFor(
      () => {
        expect(amsSpy).toHaveBeenCalledWith(
          expect.objectContaining({ days: 3, destination: "Gurudongmar" }),
          expect.anything()
        );
      },
      { timeout: 2500 }
    );
  });

  it("keeps TripStudioPage resilient with calm fallbacks when intelligence calls fail offline", async () => {
    const offlineError = new ApiClientError({
      code: "OFFLINE",
      isOffline: true,
      userMessage: "You appear to be offline. Saved trip details remain available.",
    });

    vi.spyOn(pothikApi, "planRoutes").mockResolvedValue(makeRoutePlan());
    vi.spyOn(pothikApi, "getBudgetOptions").mockResolvedValue(makeBudgetResponse());
    vi.spyOn(pothikApi, "getItineraryDetails").mockResolvedValue(makeItineraryDetails());
    vi.spyOn(pothikApi, "getFareBenchmark").mockRejectedValue(offlineError);
    vi.spyOn(pothikApi, "getAmsAssessment").mockRejectedValue(offlineError);

    render(
      <PothikMotionProvider reducedMotion="always">
        <MemoryRouter initialEntries={["/plan"]}>
          <TripStudioPage />
        </MemoryRouter>
      </PothikMotionProvider>
    );

    await waitFor(
      () => {
        expect(screen.getByTestId("live-feasibility-gauge")).toHaveAttribute(
          "data-feasibility-status",
          "verified"
        );
        expect(screen.getByTestId("itinerary-day-1")).toBeInTheDocument();
        expect(screen.getByTestId("fare-benchmark-fallback")).toBeInTheDocument();
        expect(screen.getByTestId("altitude-ams-fallback")).toBeInTheDocument();
      },
      { timeout: 2500 }
    );

    expect(screen.queryByText("Offline mode active")).not.toBeInTheDocument();
  });
});
