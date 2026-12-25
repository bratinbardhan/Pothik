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
  BudgetOptionsResponse,
  ConstraintReport,
  ItineraryDetailsResponse,
  RoutePlanResponse,
  RouteReplanResponse,
} from "@/api/types";
import * as haptics from "@/design-system/haptics";
import { PothikMotionProvider } from "@/design-system/motion";
import CostBreakdownSheet from "@/features/trip-studio/CostBreakdownSheet";
import {
  computeCostBreakdown,
  mergeReplanPreservingLockedDays,
  normalizeItineraryDays,
  type NormalizedItineraryDay,
} from "@/features/trip-studio/itineraryNormalizer";
import { ItineraryTimeline } from "@/features/trip-studio/ItineraryTimeline";
import { TripStudioPage } from "@/features/trip-studio/TripStudioPage";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useRoomStore } from "@/store/useRoomStore";
import { useTripStore } from "@/store/useTripStore";

function makeReport(): ConstraintReport {
  return {
    status: "verified",
    summary: "All regional rules passed.",
    checks_passed: ["Daylight transit window verified"],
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
        highlights: ["Kurseong Tea Ridge"],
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
  const option = {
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
    food_options: ["Veg"],
    image_url: "",
    pricing_breakdown: {},
    cost_inputs: {
      base_daily_stay_inr: 3600,
      base_daily_food_per_person_inr: 400,
      base_daily_transport_inr: 1600,
      base_activities_per_person_inr: 250,
    },
  };

  return {
    query: {
      origin: "Siliguri",
      destination: "Darjeeling",
      days: 3,
      travelers: 4,
      budget_inr: 18000,
    },
    options: [option],
    budget_fit: {
      fits_any: true,
      fits: true,
      strict_budget: true,
      budget_cap_applied: true,
      entered_budget_per_person_inr: 4500,
      entered_total_budget_inr: 18000,
      travelers: 4,
      days: 3,
      matched_count: 1,
      min_regional_per_person_inr: 3200,
      closest_options: [option],
      within_budget_alternatives: [option],
      advisory: "",
    },
    requested_destination_fit: null,
    within_budget_alternatives: [option],
  };
}

function makeItineraryDetails(): ItineraryDetailsResponse {
  return {
    origin: "Siliguri",
    destination: "Darjeeling",
    days: 3,
    origin_resolved: { name: "Siliguri", lat: 26.7271, lng: 88.3953 },
    destination_resolved: { name: "Darjeeling", lat: 27.041, lng: 88.2663 },
    data_quality: "regional-anchored",
    wb_sk_alert: {
      active: false,
      title: "Intra-state corridor",
      message: "No border handoff needed.",
    },
    return_buffer_alert: {
      active: true,
      recommended_buffer_min: 60,
      title: "Return buffer",
      message: "Hold +60 mins for descent.",
    },
    day_plans: [
      {
        day: 1,
        title: "Siliguri to Darjeeling Hill Ascent",
        best_hours: "06:30 AM - 04:30 PM",
        rush_level: "Moderate",
        stops: [
          "Depart Siliguri via Rohini Road",
          "Kurseong Tea Estate Halt",
          "Chowrasta Evening Walk",
        ],
      },
      {
        day: 2,
        title: "Darjeeling Ridge & Monastery Circuit",
        best_hours: "05:30 AM - 04:00 PM",
        rush_level: "Peak",
        stops: [
          "Tiger Hill Dawn Viewpoint",
          "Batasia Loop & Ghoom Monastery",
          "Glenarys Bakery Tea Pause",
        ],
      },
      {
        day: 3,
        title: "Buffer-Protected Return to Siliguri",
        best_hours: "07:00 AM - 03:30 PM",
        rush_level: "Low",
        stops: [
          "Mall Road Morning Stroll",
          "Checkout & Hill Descent",
          "Arrive Siliguri Hub",
        ],
      },
    ],
    stays_and_dining: [
      {
        name: "Cedar Ridge Homestay",
        stay_inr: 3200,
        meal_inr: 280,
        diet_tags: ["Veg", "Local"],
        food_tags: ["Veg", "Local"],
        has_stay_and_dine: true,
        note: "Warm in-house meals.",
      },
    ],
    enroute_pins: [],
    constraint_report: makeReport(),
  };
}

function makeSampleDays(): NormalizedItineraryDay[] {
  return [
    {
      dayNumber: 1,
      title: "Siliguri to Darjeeling Ascent",
      transitEtaMinutes: 180,
      rushLevel: "Moderate",
      estimatedInr: 6000,
      stayHint: "Cedar Ridge Homestay",
      blocks: [
        { slot: "Morning", title: "Depart Siliguri via Rohini Road", detail: "Early start.", etaText: "~3h" },
        { slot: "Afternoon", title: "Kurseong Tea Estate Halt", detail: "Short break." },
        { slot: "Evening", title: "Chowrasta Evening Walk", detail: "Calm promenade." },
      ],
    },
    {
      dayNumber: 2,
      title: "Ridge & Tea Circuit",
      transitEtaMinutes: 90,
      rushLevel: "Peak",
      estimatedInr: 6000,
      stayHint: "Cedar Ridge Homestay",
      blocks: [
        { slot: "Morning", title: "Tiger Hill Dawn Viewpoint", detail: "Clear horizon window." },
        { slot: "Afternoon", title: "Batasia Loop & Ghoom Monastery", detail: "Local circuit." },
        { slot: "Evening", title: "Mall Road Bakery Stop", detail: "Warm tea pause." },
      ],
    },
    {
      dayNumber: 3,
      title: "Safe Return to Siliguri",
      transitEtaMinutes: 240,
      rushLevel: "Low",
      estimatedInr: 6000,
      blocks: [
        { slot: "Morning", title: "Market Walk", detail: "Morning check-out." },
        { slot: "Afternoon", title: "Hill Descent with Buffer", detail: "Protected return.", etaText: "~4h" },
        { slot: "Evening", title: "Arrive Siliguri Hub", detail: "Wrap up trip." },
      ],
    },
  ];
}

afterEach(() => {
  vi.restoreAllMocks();
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  useRoomStore.getState().reset();
  usePreferencesStore.getState().reset();
});

describe("Sub-Phase 2D Itinerary Timeline, Stop Locking & Cost Breakdown", () => {
  it("renders Day 1..3 cards with Morning/Afternoon/Evening blocks, ETAs, rush badges, and per-day INR totals", () => {
    const days = makeSampleDays();
    render(
      <PothikMotionProvider reducedMotion="always">
        <ItineraryTimeline
          days={days}
          lockedDays={[]}
          onToggleLockDay={() => {}}
          onTriggerReplan={() => {}}
          isReplanning={false}
          totalInr={18000}
          displayCurrency="INR"
          onOpenCostBreakdown={() => {}}
        />
      </PothikMotionProvider>
    );

    const day1 = screen.getByTestId("itinerary-day-1");
    expect(within(day1).getByText("Siliguri to Darjeeling Ascent")).toBeInTheDocument();
    expect(within(day1).getByText("Morning")).toBeInTheDocument();
    expect(within(day1).getByText("Afternoon")).toBeInTheDocument();
    expect(within(day1).getByText("Evening")).toBeInTheDocument();
    expect(within(day1).getByText("Moderate Rush")).toBeInTheDocument();
    expect(within(day1).getByText("INR 6,000")).toBeInTheDocument();
    expect(within(day1).getAllByText("~3h").length).toBeGreaterThanOrEqual(1);

    expect(within(screen.getByTestId("itinerary-day-2")).getByText("Peak Rush")).toBeInTheDocument();
    expect(within(screen.getByTestId("itinerary-day-3")).getByText("Low Rush")).toBeInTheDocument();
  });

  it("toggles Lock Day 1 button and triggers light haptic tick", () => {
    const tickSpy = vi.spyOn(haptics, "triggerLightTick").mockResolvedValue(true);
    const onToggle = vi.fn();
    const { rerender } = render(
      <PothikMotionProvider reducedMotion="always">
        <ItineraryTimeline
          days={makeSampleDays()}
          lockedDays={[]}
          onToggleLockDay={onToggle}
          onTriggerReplan={() => {}}
          isReplanning={false}
          totalInr={18000}
          displayCurrency="INR"
          onOpenCostBreakdown={() => {}}
        />
      </PothikMotionProvider>
    );

    const lockBtn = screen.getByRole("button", { name: "Lock Day 1" });
    expect(lockBtn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(lockBtn);
    expect(onToggle).toHaveBeenCalledWith(1);
    expect(tickSpy).toHaveBeenCalledTimes(1);

    rerender(
      <PothikMotionProvider reducedMotion="always">
        <ItineraryTimeline
          days={makeSampleDays()}
          lockedDays={[1]}
          onToggleLockDay={onToggle}
          onTriggerReplan={() => {}}
          isReplanning={false}
          totalInr={18000}
          displayCurrency="INR"
          onOpenCostBreakdown={() => {}}
        />
      </PothikMotionProvider>
    );

    const lockedBtn = screen.getByRole("button", { name: "Day 1 Locked" });
    expect(lockedBtn).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("itinerary-day-1")).toHaveAttribute("data-locked", "true");
  });

  it("preserves exact locked Day 1 object during mergeReplanPreservingLockedDays while updating Day 2 and Day 3", () => {
    const previous = makeSampleDays();
    const replanned: NormalizedItineraryDay[] = previous.map((day) => ({
      ...day,
      title: `Replanned Day ${day.dayNumber}`,
      estimatedInr: 4500,
      blocks: [
        { slot: "Morning", title: `New Stop A ${day.dayNumber}`, detail: "Updated" },
        { slot: "Afternoon", title: `New Stop B ${day.dayNumber}`, detail: "Updated" },
        { slot: "Evening", title: `New Stop C ${day.dayNumber}`, detail: "Updated" },
      ],
    }));

    const merged = mergeReplanPreservingLockedDays(previous, replanned, [1]);

    expect(merged).toHaveLength(3);
    expect(merged[0]).toBe(previous[0]);
    expect(merged[1]?.title).toBe("Replanned Day 2");
    expect(merged[2]?.title).toBe("Replanned Day 3");
  });

  it("preserves Day 1 stops intact during TripStudioPage mid-trip replan while adapting remaining days", async () => {
    vi.spyOn(pothikApi, "planRoutes").mockResolvedValue(makeRoutePlan());
    vi.spyOn(pothikApi, "getBudgetOptions").mockResolvedValue(makeBudgetResponse());
    vi.spyOn(pothikApi, "getItineraryDetails").mockResolvedValue(makeItineraryDetails());

    const replanResponse: RouteReplanResponse = {
      destination: "Darjeeling",
      origin: "Siliguri",
      disruption: "Weather / Rain Advisory",
      disruption_type: "weather",
      days_left: 3,
      remaining_days: 3,
      action_title: "Sheltered Tea & Heritage Adaptation",
      added_buffer_min: 45,
      estimated_cost_delta_inr: 600,
      summary: "Shifted remaining days indoors.",
      applied_changes: ["Replaced exposed viewpoints."],
      adjusted_steps: ["Replaced exposed viewpoints."],
      updated_days_plan: [
        {
          day: 1,
          title: "SHOULD NOT OVERWRITE DAY 1",
          best_hours: "09:00 AM - 03:00 PM",
          rush_level: "Low",
          stops: [
            "Overwritten Morning Stop",
            "Overwritten Afternoon Stop",
            "Overwritten Evening Stop",
          ],
        },
        {
          day: 2,
          title: "Sheltered Tea & Museum Day",
          best_hours: "08:30 AM - 04:00 PM",
          rush_level: "Low",
          stops: [
            "Happy Valley Tea Factory Tasting",
            "HMI Indoor Galleries",
            "Glenarys Covered Lounge",
          ],
        },
        {
          day: 3,
          title: "Calm Covered Return Day",
          best_hours: "08:00 AM - 03:00 PM",
          rush_level: "Low",
          stops: [
            "Ghoom Covered Prayer Hall",
            "Early Return via Rohini",
            "Arrive Siliguri Hub",
          ],
        },
      ],
      recommend_corridor_switch: false,
      corridor_guidance: "Use Rohini road.",
      budget_adjustment: {
        delta_inr: 600,
        suggested_tier: null,
        adjusted_total_inr: 18600,
        adjusted_per_person_inr: 4650,
        note: "Minor indoor allowance.",
      },
      packing_additions: ["Compact rain poncho"],
      custom_note_applied: null,
      updated_at_ist: "15:43 IST",
      constraint_report: makeReport(),
    };
    const replanSpy = vi
      .spyOn(pothikApi, "replanRoutes")
      .mockResolvedValue(replanResponse);

    render(
      <PothikMotionProvider reducedMotion="always">
        <MemoryRouter initialEntries={["/plan"]}>
          <TripStudioPage />
        </MemoryRouter>
      </PothikMotionProvider>
    );

    await waitFor(
      () => {
        expect(
          within(screen.getByTestId("itinerary-day-1")).getByText(
            "Depart Siliguri via Rohini Road"
          )
        ).toBeInTheDocument();
      },
      { timeout: 2500 }
    );

    fireEvent.click(screen.getByRole("button", { name: "Lock Day 1" }));
    expect(useTripStore.getState().lockedDays).toEqual([1]);

    fireEvent.click(
      screen.getByRole("button", { name: "Adapt Remaining Days" })
    );

    await waitFor(
      () => {
        expect(replanSpy).toHaveBeenCalledWith(
          expect.objectContaining({ locked_days: [1] })
        );
        expect(
          within(screen.getByTestId("itinerary-day-2")).getByText(
            "Happy Valley Tea Factory Tasting"
          )
        ).toBeInTheDocument();
      },
      { timeout: 2500 }
    );

    const day1Card = screen.getByTestId("itinerary-day-1");
    expect(
      within(day1Card).getByText("Depart Siliguri via Rohini Road")
    ).toBeInTheDocument();
    expect(
      within(day1Card).getByText("Kurseong Tea Estate Halt")
    ).toBeInTheDocument();
    expect(
      within(day1Card).getByText("Chowrasta Evening Walk")
    ).toBeInTheDocument();
    expect(
      within(day1Card).queryByText("Overwritten Morning Stop")
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/Locked Day 1 preserved intact/i)
    ).toBeInTheDocument();
  });

  it("lazy-mounts CostBreakdownSheet and shows Stay, Transport, Food, and Permits & Entry", async () => {
    vi.spyOn(pothikApi, "planRoutes").mockResolvedValue(makeRoutePlan());
    vi.spyOn(pothikApi, "getBudgetOptions").mockResolvedValue(makeBudgetResponse());
    vi.spyOn(pothikApi, "getItineraryDetails").mockResolvedValue(makeItineraryDetails());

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
      },
      { timeout: 2500 }
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Inspect Cost Breakdown" })
    );

    const sheet = await screen.findByTestId(
      "tactile-sheet-content",
      undefined,
      { timeout: 3000 }
    );
    expect(within(sheet).getByText("INR Cost Breakdown")).toBeInTheDocument();
    expect(within(sheet).getByText("Stay")).toBeInTheDocument();
    expect(within(sheet).getByText("Transport")).toBeInTheDocument();
    expect(within(sheet).getByText("Food")).toBeInTheDocument();
    expect(within(sheet).getByText("Permits & Entry")).toBeInTheDocument();
    expect(within(sheet).getByText("INR 16,800")).toBeInTheDocument();
    expect(within(sheet).getByText("INR 4,200")).toBeInTheDocument();
  });

  it("computes cost breakdown summing cleanly to totalInr with zero rounding drift", () => {
    const oddBreakdown = computeCostBreakdown({
      budgetInr: 17333,
      travelers: 3,
      days: 4,
      destination: "Gangtok",
    });

    const catSum = oddBreakdown.categories.reduce(
      (sum, category) => sum + category.totalInr,
      0
    );
    const pctSum = oddBreakdown.categories.reduce(
      (sum, category) => sum + category.sharePercent,
      0
    );

    expect(oddBreakdown.totalInr).toBe(17333);
    expect(catSum).toBe(17333);
    expect(pctSum).toBe(100);
    expect(oddBreakdown.perPersonInr).toBe(Math.round(17333 / 3));

    const zeroBreakdown = computeCostBreakdown({
      budgetInr: -500,
      travelers: 0,
      days: 0,
      destination: "Mirik",
    });
    expect(zeroBreakdown.totalInr).toBe(0);
    expect(zeroBreakdown.perPersonInr).toBe(0);
    expect(zeroBreakdown.categories.every((cat) => cat.totalInr === 0)).toBe(true);
  });

  it("normalizes backend itinerary details and produces a valid fallback when details are null", () => {
    const fromBackend = normalizeItineraryDays({
      details: makeItineraryDetails(),
      routePlan: makeRoutePlan(),
      origin: "Siliguri",
      destination: "Darjeeling",
      days: 3,
      budgetInr: 18000,
    });
    expect(fromBackend).toHaveLength(3);
    expect(fromBackend[0]?.stayHint).toBe("Cedar Ridge Homestay");
    expect(fromBackend[2]?.transitEtaMinutes).toBe(240);

    const offlineFallback = normalizeItineraryDays({
      details: null,
      routePlan: null,
      origin: "Bagdogra",
      destination: "Gangtok",
      days: 4,
      budgetInr: 25001,
    });
    expect(offlineFallback).toHaveLength(4);
    expect(
      offlineFallback.reduce((sum, day) => sum + day.estimatedInr, 0)
    ).toBe(25001);
    expect(offlineFallback[0]?.title).toContain("Bagdogra to Gangtok");
  });

  it("renders EmptyState cleanly when no days are available", () => {
    render(
      <PothikMotionProvider reducedMotion="always">
        <ItineraryTimeline
          days={[]}
          lockedDays={[]}
          onToggleLockDay={() => {}}
          onTriggerReplan={() => {}}
          isReplanning={false}
          totalInr={0}
          displayCurrency="INR"
          onOpenCostBreakdown={() => {}}
        />
      </PothikMotionProvider>
    );

    expect(screen.getByText("No schedule built yet")).toBeInTheDocument();
  });

  it("converts CostBreakdownSheet visually to USD while preserving INR-canonical transparency note", () => {
    const breakdown = computeCostBreakdown({
      budgetInr: 10000,
      travelers: 2,
      days: 2,
      destination: "Kurseong",
    });

    render(
      <PothikMotionProvider reducedMotion="always">
        <CostBreakdownSheet
          open
          onOpenChange={() => {}}
          breakdown={breakdown}
          displayCurrency="USD"
        />
      </PothikMotionProvider>
    );

    expect(screen.getByText("USD 120.00")).toBeInTheDocument();
    expect(screen.getByText("USD 60.00")).toBeInTheDocument();
    expect(
      screen.getByText(/All cost arithmetic is calculated in INR/i)
    ).toBeInTheDocument();
  });

  it("preserves locked days and shows calm advisory notice when replanRoutes fails offline", async () => {
    vi.spyOn(pothikApi, "planRoutes").mockResolvedValue(makeRoutePlan());
    vi.spyOn(pothikApi, "getBudgetOptions").mockResolvedValue(makeBudgetResponse());
    vi.spyOn(pothikApi, "getItineraryDetails").mockResolvedValue(makeItineraryDetails());
    vi.spyOn(pothikApi, "replanRoutes").mockRejectedValue(
      new ApiClientError({
        code: "OFFLINE",
        isOffline: true,
        userMessage: "You appear to be offline. Saved trip details remain available.",
      })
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
        expect(
          within(screen.getByTestId("itinerary-day-1")).getByText(
            "Depart Siliguri via Rohini Road"
          )
        ).toBeInTheDocument();
      },
      { timeout: 2500 }
    );

    fireEvent.click(screen.getByRole("button", { name: "Lock Day 1" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Adapt Remaining Days" })
    );

    await waitFor(
      () => {
        expect(
          screen.getByText(/Locked day plans remain preserved/i)
        ).toBeInTheDocument();
      },
      { timeout: 2500 }
    );

    expect(
      within(screen.getByTestId("itinerary-day-1")).getByText(
        "Depart Siliguri via Rohini Road"
      )
    ).toBeInTheDocument();
  });
});
