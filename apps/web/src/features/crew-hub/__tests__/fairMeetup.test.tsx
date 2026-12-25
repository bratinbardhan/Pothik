import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, pothikApi } from "@/api/client";
import type { FairMeetupResponse, TripRoomSnapshot } from "@/api/types";
import { PothikMotionProvider } from "@/design-system/motion";
import CrewHubRoute from "@/routes/CrewHubRoute";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { useRoomStore } from "@/store/useRoomStore";
import { useTripStore } from "@/store/useTripStore";
import {
  getPendingOps,
  initOfflineStore,
  resetOfflineStoreForTests,
  saveCachedRoom,
} from "@/sync/offlineStore";
import { resetSyncEngineForTests } from "@/sync/syncEngine";
import { FairMeetupPanel } from "../FairMeetupPanel";
import {
  normalizeMeetupApiResponse,
  resolveHubByName,
  solveFairMeetupOffline,
} from "../meetupSolver";

function makeRoomSnapshot(
  overrides: Partial<TripRoomSnapshot> = {}
): TripRoomSnapshot {
  return {
    room_code: "GTK-5501",
    origin: "Siliguri",
    destination: "Gangtok",
    days: 4,
    members: [
      { name: "Bratin", origin: "New Jalpaiguri (NJP)" },
      { name: "Meera", origin: "Bagdogra Airport (IXB)" },
      { name: "Rohan", origin: "Siliguri Junction" },
    ],
    expenses: [],
    checklist: [],
    checklist_state: {},
    stop_votes: {},
    ...overrides,
  };
}

function renderCrewAt(initialEntry: string) {
  return render(
    <PothikMotionProvider reducedMotion="always">
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/crew" element={<CrewHubRoute />} />
          <Route path="/crew/:roomCode" element={<CrewHubRoute />} />
        </Routes>
      </MemoryRouter>
    </PothikMotionProvider>
  );
}

beforeEach(async () => {
  await resetOfflineStoreForTests();
  resetSyncEngineForTests();
  await initOfflineStore({ forceMemoryFallback: true });
  useTripStore.getState().reset();
  useRoomStore.getState().reset();
  useConnectivityStore.getState().reset();
  useConnectivityStore.getState().setOnline(false);
  delete document.documentElement.dataset.trailMode;
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetSyncEngineForTests();
  await resetOfflineStoreForTests();
  useTripStore.getState().reset();
  useRoomStore.getState().reset();
  useConnectivityStore.getState().reset();
  delete document.documentElement.dataset.trailMode;
});

describe("Fair Meet-Up Solver F06 (Sub-Phase 5D)", () => {
  it("selects a central plains gate hub for NJP, Bagdogra (IXB), and Siliguri Junction", () => {
    const solution = solveFairMeetupOffline(
      [
        { id: "1", memberName: "Bratin", originLabel: "New Jalpaiguri (NJP)" },
        { id: "2", memberName: "Meera", originLabel: "Bagdogra Airport (IXB)" },
        { id: "3", memberName: "Rohan", originLabel: "Siliguri Junction" },
      ],
      "balanced"
    );

    expect(solution.source).toBe("offline_regional");
    expect(solution.recommended.region).toBe("Plains Gate");
    expect(solution.recommended.hubName).toBe("Siliguri Junction");
    expect(solution.recommended.maxEtaMinutes).toBeLessThanOrEqual(25);
    expect(solution.recommended.spreadMinutes).toBeGreaterThanOrEqual(0);
    expect(solution.alternatives).toHaveLength(2);
    expect(solution.recommended.memberLegs).toHaveLength(3);
  });

  it("picks a central corridor hub for Darjeeling, Kalimpong, and Gangtok with lower max ETA than edge towns", () => {
    const solution = solveFairMeetupOffline(
      [
        { id: "1", memberName: "A", originLabel: "Darjeeling" },
        { id: "2", memberName: "B", originLabel: "Kalimpong" },
        { id: "3", memberName: "C", originLabel: "Gangtok" },
      ],
      "balanced"
    );

    expect(solution.recommended.hubName).toBe("Rangpo Checkpost");
    expect(solution.recommended.maxEtaMinutes).toBeLessThan(110);
    expect(solution.recommended.spreadMinutes).toBeLessThan(70);
  });

  it("re-ranks candidates deterministically between balanced and shortest_total modes", () => {
    const origins = [
      { id: "1", memberName: "A", originLabel: "Darjeeling" },
      { id: "2", memberName: "B", originLabel: "Kalimpong" },
      { id: "3", memberName: "C", originLabel: "Gangtok" },
    ];

    const balanced = solveFairMeetupOffline(origins, "balanced");
    const shortestTotal = solveFairMeetupOffline(origins, "shortest_total");

    expect(balanced.recommended.hubName).not.toBe(
      shortestTotal.recommended.hubName
    );
    expect(shortestTotal.recommended.totalEtaMinutes).toBeLessThanOrEqual(
      balanced.recommended.totalEtaMinutes
    );
    expect(balanced.recommended.spreadMinutes).toBeLessThanOrEqual(
      shortestTotal.recommended.spreadMinutes
    );
  });

  it("resolves regional hub aliases and rejects fewer than two valid origins calmly", () => {
    expect(resolveHubByName("njp")?.id).toBe("njp");
    expect(resolveHubByName("IXB")?.id).toBe("bagdogra");
    expect(resolveHubByName("siliguri")?.id).toBe("siliguri_junction");
    expect(resolveHubByName("rangpo")?.id).toBe("rangpo");
    expect(resolveHubByName("unknown-ridge")).toBeNull();

    expect(() =>
      solveFairMeetupOffline([
        { id: "only", memberName: "Solo", originLabel: "Siliguri Junction" },
      ])
    ).toThrow(/at least two valid regional starting hubs/i);
  });

  it("renders origins, presets, mode toggle, and ranked results in FairMeetupPanel", async () => {
    render(
      <PothikMotionProvider reducedMotion="always">
        <FairMeetupPanel
          roomCode="GTK-5501"
          members={[
            { name: "Bratin", origin: "NJP" },
            { name: "Meera", origin: "Bagdogra" },
          ]}
          guestName="Bratin"
          isOnline={false}
          onAdoptTripOrigin={() => {}}
          onProposeMeetupStop={() => {}}
        />
      </PothikMotionProvider>
    );

    expect(screen.getByText("Plains Arrival Gate")).toBeInTheDocument();
    expect(screen.getByText("North Bengal Hills Split")).toBeInTheDocument();
    expect(screen.getByText("WB-SK Corridor Rendezvous")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("solve-meetup-btn"));

    const results = await screen.findByTestId("meetup-results-section");
    expect(within(results).getByTestId("meetup-recommended-card")).toBeInTheDocument();
    expect(
      within(results).getByText("Offline Regional Estimate")
    ).toBeInTheDocument();
    expect(within(results).getByText("Bratin")).toBeInTheDocument();
    expect(within(results).getByText("Meera")).toBeInTheDocument();
  });

  it("adds a third traveler origin row and updates legs after selecting a preset", async () => {
    render(
      <PothikMotionProvider reducedMotion="always">
        <FairMeetupPanel
          roomCode="GTK-5501"
          members={[
            { name: "Bratin", origin: "Siliguri" },
            { name: "Meera", origin: "NJP" },
          ]}
          guestName="Bratin"
          isOnline={false}
          onAdoptTripOrigin={() => {}}
          onProposeMeetupStop={() => {}}
        />
      </PothikMotionProvider>
    );

    const list = screen.getByTestId("meetup-origins-list");
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: "Add Traveler Origin" }));
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);

    fireEvent.click(screen.getByRole("button", { name: "WB-SK Corridor Rendezvous" }));
    fireEvent.click(screen.getByTestId("solve-meetup-btn"));

    const legs = await screen.findByRole("list", {
      name: "Per-member commute estimates",
    });
    expect(within(legs).getAllByRole("listitem")).toHaveLength(3);
  });

  it("falls back gracefully to offline estimate when live /api/meetup fails", async () => {
    const meetupSpy = vi
      .spyOn(pothikApi, "solveFairMeetup")
      .mockRejectedValue(
        new ApiClientError({
          code: "OFFLINE",
          isOffline: true,
          userMessage: "You appear to be offline.",
        })
      );

    render(
      <PothikMotionProvider reducedMotion="always">
        <FairMeetupPanel
          roomCode="GTK-5501"
          members={[
            { name: "Bratin", origin: "Siliguri" },
            { name: "Meera", origin: "NJP" },
          ]}
          guestName="Bratin"
          isOnline={true}
          onAdoptTripOrigin={() => {}}
          onProposeMeetupStop={() => {}}
        />
      </PothikMotionProvider>
    );

    fireEvent.click(screen.getByTestId("solve-meetup-btn"));

    expect(
      await screen.findByText("Offline Regional Estimate")
    ).toBeInTheDocument();
    expect(meetupSpy).toHaveBeenCalledTimes(1);
  });

  it("renders Live Corridor Calculation when backend /api/meetup returns valid candidates", async () => {
    const livePayload: FairMeetupResponse = {
      mode: "rally",
      matrix_source: "osrm-matrix-live",
      data_quality: "live-matrix",
      recommended: null,
      candidates: [
        {
          id: "siliguri-junction-rally",
          name: "Siliguri Junction",
          area: "Siliguri Central",
          lat: 26.7263,
          lng: 88.4178,
          note: "Direct shared Sumo counters for Darjeeling and Gangtok.",
          per_friend: [
            { name: "Bratin", location: "NJP", eta_min: 14, approx_km: 8.5 },
            { name: "Meera", location: "Bagdogra", eta_min: 16, approx_km: 10.2 },
          ],
        },
      ],
    };

    vi.spyOn(pothikApi, "solveFairMeetup").mockResolvedValue(livePayload);
    expect(
      normalizeMeetupApiResponse(
        { invalid: true },
        [{ id: "1", memberName: "Bratin", originLabel: "NJP" }],
        "balanced"
      )
    ).toBeNull();

    render(
      <PothikMotionProvider reducedMotion="always">
        <FairMeetupPanel
          roomCode="GTK-5501"
          members={[
            { name: "Bratin", origin: "NJP" },
            { name: "Meera", origin: "Bagdogra" },
          ]}
          guestName="Bratin"
          isOnline={true}
          onAdoptTripOrigin={() => {}}
          onProposeMeetupStop={() => {}}
        />
      </PothikMotionProvider>
    );

    fireEvent.click(screen.getByTestId("solve-meetup-btn"));
    expect(
      await screen.findByText("Live Corridor Calculation")
    ).toBeInTheDocument();
  });

  it("renders static fairness bar when Battery-Saver Trail Mode is active", async () => {
    document.documentElement.dataset.trailMode = "true";

    render(
      <PothikMotionProvider reducedMotion="always">
        <FairMeetupPanel
          roomCode="GTK-5501"
          members={[
            { name: "Bratin", origin: "NJP" },
            { name: "Meera", origin: "Bagdogra" },
          ]}
          guestName="Bratin"
          isOnline={false}
          onAdoptTripOrigin={() => {}}
          onProposeMeetupStop={() => {}}
        />
      </PothikMotionProvider>
    );

    fireEvent.click(screen.getByTestId("solve-meetup-btn"));
    const bar = await screen.findByTestId("meetup-fairness-bar");
    expect(bar).toHaveAttribute("data-static", "true");
    expect(bar.style.transform).toMatch(/^scaleX\(/);
  });

  it("updates useTripStore.origin when clicking Set as Trip Origin inside Crew Hub", async () => {
    await saveCachedRoom("GTK-5501", makeRoomSnapshot());
    useTripStore.getState().setTripParams({ origin: "Kolkata" });

    renderCrewAt("/crew/GTK-5501?guest=1");
    await screen.findByTestId("active-room-code");

    fireEvent.click(screen.getByRole("tab", { name: /Meet-Up/i }));
    fireEvent.click(screen.getByTestId("solve-meetup-btn"));

    const recommendedCard = await screen.findByTestId("meetup-recommended-card");
    const winningHub = within(recommendedCard).getByRole("heading", { level: 3 })
      .textContent?.trim();
    expect(winningHub).toBe("Siliguri Junction");

    fireEvent.click(screen.getByTestId("adopt-meetup-origin-btn"));
    expect(useTripStore.getState().origin).toBe("Siliguri Junction");
    expect(
      screen.getByRole("button", { name: "Trip origin updated" })
    ).toBeInTheDocument();
  });

  it("queues STOP_VOTE offline and populates stopVotes when clicking Propose in Crew Votes", async () => {
    await saveCachedRoom("GTK-5501", makeRoomSnapshot());
    useRoomStore.getState().setGuestName("Bratin");

    renderCrewAt("/crew/GTK-5501?guest=1");
    await screen.findByTestId("active-room-code");

    fireEvent.click(screen.getByRole("tab", { name: /Meet-Up/i }));
    fireEvent.click(screen.getByTestId("solve-meetup-btn"));
    await screen.findByTestId("meetup-recommended-card");

    fireEvent.click(screen.getByTestId("propose-meetup-vote-btn"));
    expect(
      screen.getByRole("button", { name: "Added to Crew Votes" })
    ).toBeInTheDocument();

    await waitFor(async () => {
      expect(useConnectivityStore.getState().pendingOpsCount).toBe(1);
      const ops = await getPendingOps({ roomCode: "GTK-5501" });
      expect(ops[0]?.op_type).toBe("STOP_VOTE");
      expect(String(ops[0]?.payload.label ?? "")).toBe(
        "Meet-Up: Siliguri Junction"
      );
    });

    const stopVoteEntries = Object.values(useRoomStore.getState().stopVotes);
    expect(
      stopVoteEntries.some(
        (entry) => entry.label === "Meet-Up: Siliguri Junction"
      )
    ).toBe(true);
  });
});
