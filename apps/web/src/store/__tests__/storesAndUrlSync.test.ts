import { afterEach, describe, expect, it, vi } from "vitest";
import type { ConstraintReport, ProactiveCheckResponse } from "@/api/types";
import {
  PREFERENCES_STORAGE_KEY,
  useConnectivityStore,
  usePreferencesStore,
  useRoomStore,
  useTripStore,
} from "@/store";
import { formatDisplayMoney } from "@/utils/money";
import {
  buildCrewRoutePath,
  buildPlanSearchParams,
  normalizeRoomCode,
  parsePlanSearchParams,
} from "@/utils/urlSync";

const SAMPLE_CONSTRAINT_REPORT: ConstraintReport = {
  status: "advisory",
  summary: "1 regional advisory item for Siliguri to Gangtok.",
  checks_passed: ["Daylight arrival before 17:00 IST"],
  warnings: [
    {
      code: "WB_SK_BORDER_HANDOFF",
      severity: "advisory",
      title: "WB-SK Checkpost Handoff at Rangpo Checkpost",
      reason: "Plan +45 mins for vehicle handoff.",
      remediation: "Book an SK-plated local vehicle for sightseeing.",
      time_buffer_mins: 45,
    },
  ],
  auto_adjustments: {
    recommended_departure_hour: "06:30 IST",
    extra_buffer_mins: 45,
    suggested_staging_hub: null,
    notes: ["Added +45 min buffer for Rangpo Checkpost."],
  },
  rules_evaluated: 5,
  badges: ["WB-SK Handoff (+45m)"],
};

const SAMPLE_PROACTIVE_REPORT: ProactiveCheckResponse = {
  status: "advisory",
  summary: "Heavy fog watch along Peshok ridge.",
  checked_at_ist: "13:40 IST",
  source: "provided",
  triggers: [
    {
      code: "FOG_VISIBILITY_LOW",
      severity: "advisory",
      title: "Morning Fog Advisory",
      reason: "Visibility below 2000m on upper bends.",
      remediation: "Shift departure by 30 minutes.",
      bypass_corridor: null,
      inr_delta_estimate: 0,
      time_buffer_mins: 30,
      action_type: "SHIFT_DEPARTURE",
      suggested_window: "08:30 - 11:00 IST",
      recommended_departure_shift: "08:00 IST",
    },
  ],
  recommended_actions: ["Hold +30 minute visibility buffer."],
  total_inr_delta_estimate: 0,
  constraint_report: SAMPLE_CONSTRAINT_REPORT,
};

describe("Zustand stores, URL deep-link sync, and INR formatting", () => {
  afterEach(() => {
    useTripStore.getState().reset();
    useConnectivityStore.getState().reset();
    useRoomStore.getState().reset();
    usePreferencesStore.getState().reset();
    delete document.documentElement.dataset.highContrast;
    delete document.documentElement.dataset.trailMode;
    try {
      window.localStorage.clear();
    } catch {
      // Ignore if mocked storage throws in a specific test case.
    }
    vi.restoreAllMocks();
  });

  it("parses valid /plan query parameters accurately", () => {
    const parsed = parsePlanSearchParams(
      "/plan?origin=Bagdogra&dest=Gangtok&days=5&travelers=6&budget=42000&profile=Family&month=12&depart=06:30".replace(
        "/plan",
        ""
      )
    );

    expect(parsed).toEqual({
      origin: "Bagdogra",
      destination: "Gangtok",
      days: 5,
      travelers: 6,
      budgetInr: 42000,
      profile: "Family",
      travelMonth: 12,
      departureHour: "06:30",
    });
  });

  it("clamps out-of-range numeric bounds and ignores invalid profile or departure time", () => {
    const parsed = parsePlanSearchParams(
      "destination=Lachung&days=99&travelers=0&budget=50&profile=Astronaut&month=15&depart=25:99&room=gtk-5501"
    );

    expect(parsed.destination).toBe("Lachung");
    expect(parsed.days).toBe(14);
    expect(parsed.travelers).toBe(1);
    expect(parsed.budgetInr).toBe(1000);
    expect(parsed.travelMonth).toBe(12);
    expect(parsed.profile).toBeUndefined();
    expect(parsed.departureHour).toBeUndefined();
    expect(parsed.roomCode).toBe("GTK-5501");
  });

  it("round-trips buildPlanSearchParams cleanly through parsePlanSearchParams", () => {
    const input = {
      origin: "NJP",
      destination: "Kalimpong",
      days: 4,
      travelers: 3,
      budgetInr: 22500,
      profile: "Seniors" as const,
      travelMonth: 3,
      departureHour: "07:00",
      roomCode: "klp-204",
    };

    const query = buildPlanSearchParams(input);
    const roundTripped = parsePlanSearchParams(query);

    expect(roundTripped).toEqual({
      ...input,
      roomCode: "KLP-204",
    });
  });

  it("normalizes valid room codes and rejects invalid or traversal strings", () => {
    expect(normalizeRoomCode(" gtk-5501 ")).toBe("GTK-5501");
    expect(buildCrewRoutePath(" gtk-5501 ", { guest: true })).toBe(
      "/crew/GTK-5501?guest=1"
    );
    expect(buildCrewRoutePath("gtk-5501")).toBe("/crew/GTK-5501");
    expect(normalizeRoomCode("../bad")).toBeNull();
    expect(normalizeRoomCode("ab")).toBeNull();
    expect(buildCrewRoutePath("../bad", { guest: true })).toBe("/crew");
  });

  it("hydrates useTripStore from URL, sorts lockedDays ascending, and stores reports", () => {
    const store = useTripStore.getState();
    store.hydrateFromUrlSearch(
      "?origin=Bagdogra&dest=Pelling&days=5&travelers=4&budget=36000&profile=Mixed&month=10&depart=06:15"
    );
    store.toggleLockedDay(3);
    store.toggleLockedDay(1);
    store.toggleLockedDay(2);
    store.toggleLockedDay(2);
    store.setConstraintReport(SAMPLE_CONSTRAINT_REPORT);
    store.setProactiveReport(SAMPLE_PROACTIVE_REPORT);

    const state = useTripStore.getState();
    expect(state.origin).toBe("Bagdogra");
    expect(state.destination).toBe("Pelling");
    expect(state.days).toBe(5);
    expect(state.budgetInr).toBe(36000);
    expect(state.profile).toBe("Mixed");
    expect(state.lockedDays).toEqual([1, 3]);
    expect(state.constraintReport?.status).toBe("advisory");
    expect(state.proactiveReport?.source).toBe("provided");
    expect(parsePlanSearchParams(state.toUrlSearch()).destination).toBe("Pelling");
  });

  it("clamps pendingOpsCount and capsuleReadySteps in useConnectivityStore and marks synced", () => {
    const store = useConnectivityStore.getState();
    store.setOnline(false);
    store.setPendingOpsCount(-4);
    expect(useConnectivityStore.getState().pendingOpsCount).toBe(0);

    store.setPendingOpsCount(7);
    store.setCapsuleReadySteps(9);
    expect(useConnectivityStore.getState().capsuleReadySteps).toBe(5);

    store.setCapsuleReadySteps(-2);
    expect(useConnectivityStore.getState().capsuleReadySteps).toBe(0);

    store.setSyncStatus(true, "Temporary pause");
    store.markSynced("2026-12-25T08:15:00.000Z");

    const state = useConnectivityStore.getState();
    expect(state.isOnline).toBe(false);
    expect(state.pendingOpsCount).toBe(7);
    expect(state.isSyncing).toBe(false);
    expect(state.lastSyncError).toBeNull();
    expect(state.lastSyncedAt).toBe("2026-12-25T08:15:00.000Z");
  });

  it("hydrates useRoomStore, applies room snapshot fields, and clears cleanly", () => {
    const store = useRoomStore.getState();
    const code = store.hydrateFromRouteParam(" gtk-5501 ", true);
    expect(code).toBe("GTK-5501");

    store.setGuestName("Rina");
    store.applyRoomSnapshot({
      room_code: "gtk-5501",
      members: [{ name: "Rina", origin: "Siliguri" }],
      expenses: [
        {
          id: 1,
          paid_by: "Rina",
          category: "Cab",
          amount: 1200,
          note: "Shared Sumo",
          client_uuid: "exp-1",
        },
      ],
      checklist: [
        { id: "id-proof", label: "Voter ID", checked: true },
        { id: "layers", label: "Warm Fleece", checked: false },
      ],
      stop_votes: {
        "batasia:rina": {
          stop_id: "batasia",
          label: "Batasia Loop",
          voter: "Rina",
          vote: "in",
        },
      },
    });
    store.setWsConnected(true);

    const hydrated = useRoomStore.getState();
    expect(hydrated.roomCode).toBe("GTK-5501");
    expect(hydrated.isGuestMode).toBe(true);
    expect(hydrated.guestName).toBe("Rina");
    expect(hydrated.members).toHaveLength(1);
    expect(hydrated.expenses).toHaveLength(1);
    expect(hydrated.checklist).toEqual({ "id-proof": true, layers: false });
    expect(hydrated.stopVotes["batasia:rina"]?.vote).toBe("in");
    expect(hydrated.wsConnected).toBe(true);

    store.clearRoom();
    const cleared = useRoomStore.getState();
    expect(cleared.roomCode).toBeNull();
    expect(cleared.members).toHaveLength(0);
    expect(cleared.expenses).toHaveLength(0);
    expect(cleared.checklist).toEqual({});
    expect(cleared.stopVotes).toEqual({});
    expect(cleared.wsConnected).toBe(false);
  });

  it("syncs highContrast and trailMode DOM attributes and survives restricted localStorage", () => {
    const store = usePreferencesStore.getState();
    store.toggleTrailMode();
    store.toggleHighContrast();
    store.setDisplayCurrency("USD");

    expect(document.documentElement.dataset.trailMode).toBe("true");
    expect(document.documentElement.dataset.highContrast).toBe("true");
    expect(window.localStorage.getItem(PREFERENCES_STORAGE_KEY)).toContain(
      '"trailMode":true'
    );

    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });

    expect(() => store.toggleTrailMode()).not.toThrow();
    expect(document.documentElement.dataset.trailMode).toBeUndefined();
    expect(() => store.hydratePreferencesFromStorage()).not.toThrow();
    expect(usePreferencesStore.getState().displayCurrency).toBe("INR");
  });

  it("hydrates valid preferences from storage while rejecting unknown currency values", () => {
    window.localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({
        displayCurrency: "EUR",
        highContrast: true,
        reduceMotion: true,
        trailMode: false,
        elderlyMode: true,
        voiceNarration: false,
      })
    );

    usePreferencesStore.getState().hydratePreferencesFromStorage();
    expect(usePreferencesStore.getState().displayCurrency).toBe("EUR");
    expect(usePreferencesStore.getState().highContrast).toBe(true);
    expect(usePreferencesStore.getState().elderlyMode).toBe(true);
    expect(document.documentElement.dataset.highContrast).toBe("true");

    window.localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ displayCurrency: "INVALID" })
    );
    usePreferencesStore.getState().hydratePreferencesFromStorage();
    expect(usePreferencesStore.getState().displayCurrency).toBe("INR");
  });

  it("formats INR-canonical money, converts USD, and guards non-finite numbers", () => {
    expect(formatDisplayMoney(14500)).toBe("INR 14,500");
    expect(formatDisplayMoney(14500, "INR")).toBe("INR 14,500");
    expect(formatDisplayMoney(10000, "USD")).toBe("USD 120.00");
    expect(formatDisplayMoney(Number.NaN, "INR")).toBe("INR 0");
    expect(formatDisplayMoney(-Infinity, "INR")).toBe("INR 0");
  });

  it("keeps all default store states strictly free of payment handle keys", () => {
    const forbiddenKeys = [
      "vpa",
      "upi_vpa",
      "upi_id",
      "payee_vpa",
      "upi_uri",
    ];
    const snapshots = [
      useTripStore.getState(),
      useConnectivityStore.getState(),
      useRoomStore.getState(),
      usePreferencesStore.getState(),
    ];

    for (const snapshot of snapshots) {
      const keys = Object.keys(snapshot).map((key) => key.toLowerCase());
      for (const forbidden of forbiddenKeys) {
        expect(keys).not.toContain(forbidden);
      }
    }
  });
});
