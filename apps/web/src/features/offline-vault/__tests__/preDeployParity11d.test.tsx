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
  HotPicksResponse,
  RoomSyncOpsResponse,
  TripRoomSnapshot,
  VibePlanResponse,
} from "@/api/types";
import * as haptics from "@/design-system/haptics";
import { PothikMotionProvider } from "@/design-system/motion";
import { CrewChecklistPanel } from "@/features/crew-hub/CrewChecklistPanel";
import { CrewHubPage } from "@/features/crew-hub/CrewHubPage";
import { HotPicksStrip } from "@/features/trip-studio/HotPicksStrip";
import { parseVibePromptLocally } from "@/features/trip-studio/vibeFallback";
import { VibePromptCard } from "@/features/trip-studio/VibePromptCard";
import {
  clearOverlayBackStackForTests,
  dismissTopOverlay,
  getOpenOverlayCount,
} from "@/native/overlayBackStack";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useRoomStore } from "@/store/useRoomStore";
import { useTripStore } from "@/store/useTripStore";
import {
  initOfflineStore,
  resetOfflineStoreForTests,
} from "@/sync/offlineStore";
import { enqueueRoomOp, resetSyncEngineForTests } from "@/sync/syncEngine";
import { SurvivalModePanel } from "../SurvivalModePanel";

class MockWebSocket {
  readonly url: string;
  onopen: ((ev: Event) => void) | null = null;
  onmessage: ((ev: MessageEvent) => void) | null = null;
  onerror: ((ev: Event) => void) | null = null;
  onclose: ((ev: CloseEvent) => void) | null = null;

  constructor(url: string) {
    this.url = url;
  }

  close(): void {
    this.onclose?.({} as CloseEvent);
  }
}

const originalWebSocket = globalThis.WebSocket;

function makeVibeResponse(): VibePlanResponse {
  const parsed = {
    origin: "Bagdogra",
    days: 4,
    travelers: 4,
    budget_inr: 32000,
    total_budget_inr: 32000,
    budget_per_person_inr: 8000,
    budget_explicit: true,
    age_group: "Youth",
    food_pref: "All",
    vibe: "Balanced",
    vibe_cues: ["hills"],
    target_destination: "Gangtok",
    parser_source: "fallback",
    ai_note: "Structured cleanly.",
  };

  return {
    parsed_intent: parsed,
    parsed,
    options: [],
    budget_fit: {
      fits_any: true,
      fits: true,
      strict_budget: true,
      budget_cap_applied: true,
      entered_budget_per_person_inr: 8000,
      entered_total_budget_inr: 32000,
      travelers: 4,
      days: 4,
      matched_count: 0,
      min_regional_per_person_inr: 5500,
      closest_options: [],
      within_budget_alternatives: [],
      advisory: "",
    },
    requested_destination_fit: null,
    within_budget_alternatives: [],
  };
}

function makeRoomSnapshot(roomCode = "GTK-5501"): TripRoomSnapshot {
  return {
    room_code: roomCode,
    origin: "Siliguri",
    destination: "Gangtok",
    days: 4,
    members: [{ name: "Bratin", origin: "Siliguri" }],
    expenses: [],
    checklist: [
      {
        id: "doc-voter-id",
        category: "Permits & IDs",
        label: "Original Voter ID",
        priority: "Mandatory",
        checked: false,
      },
    ],
    checklist_state: { "doc-voter-id": false },
    stop_votes: {},
  };
}

function makeSyncResponse(
  roomCode: string,
  clientId: string,
  appliedOpIds: string[]
): RoomSyncOpsResponse {
  return {
    room_code: roomCode,
    client_id: clientId,
    applied_op_ids: appliedOpIds,
    duplicate_op_ids: [],
    rejected_ops: [],
    results: [],
    room_state: makeRoomSnapshot(roomCode),
  };
}

function makeHotPicksResponse(): HotPicksResponse {
  return {
    origin: "Siliguri",
    origin_resolved: { name: "Siliguri", lat: 26.7271, lng: 88.3953 },
    generated_at: "2026-12-26T00:00:00.000Z",
    picks: [
      {
        destination_id: "kalimpong",
        destination_name: "Kalimpong",
        region: "North Bengal",
        elevation_m: 1250,
        rush_level: "Low",
        best_window: "Oct to May",
        drive_hours: 2.8,
        lat: 27.0589,
        lng: 88.4694,
        permit_note: "",
        distance_km: 68,
        base_daily_stay_inr: 2800,
        base_daily_food_per_person_inr: 700,
        base_daily_transport_inr: 2400,
        base_activities_per_person_inr: 250,
        approx_per_person_day_inr: 3150,
        estimated_per_person_day_inr: 3150,
        active_plans_count: 5,
        active_plans: 5,
        pulse_tag: "Calm Pick",
        tags: ["Calm Pick"],
        why_trending: "Clear ridge mornings with lighter road traffic.",
      },
    ],
  };
}

beforeEach(async () => {
  window.localStorage.clear();
  clearOverlayBackStackForTests();
  await resetOfflineStoreForTests();
  await initOfflineStore({ forceMemoryFallback: true });
  resetSyncEngineForTests();
  useTripStore.getState().reset();
  useRoomStore.getState().reset();
  useConnectivityStore.getState().reset();
  useConnectivityStore.getState().setOnline(true);
  usePreferencesStore.getState().reset();
  delete document.documentElement.dataset.trailMode;
});

afterEach(async () => {
  vi.restoreAllMocks();
  globalThis.WebSocket = originalWebSocket;
  clearOverlayBackStackForTests();
  resetSyncEngineForTests();
  await resetOfflineStoreForTests();
  useTripStore.getState().reset();
  useRoomStore.getState().reset();
  useConnectivityStore.getState().reset();
  usePreferencesStore.getState().reset();
  window.localStorage.clear();
  delete document.documentElement.dataset.trailMode;
});

describe("Sub-Phase 11D Pre-Deploy Spec Parity (F01, F21, F33, F32)", () => {
  it("parses Gangtok youth budget shorthand and month locally in vibeFallback.ts", () => {
    const parsed = parseVibePromptLocally(
      "5 days in Gangtok for 4 friends under 35k in December"
    );

    expect(parsed).toMatchObject({
      destination: "Gangtok",
      days: 5,
      travelers: 4,
      budgetInr: 35000,
      profile: "Youth",
      travelMonth: 12,
    });
  });

  it("parses Darjeeling seniors origin and comma-formatted budget locally in vibeFallback.ts", () => {
    const parsed = parseVibePromptLocally(
      "3 days Darjeeling for senior parents from Bagdogra budget 22,000"
    );

    expect(parsed).toMatchObject({
      origin: "Bagdogra",
      destination: "Darjeeling",
      days: 3,
      budgetInr: 22000,
      profile: "Seniors",
    });
  });

  it("VibePromptCard calls pothikApi.parseVibePlan online and hydrates useTripStore", async () => {
    const vibeSpy = vi
      .spyOn(pothikApi, "parseVibePlan")
      .mockResolvedValue(makeVibeResponse());

    render(<VibePromptCard />);

    fireEvent.change(screen.getByTestId("vibe-prompt-input"), {
      target: { value: "4 days in Gangtok for 4 friends from Bagdogra under 32k in December" },
    });
    fireEvent.click(screen.getByTestId("apply-vibe-btn"));

    await waitFor(() => {
      expect(vibeSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByText("Applied from Vibe")).toBeInTheDocument();
    });

    const trip = useTripStore.getState();
    expect(trip.origin).toBe("Bagdogra");
    expect(trip.destination).toBe("Gangtok");
    expect(trip.days).toBe(4);
    expect(trip.travelers).toBe(4);
    expect(trip.budgetInr).toBe(32000);
    expect(trip.travelMonth).toBe(12);
  });

  it("VibePromptCard falls back offline to parseVibePromptLocally without calling API", async () => {
    useConnectivityStore.getState().setOnline(false);
    const vibeSpy = vi.spyOn(pothikApi, "parseVibePlan");

    render(<VibePromptCard />);

    fireEvent.change(screen.getByTestId("vibe-prompt-input"), {
      target: { value: "5 days in Gangtok for 4 friends under 35k in December" },
    });
    fireEvent.click(screen.getByTestId("apply-vibe-btn"));

    expect(await screen.findByText("Applied Offline")).toBeInTheDocument();
    expect(vibeSpy).not.toHaveBeenCalled();

    const trip = useTripStore.getState();
    expect(trip.destination).toBe("Gangtok");
    expect(trip.days).toBe(5);
    expect(trip.travelers).toBe(4);
    expect(trip.budgetInr).toBe(35000);
    expect(trip.profile).toBe("Youth");
    expect(trip.travelMonth).toBe(12);
  });

  it("HotPicksStrip renders local-first regional spots offline and syncs Plan Spot into store", () => {
    useConnectivityStore.getState().setOnline(false);
    const hotPicksSpy = vi.spyOn(pothikApi, "getHotPicks");

    render(<HotPicksStrip />);

    const strip = screen.getByTestId("hot-picks-strip");
    expect(within(strip).getByText("Darjeeling")).toBeInTheDocument();
    expect(within(strip).getByText("Gangtok")).toBeInTheDocument();
    expect(within(strip).getByText("Lachung")).toBeInTheDocument();
    expect(within(strip).getByText("Lataguri / Dooars")).toBeInTheDocument();
    expect(within(strip).getByText("Kalimpong")).toBeInTheDocument();
    expect(within(strip).getByText("Sandakphu")).toBeInTheDocument();
    expect(hotPicksSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("hot-pick-plan-lachung"));
    expect(useTripStore.getState().destination).toBe("Lachung");

    fireEvent.click(screen.getByTestId("hot-pick-plan-lataguri-dooars"));
    expect(useTripStore.getState().destination).toBe("Lataguri");
  });

  it("HotPicksStrip hydrates quietly online and swallows failures with zero console errors", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(pothikApi, "getHotPicks").mockResolvedValueOnce(
      makeHotPicksResponse()
    );

    const { unmount } = render(<HotPicksStrip />);
    expect(await screen.findByText("Live Pulse Synced")).toBeInTheDocument();
    expect(
      screen.getByText("Clear ridge mornings with lighter road traffic.")
    ).toBeInTheDocument();
    unmount();

    vi.spyOn(pothikApi, "getHotPicks").mockRejectedValueOnce(
      new Error("offline timeout")
    );
    render(<HotPicksStrip />);
    expect(screen.getByText("Instant Local Pulse")).toBeInTheDocument();

    await waitFor(() => {
      expect(errorSpy).not.toHaveBeenCalled();
    });
  });

  it("SurvivalModePanel renders Right Now command card with corridor, room code, and nearest hospital", () => {
    useTripStore.getState().setTripParams({
      origin: "Bagdogra",
      destination: "Gangtok",
      days: 4,
      travelers: 3,
    });
    useRoomStore.getState().hydrateFromRouteParam("GTK-5501");

    render(
      <SurvivalModePanel
        breadcrumbs={[
          {
            lat: 27.3314,
            lng: 88.6138,
            accuracyM: 10,
            elevationM: 1650,
            recordedAt: "2026-12-26T00:00:00.000Z",
          },
        ]}
      />
    );

    const card = screen.getByTestId("right-now-card");
    expect(within(card).getByText("Bagdogra to Gangtok")).toBeInTheDocument();
    expect(within(card).getByText("GTK-5501")).toBeInTheDocument();
    expect(
      within(card).getByText(/STNM Hospital \(Sochakgang\)/i)
    ).toBeInTheDocument();
  });

  it("SurvivalModePanel opens pure-black #000000 survival overlay with tel:112, tel:108, tel:1070 and GPS coordinates", () => {
    useTripStore.getState().setTripParams({
      origin: "Siliguri",
      destination: "Gangtok",
      days: 4,
      travelers: 2,
    });
    useRoomStore.getState().hydrateFromRouteParam("GTK-7788");

    render(
      <SurvivalModePanel
        breadcrumbs={[
          {
            lat: 27.3314,
            lng: 88.6138,
            accuracyM: 8,
            elevationM: 1650,
            recordedAt: "2026-12-26T00:00:00.000Z",
          },
        ]}
      />
    );

    fireEvent.click(screen.getByTestId("open-survival-mode-btn"));

    const overlay = screen.getByTestId("survival-mode-overlay");
    expect(overlay.className).toContain("bg-[#000000]");
    expect(within(overlay).getByText("Siliguri to Gangtok")).toBeInTheDocument();
    expect(within(overlay).getByText("GTK-7788")).toBeInTheDocument();
    expect(within(overlay).getByText("27.33140, 88.61380")).toBeInTheDocument();
    expect(screen.getByTestId("survival-dial-112")).toHaveAttribute(
      "href",
      "tel:112"
    );
    expect(screen.getByTestId("survival-dial-108")).toHaveAttribute(
      "href",
      "tel:108"
    );
    expect(screen.getByTestId("survival-dial-1070")).toHaveAttribute(
      "href",
      "tel:1070"
    );
  });

  it("SurvivalModePanel registers with overlayBackStack and dismissTopOverlay closes it cleanly", () => {
    render(<SurvivalModePanel breadcrumbs={[]} />);
    expect(getOpenOverlayCount()).toBe(0);

    fireEvent.click(screen.getByTestId("open-survival-mode-btn"));
    expect(screen.getByTestId("survival-mode-overlay")).toBeInTheDocument();
    expect(getOpenOverlayCount()).toBe(1);

    act(() => {
      expect(dismissTopOverlay()).toBe(true);
    });

    expect(
      screen.queryByTestId("survival-mode-overlay")
    ).not.toBeInTheDocument();
    expect(getOpenOverlayCount()).toBe(0);
  });

  it("SurvivalModePanel closes on Escape and on Exit Survival Card click", () => {
    render(<SurvivalModePanel breadcrumbs={[]} />);

    fireEvent.click(screen.getByTestId("open-survival-mode-btn"));
    expect(screen.getByTestId("survival-mode-overlay")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(
      screen.queryByTestId("survival-mode-overlay")
    ).not.toBeInTheDocument();
    expect(getOpenOverlayCount()).toBe(0);

    fireEvent.click(screen.getByTestId("open-survival-mode-btn"));
    fireEvent.click(screen.getByTestId("exit-survival-mode-btn"));
    expect(
      screen.queryByTestId("survival-mode-overlay")
    ).not.toBeInTheDocument();
    expect(getOpenOverlayCount()).toBe(0);
  });

  it("CrewChecklistPanel toggles item on >= 56px rightward swipe in normal and Trail Mode while preserving short-drag ignore and tap checkbox", async () => {
    const tickSpy = vi
      .spyOn(haptics, "triggerLightTick")
      .mockResolvedValue(true);
    const onToggleItem = vi.fn();
    const item = {
      id: "doc-voter-id",
      category: "Permits & IDs",
      label: "Original Voter ID",
      priority: "Mandatory",
      checked: false,
    };

    render(
      <PothikMotionProvider reducedMotion="user">
        <CrewChecklistPanel
          items={[item]}
          checklistState={{ "doc-voter-id": false }}
          onToggleItem={onToggleItem}
          onAddItem={() => {}}
          onLoadRegionalEssentials={() => {}}
        />
      </PothikMotionProvider>
    );

    const row = screen.getByTestId("checklist-swipe-row-doc-voter-id");
    const checkbox = screen.getByRole("checkbox", { name: /Original Voter ID/i });
    expect(row).toHaveAttribute("data-swipe-static", "false");

    // Normal checkbox tap remains intact.
    fireEvent.click(checkbox);
    expect(onToggleItem).toHaveBeenCalledTimes(1);

    const dispatchSwipePointer = (
      target: Element,
      type: "pointerdown" | "pointermove" | "pointerup",
      clientX: number,
      clientY: number
    ): void => {
      // jsdom lacks window.PointerEvent, causing fireEvent.pointer* to drop clientX/clientY.
      const event = new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        clientX,
        clientY,
        button: 0,
      });
      Object.defineProperties(event, {
        pointerId: { value: 1 },
        pointerType: { value: "touch" },
      });
      fireEvent(target, event);
    };

    // Short drag (< 56px) applies GPU translateX in normal mode and must not toggle.
    tickSpy.mockClear();
    dispatchSwipePointer(row, "pointerdown", 20, 12);
    dispatchSwipePointer(row, "pointermove", 50, 12);
    expect(checkbox.style.transform).toBe("translateX(30px)");
    dispatchSwipePointer(row, "pointerup", 50, 12);
    expect(checkbox.style.transform).toBe("");
    expect(onToggleItem).toHaveBeenCalledTimes(1);
    expect(tickSpy).not.toHaveBeenCalled();

    // Rightward drag (>= 56px) toggles and fires haptic tick in normal mode.
    dispatchSwipePointer(row, "pointerdown", 20, 12);
    dispatchSwipePointer(row, "pointermove", 90, 12);
    expect(checkbox.style.transform).toBe("translateX(70px)");
    dispatchSwipePointer(row, "pointerup", 90, 12);
    expect(onToggleItem).toHaveBeenCalledTimes(2);
    expect(onToggleItem).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: "doc-voter-id" }),
      true
    );
    expect(tickSpy).toHaveBeenCalledTimes(1);

    // Trail Mode forces static swipe behavior (no CSS drag offset) while keeping swipe toggle active.
    act(() => {
      usePreferencesStore.getState().setTrailMode(true);
    });
    await waitFor(() => {
      expect(row).toHaveAttribute("data-swipe-static", "true");
    });

    tickSpy.mockClear();
    dispatchSwipePointer(row, "pointerdown", 20, 12);
    dispatchSwipePointer(row, "pointermove", 90, 12);
    expect(checkbox.style.transform).toBe("");
    dispatchSwipePointer(row, "pointerup", 90, 12);
    expect(onToggleItem).toHaveBeenCalledTimes(3);
    expect(tickSpy).toHaveBeenCalledTimes(1);
  });

  it("CrewHubPage pull/tap-to-sync button refreshes room snapshot and flushes queued ops with zero console errors", async () => {
    globalThis.WebSocket = MockWebSocket as unknown as typeof WebSocket;
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    useRoomStore.getState().hydrateFromRouteParam("GTK-5501");
    await enqueueRoomOp({
      roomCode: "GTK-5501",
      opId: "op-pull-refresh-1",
      opType: "CHECKLIST_TOGGLE",
      payload: { item_id: "doc-voter-id", checked: true },
    });

    const getRoomSpy = vi
      .spyOn(pothikApi, "getRoom")
      .mockResolvedValue(makeRoomSnapshot("GTK-5501"));
    const syncSpy = vi
      .spyOn(pothikApi, "syncRoomOps")
      .mockImplementation(async (roomCode, payload) =>
        makeSyncResponse(
          roomCode,
          payload.client_id,
          payload.ops.map((op) => op.op_id)
        )
      );

    render(
      <PothikMotionProvider reducedMotion="always">
        <MemoryRouter initialEntries={["/crew/GTK-5501"]}>
          <CrewHubPage />
        </MemoryRouter>
      </PothikMotionProvider>
    );

    await screen.findByTestId("active-room-code");
    getRoomSpy.mockClear();

    fireEvent.click(screen.getByTestId("crew-pull-sync-btn"));

    await waitFor(() => {
      expect(getRoomSpy).toHaveBeenCalledWith("GTK-5501");
      expect(syncSpy).toHaveBeenCalledTimes(1);
    });
    expect(errorSpy).not.toHaveBeenCalled();
  });
});
