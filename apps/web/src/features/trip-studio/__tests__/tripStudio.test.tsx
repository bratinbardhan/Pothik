import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, pothikApi } from "@/api/client";
import type {
  BudgetOptionsResponse,
  BudgetTierOption,
  ConstraintReport,
  RoutePlanResponse,
  VibePlanResponse,
} from "@/api/types";
import { PothikMotionProvider } from "@/design-system/motion";
import {
  computeFeasibilityMetrics,
  departureHourToFloat,
  fromBackendFoodPref,
  resolveFixForConstraintItem,
  toBackendFoodPref,
} from "@/features/trip-studio/fixMapper";
import { TripStudioPage } from "@/features/trip-studio/TripStudioPage";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useRoomStore } from "@/store/useRoomStore";
import { useTripStore } from "@/store/useTripStore";

function makeConstraintReport(
  overrides: Partial<ConstraintReport> = {}
): ConstraintReport {
  return {
    status: "verified",
    summary: "All 4 regional rules passed for Siliguri to Darjeeling.",
    checks_passed: [
      "Single-state corridor (WB) with no WB-SK taxi handoff",
      "Daylight arrival before 17:00 IST (10:30 IST)",
    ],
    warnings: [],
    auto_adjustments: {
      recommended_departure_hour: null,
      extra_buffer_mins: 0,
      suggested_staging_hub: null,
      notes: [],
    },
    rules_evaluated: 4,
    badges: ["Verified"],
    ...overrides,
  };
}

function makeRoutePlan(
  report: ConstraintReport,
  origin = "Siliguri",
  destination = "Darjeeling"
): RoutePlanResponse {
  return {
    origin,
    destination,
    origin_resolved: { name: origin, lat: 26.7271, lng: 88.3953 },
    destination_resolved: { name: destination, lat: 27.041, lng: 88.2663 },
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
        vehicle_note: "Shared Sumo and reserved cabs operate daily.",
        highlights: ["Kurseong Tea Ridge"],
        coordinates: [
          [26.7271, 88.3953],
          [27.041, 88.2663],
        ],
      },
    ],
    enroute_stops: [],
    constraint_report: report,
  };
}

function makeBudgetOption(
  overrides: Partial<BudgetTierOption> = {}
): BudgetTierOption {
  return {
    destination_id: "darjeeling",
    destination_name: "Darjeeling",
    region: "North Bengal Hills",
    elevation_m: 2042,
    days: 3,
    travelers: 4,
    road_km: 68,
    travel_time_hr: 3,
    tier_label: "Balanced Hill Tier",
    estimated_total_inr: 16800,
    per_person_inr: 4200,
    transport_inr: 4800,
    stay_inr: 7200,
    food_inr: 3200,
    activities_inr: 1000,
    buffer_inr: 600,
    rooms_needed: 2,
    nights: 2,
    vehicle_recommendation: "Reserved Hatchback",
    stay_style: "Heritage homestay",
    matched_tier: "balanced",
    matched_tier_label: "Balanced Comfort",
    fits_budget: true,
    within_budget: true,
    budget_status: "within_budget",
    remaining_budget_inr: 1200,
    remaining_per_person_inr: 300,
    shortfall_total_inr: 0,
    shortfall_per_person_inr: 0,
    min_viable_total_inr: 12800,
    min_viable_per_person_inr: 3200,
    suggested_days: 3,
    all_tiers: {},
    best_months: "Oct-Nov, Mar-May",
    rush_summary: "Moderate",
    age_fit_note: "Comfortable pace",
    permit_required: false,
    permit_notes: "",
    wb_sk_border_note: "",
    stay_highlight: {
      name: "Ridge Homestay",
      avg_stay_inr: 3600,
      has_stay_and_dine: true,
    },
    dining_highlight: {
      name: "Hill Kitchen",
      avg_meal_inr: 280,
      diet_tags: ["Veg", "Local"],
    },
    en_route_preview: ["Kurseong"],
    corridor_id: "nh110-primary",
    why_chosen: "Fits ceiling cleanly.",
    vibes: ["Scenic"],
    tags: ["Tea"],
    food_options: ["Veg", "Non-Veg"],
    image_url: "",
    pricing_breakdown: {},
    cost_inputs: {
      base_daily_stay_inr: 3600,
      base_daily_food_per_person_inr: 400,
      base_daily_transport_inr: 1600,
      base_activities_per_person_inr: 250,
    },
    ...overrides,
  };
}

function makeBudgetResponse(
  options: BudgetTierOption[] = [
    makeBudgetOption({
      destination_id: "darjeeling",
      destination_name: "Darjeeling",
      matched_tier_label: "Balanced Comfort",
      estimated_total_inr: 16800,
      per_person_inr: 4200,
    }),
    makeBudgetOption({
      destination_id: "kurseong",
      destination_name: "Kurseong",
      matched_tier_label: "Value Retreat",
      estimated_total_inr: 13200,
      per_person_inr: 3300,
    }),
    makeBudgetOption({
      destination_id: "kalimpong",
      destination_name: "Kalimpong",
      matched_tier_label: "Comfort Escape",
      estimated_total_inr: 21600,
      per_person_inr: 5400,
      fits_budget: false,
      within_budget: false,
      shortfall_total_inr: 3600,
      min_viable_total_inr: 21600,
    }),
  ]
): BudgetOptionsResponse {
  return {
    query: {
      origin: "Siliguri",
      destination: "Darjeeling",
      days: 3,
      travelers: 4,
      budget_inr: 18000,
    },
    options,
    budget_fit: {
      fits_any: true,
      fits: true,
      strict_budget: true,
      budget_cap_applied: true,
      entered_budget_per_person_inr: 4500,
      entered_total_budget_inr: 18000,
      travelers: 4,
      days: 3,
      matched_count: 2,
      min_regional_per_person_inr: 3200,
      closest_options: options,
      within_budget_alternatives: options.slice(0, 2),
      advisory: "",
    },
    requested_destination_fit: null,
    within_budget_alternatives: options.slice(0, 2),
  };
}

function renderTripStudio() {
  return render(
    <PothikMotionProvider reducedMotion="always">
      <MemoryRouter initialEntries={["/plan"]}>
        <TripStudioPage />
      </MemoryRouter>
    </PothikMotionProvider>
  );
}

beforeEach(() => {
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  useRoomStore.getState().reset();
  usePreferencesStore.getState().reset();
  vi.spyOn(pothikApi, "planRoutes").mockResolvedValue(
    makeRoutePlan(makeConstraintReport())
  );
  vi.spyOn(pothikApi, "getBudgetOptions").mockResolvedValue(
    makeBudgetResponse()
  );
  vi.spyOn(pothikApi, "searchPlaces").mockResolvedValue({
    query: "",
    results: [],
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  useRoomStore.getState().reset();
  usePreferencesStore.getState().reset();
});

describe("Trip Studio & Live Feasibility Gauge (F22)", () => {
  it("renders controls, regional presets, budget AnimatedNumber, and gauge", () => {
    renderTripStudio();

    expect(
      screen.getByRole("heading", { name: "Plan Your Hill Corridor" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Siliguri to Darjeeling/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Bagdogra to Gangtok/i })
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Origin")).toHaveValue("Siliguri");
    expect(screen.getByLabelText("Destination")).toHaveValue("Darjeeling");
    expect(screen.getByText("INR 18,000")).toBeInTheDocument();
  });

  it("runs debounced planRoutes and getBudgetOptions and renders Field Verified 100% with 3 budget tiers", async () => {
    renderTripStudio();

    await waitFor(
      () => {
        const gauge = screen.getByTestId("live-feasibility-gauge");
        expect(gauge).toHaveAttribute("data-feasibility-status", "verified");
        expect(within(gauge).getByText("Field Verified")).toBeInTheDocument();
        expect(within(gauge).getByText("100%")).toBeInTheDocument();

        const tiersSection = screen.getByRole("region", {
          name: "Budget tier options",
        });
        expect(
          within(tiersSection).getByText("Balanced Comfort")
        ).toBeInTheDocument();
        expect(
          within(tiersSection).getByText("Value Retreat")
        ).toBeInTheDocument();
        expect(
          within(tiersSection).getByText("Comfort Escape")
        ).toBeInTheDocument();
      },
      { timeout: 2500 }
    );
  });

  it("switches traveler profile to Seniors and updates gauge live to Safety Alert on drive cap violation", async () => {
    const planSpy = vi.spyOn(pothikApi, "planRoutes").mockImplementation(
      async (payload) => {
        if (payload.age_group === "Seniors") {
          return makeRoutePlan(
            makeConstraintReport({
              status: "violation",
              summary: "1 hard rule violation detected.",
              checks_passed: [],
              warnings: [
                {
                  code: "DRIVE_CAP_EXCEEDED",
                  severity: "violation",
                  title: "Daily Drive Cap Exceeded (Seniors)",
                  reason:
                    "Estimated transit is 5.2 hrs, exceeding the 4.5 hr daily hill-driving cap for Seniors travelers.",
                  remediation:
                    "Split the drive with a midway overnight stay in Kurseong.",
                  time_buffer_mins: 0,
                },
              ],
            })
          );
        }
        return makeRoutePlan(makeConstraintReport());
      }
    );

    renderTripStudio();
    await screen.findByTestId("live-feasibility-gauge", undefined, {
      timeout: 2500,
    });

    fireEvent.click(screen.getByRole("button", { name: "Seniors" }));

    await waitFor(
      () => {
        expect(screen.getByTestId("live-feasibility-gauge")).toHaveAttribute(
          "data-feasibility-status",
          "alert"
        );
      },
      { timeout: 2500 }
    );

    expect(planSpy).toHaveBeenCalledWith(
      expect.objectContaining({ age_group: "Seniors" }),
      expect.anything()
    );
    expect(
      screen.getByText("Daily Drive Cap Exceeded (Seniors)")
    ).toBeInTheDocument();
  });

  it("flags winter post-dusk transit for December 15:30 departure and exposes Shift Departure to 07:00", async () => {
    vi.spyOn(pothikApi, "planRoutes").mockImplementation(async (payload) => {
      if (payload.travel_month === 12 && (payload.departure_hour ?? 0) >= 15) {
        return makeRoutePlan(
          makeConstraintReport({
            status: "violation",
            summary: "1 hard rule violation detected.",
            warnings: [
              {
                code: "POST_DUSK_HILL_TRANSIT",
                severity: "violation",
                title: "Post-Dusk Hill Arrival",
                reason:
                  "Departing at 15:30 IST puts arrival near 18:30 IST, past the Winter dusk cutoff of 17:00 IST.",
                remediation: "Shift departure earlier to arrive in daylight.",
                time_buffer_mins: 0,
              },
            ],
          })
        );
      }
      return makeRoutePlan(makeConstraintReport());
    });

    renderTripStudio();
    await screen.findByTestId("live-feasibility-gauge", undefined, {
      timeout: 2500,
    });

    fireEvent.change(screen.getByLabelText("Travel Month"), {
      target: { value: "12" },
    });
    fireEvent.change(screen.getByLabelText("Departure Hour"), {
      target: { value: "15:30" },
    });

    const fixButton = await screen.findByRole(
      "button",
      { name: "Shift Departure to 07:00" },
      { timeout: 2500 }
    );
    expect(fixButton).toBeInTheDocument();
    expect(screen.getByTestId("live-feasibility-gauge")).toHaveAttribute(
      "data-feasibility-status",
      "alert"
    );
  });

  it("opens ExplainableRuleSheet and applies Shift Departure to 07:00 to re-verify as Field Verified", async () => {
    vi.spyOn(pothikApi, "planRoutes").mockImplementation(async (payload) => {
      if ((payload.departure_hour ?? 0) >= 15) {
        return makeRoutePlan(
          makeConstraintReport({
            status: "violation",
            summary: "Arrival falls after dusk.",
            warnings: [
              {
                code: "POST_DUSK_HILL_TRANSIT",
                severity: "violation",
                title: "Post-Dusk Hill Arrival",
                reason: "Arrival passes the 17:00 IST winter dusk cutoff.",
                remediation: "Depart in the morning instead.",
                time_buffer_mins: 0,
              },
            ],
          })
        );
      }
      return makeRoutePlan(makeConstraintReport());
    });

    useTripStore.getState().setTripParams({
      travelMonth: 12,
      departureHour: "15:30",
    });

    renderTripStudio();
    await screen.findByRole(
      "button",
      { name: "Shift Departure to 07:00" },
      { timeout: 2500 }
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Inspect Rules & Fixes/i })
    );

    const sheet = await screen.findByTestId(
      "tactile-sheet-content",
      undefined,
      { timeout: 3000 }
    );
    expect(
      within(sheet).getByText("Regional Feasibility & Rule Check")
    ).toBeInTheDocument();
    expect(
      within(sheet).getByText("Arrival passes the 17:00 IST winter dusk cutoff.")
    ).toBeInTheDocument();

    fireEvent.click(
      within(sheet).getByRole("button", { name: "Shift Departure to 07:00" })
    );

    expect(useTripStore.getState().departureHour).toBe("07:00");
    await waitFor(
      () => {
        expect(screen.getByTestId("live-feasibility-gauge")).toHaveAttribute(
          "data-feasibility-status",
          "verified"
        );
      },
      { timeout: 2500 }
    );
  });

  it("applies Bagdogra to Gangtok preset into useTripStore", async () => {
    renderTripStudio();

    fireEvent.click(
      screen.getByRole("button", { name: /Bagdogra to Gangtok/i })
    );

    const trip = useTripStore.getState();
    expect(trip.origin).toBe("Bagdogra");
    expect(trip.destination).toBe("Gangtok");
    expect(trip.days).toBe(4);
    expect(trip.travelers).toBe(4);
    expect(trip.budgetInr).toBe(32000);
    expect(trip.profile).toBe("Family");
    expect(trip.travelMonth).toBe(10);
    expect(trip.departureHour).toBe("07:00");
  });

  it("queries debounced pothikApi.searchPlaces when typing Destination and applies selected suggestion", async () => {
    const searchSpy = vi
      .spyOn(pothikApi, "searchPlaces")
      .mockResolvedValue({
        query: "Pel",
        results: [
          {
            name: "Pelling",
            display_name: "Pelling, West Sikkim",
            locality: "Gyalshing",
            city: "Pelling",
            state: "Sikkim",
            lat: 27.3198,
            lng: 88.2403,
            source: "seed",
          },
        ],
      });

    renderTripStudio();

    const destInput = screen.getByLabelText("Destination");
    fireEvent.change(destInput, { target: { value: "Pel" } });

    const option = await screen.findByRole(
      "button",
      { name: /Pelling/i },
      { timeout: 2500 }
    );
    expect(searchSpy).toHaveBeenCalledWith(
      expect.objectContaining({ q: "Pel", limit: 5 }),
      expect.anything()
    );

    fireEvent.click(option);
    expect(useTripStore.getState().destination).toBe("Pelling");
  });

  it("submits Vibe Prompt via pothikApi.parseVibePlan and hydrates trip store", async () => {
    const vibeResponse: VibePlanResponse = {
      parsed_intent: {
        origin: "Bagdogra",
        days: 5,
        travelers: 6,
        budget_inr: 42000,
        total_budget_inr: 42000,
        budget_per_person_inr: 7000,
        budget_explicit: true,
        age_group: "Family",
        food_pref: "Veg",
        vibe: "Scenic",
        vibe_cues: ["sunrise"],
        target_destination: "Pelling",
        parser_source: "fallback",
        ai_note: "Structured offline.",
      },
      parsed: {
        origin: "Bagdogra",
        days: 5,
        travelers: 6,
        budget_inr: 42000,
        total_budget_inr: 42000,
        budget_per_person_inr: 7000,
        budget_explicit: true,
        age_group: "Family",
        food_pref: "Veg",
        vibe: "Scenic",
        vibe_cues: ["sunrise"],
        target_destination: "Pelling",
        parser_source: "fallback",
        ai_note: "Structured offline.",
      },
      options: [],
      budget_fit: makeBudgetResponse().budget_fit,
      requested_destination_fit: null,
      within_budget_alternatives: [],
    };

    const vibeSpy = vi
      .spyOn(pothikApi, "parseVibePlan")
      .mockResolvedValue(vibeResponse);

    renderTripStudio();

    fireEvent.change(screen.getByLabelText("Describe Your Trip"), {
      target: {
        value: "6 family veg from Bagdogra to Pelling for 5 days under 42000",
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Parse Vibe" }));

    await waitFor(() => {
      expect(vibeSpy).toHaveBeenCalledTimes(1);
      expect(useTripStore.getState().destination).toBe("Pelling");
    });

    const trip = useTripStore.getState();
    expect(trip.origin).toBe("Bagdogra");
    expect(trip.days).toBe(5);
    expect(trip.travelers).toBe(6);
    expect(trip.budgetInr).toBe(42000);
    expect(trip.profile).toBe("Family");
    expect(trip.diet).toBe("Veg");
  });

  it("renders calm advisory ErrorNotice when offline and keeps controls usable", async () => {
    const offlineErr = new ApiClientError({
      code: "OFFLINE",
      isOffline: true,
      userMessage: "You appear to be offline. Saved trip details remain available.",
    });
    vi.spyOn(pothikApi, "planRoutes").mockRejectedValue(offlineErr);
    vi.spyOn(pothikApi, "getBudgetOptions").mockRejectedValue(offlineErr);

    renderTripStudio();

    expect(
      await screen.findByText("Offline mode active", undefined, { timeout: 2500 })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "You appear to be offline. Saved trip details remain available."
      )
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Destination")).toBeEnabled();
  });

  it("maps F22 constraint items deterministically in fixMapper.ts", () => {
    const ctx = {
      days: 3,
      departureHour: "15:30",
      travelMonth: 7,
      profile: "Seniors" as const,
    };

    expect(
      resolveFixForConstraintItem(
        { code: "POST_DUSK_HILL_TRANSIT", title: "Winter dusk breach" },
        ctx
      )?.tripPatch
    ).toEqual({ departureHour: "07:00" });

    expect(
      resolveFixForConstraintItem(
        { code: "DRIVE_CAP_EXCEEDED", title: "Daily Drive Cap Exceeded" },
        ctx
      )?.tripPatch
    ).toEqual({ days: 4, departureHour: "07:00" });

    expect(
      resolveFixForConstraintItem(
        { code: "HIGH_ALTITUDE_ACCLIMATIZATION", title: "Rapid ascent AMS" },
        ctx
      )?.tripPatch
    ).toEqual({ days: 4 });

    expect(
      resolveFixForConstraintItem(
        { code: "DOOARS_MONSOON_CLOSURE", title: "Gorumara monsoon closure" },
        ctx
      )?.tripPatch
    ).toEqual({ travelMonth: 11 });

    expect(
      resolveFixForConstraintItem(
        { code: "SIKKIM_PERMIT_LEAD_TIME", title: "PAP lead time" },
        ctx
      )?.navigateTo
    ).toBe("/permits");

    expect(
      resolveFixForConstraintItem(
        { code: "WB_SK_BORDER_HANDOFF", title: "Rangpo border handoff" },
        ctx
      )?.navigateTo
    ).toBe("/live");

    expect(
      resolveFixForConstraintItem(
        { code: "RETURN_TRANSIT_BUFFER", title: "NJP return margin" },
        ctx
      )?.tripPatch
    ).toEqual({ departureHour: "06:30" });

    expect(computeFeasibilityMetrics(null)).toMatchObject({
      score: 0,
      status: "unverified",
    });

    expect(
      computeFeasibilityMetrics(makeConstraintReport({ status: "verified" }))
    ).toMatchObject({
      score: 100,
      status: "verified",
    });
  });

  it("converts departure hour strings and diet preferences to backend formats cleanly", () => {
    expect(departureHourToFloat("07:30")).toBe(7.5);
    expect(departureHourToFloat("15:30")).toBe(15.5);
    expect(toBackendFoodPref("Any")).toBe("All");
    expect(toBackendFoodPref("Regional")).toBe("Local");
    expect(fromBackendFoodPref("Local")).toBe("Regional");
    expect(fromBackendFoodPref("All")).toBe("Any");
  });
});
