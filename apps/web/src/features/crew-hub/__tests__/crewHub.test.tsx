import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, pothikApi } from "@/api/client";
import type { RoomSyncOpsResponse, TripRoomSnapshot } from "@/api/types";
import { PothikMotionProvider } from "@/design-system/motion";
import { CrewHubPage } from "@/features/crew-hub/CrewHubPage";
import { connectRoomSocket } from "@/features/crew-hub/roomSocket";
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
import {
  enqueueRoomOp,
  getOrCreateClientId,
  mergeRoomSnapshotWithPendingOps,
  resetSyncEngineForTests,
} from "@/sync/syncEngine";

class FakeWebSocket {
  static instances: FakeWebSocket[] = [];
  readonly url: string;
  onopen: ((ev: Event) => void) | null = null;
  onmessage: ((ev: MessageEvent) => void) | null = null;
  onerror: ((ev: Event) => void) | null = null;
  onclose: ((ev: CloseEvent) => void) | null = null;
  closed = false;

  constructor(url: string) {
    this.url = url;
    FakeWebSocket.instances.push(this);
  }

  close(): void {
    this.closed = true;
    this.onclose?.({} as CloseEvent);
  }

  emitOpen(): void {
    this.onopen?.({} as Event);
  }

  emitJson(payload: unknown): void {
    this.onmessage?.({
      data: JSON.stringify(payload),
    } as MessageEvent);
  }
}

const originalWebSocket = globalThis.WebSocket;

function makeRoomSnapshot(
  overrides: Partial<TripRoomSnapshot> = {}
): TripRoomSnapshot {
  return {
    room_code: "GTK-5501",
    origin: "Siliguri",
    destination: "Gangtok",
    days: 4,
    members: [
      { name: "Rohan", origin: "Siliguri" },
      { name: "Meera", origin: "NJP" },
    ],
    expenses: [],
    checklist: [
      {
        id: "doc-govt-id",
        category: "Permits & IDs",
        label: "Original Government Photo ID",
        priority: "Mandatory",
        checked: false,
      },
    ],
    checklist_state: {
      "doc-govt-id": false,
    },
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
  FakeWebSocket.instances = [];
  globalThis.WebSocket = FakeWebSocket as unknown as typeof WebSocket;
  await resetOfflineStoreForTests();
  resetSyncEngineForTests();
  await initOfflineStore({ forceMemoryFallback: true });
  useTripStore.getState().reset();
  useRoomStore.getState().reset();
  useConnectivityStore.getState().reset();
  useConnectivityStore.getState().setOnline(true);
  window.localStorage.clear();
  delete document.documentElement.dataset.trailMode;
});

afterEach(async () => {
  vi.restoreAllMocks();
  globalThis.WebSocket = originalWebSocket;
  resetSyncEngineForTests();
  await resetOfflineStoreForTests();
  useTripStore.getState().reset();
  useRoomStore.getState().reset();
  useConnectivityStore.getState().reset();
  window.localStorage.clear();
  delete document.documentElement.dataset.trailMode;
});

describe("Crew Hub (Sub-Phase 5B — Zero-Account Rooms, F32 Voting & Checklists)", () => {
  it("renders Create a Crew Room and Join with Room Code cards in lobby view", () => {
    render(
      <PothikMotionProvider reducedMotion="always">
        <MemoryRouter initialEntries={["/crew"]}>
          <CrewHubPage />
        </MemoryRouter>
      </PothikMotionProvider>
    );

    expect(
      screen.getByRole("heading", { name: "Create a Crew Room" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Join with Room Code" })
    ).toBeInTheDocument();
  });

  it("creates a room via API, hydrates useRoomStore with checklist, and navigates to /crew/:roomCode", async () => {
    const createSpy = vi
      .spyOn(pothikApi, "createRoom")
      .mockResolvedValue(
        makeRoomSnapshot({
          room_code: "DAR-2026",
          destination: "Darjeeling",
          members: [{ name: "Bratin", origin: "Siliguri" }],
        })
      );
    vi.spyOn(pothikApi, "getRoom").mockResolvedValue(
      makeRoomSnapshot({
        room_code: "DAR-2026",
        destination: "Darjeeling",
        members: [{ name: "Bratin", origin: "Siliguri" }],
      })
    );

    renderCrewAt("/crew");

    fireEvent.change(screen.getByLabelText("Your Name", { selector: "#create-room-name" }), {
      target: { value: "Bratin" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Crew Room" }));

    expect(await screen.findByTestId("active-room-code")).toHaveTextContent(
      "DAR-2026"
    );
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(useRoomStore.getState().roomCode).toBe("DAR-2026");
    expect(useRoomStore.getState().guestName).toBe("Bratin");
    expect(screen.getByRole("tab", { name: /Checklist \(0\/1\)/i })).toBeInTheDocument();
  });

  it("normalizes room code on join and opens Crew Hub in Guest Access mode with zero login wall", async () => {
    useConnectivityStore.getState().setOnline(false);

    renderCrewAt("/crew");

    fireEvent.change(screen.getByLabelText("Room Code"), {
      target: { value: " gtk-5501 " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Join as Guest" }));

    expect(await screen.findByTestId("active-room-code")).toHaveTextContent(
      "GTK-5501"
    );
    expect(screen.getByText("Guest Access")).toBeInTheDocument();
    expect(useRoomStore.getState().isGuestMode).toBe(true);
    expect(useRoomStore.getState().roomCode).toBe("GTK-5501");
  });

  it("hydrates cached offline room snapshot immediately when getRoom fails offline", async () => {
    await saveCachedRoom(
      "GTK-5501",
      makeRoomSnapshot({
        room_code: "GTK-5501",
        members: [
          { name: "Rohan", origin: "Siliguri" },
          { name: "Meera", origin: "NJP" },
          { name: "Kabir", origin: "Bagdogra" },
        ],
      })
    );

    vi.spyOn(pothikApi, "getRoom").mockRejectedValue(
      new ApiClientError({
        code: "OFFLINE",
        isOffline: true,
        userMessage: "You appear to be offline.",
      })
    );

    renderCrewAt("/crew/GTK-5501?guest=1");

    expect(await screen.findByTestId("active-room-code")).toHaveTextContent(
      "GTK-5501"
    );
    expect(await screen.findByText("Kabir")).toBeInTheDocument();
    expect(screen.getByText("Guest Access")).toBeInTheDocument();
  });

  it("updates roster optimistically and enqueues MEMBER_JOIN when joining as guest offline", async () => {
    useConnectivityStore.getState().setOnline(false);

    renderCrewAt("/crew/GTK-5501?guest=1");
    await screen.findByTestId("active-room-code");

    fireEvent.change(screen.getByLabelText("Your name for this crew"), {
      target: { value: "Tanya" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Join Crew" }));

    expect(await screen.findByText("Tanya")).toBeInTheDocument();
    await waitFor(async () => {
      const ops = await getPendingOps({ roomCode: "GTK-5501" });
      expect(ops.some((op) => op.op_type === "MEMBER_JOIN")).toBe(true);
      expect(useConnectivityStore.getState().pendingOpsCount).toBe(1);
    });
  });

  it("queues STOP_VOTE offline when voting In and updates tally immediately (F32)", async () => {
    useConnectivityStore.getState().setOnline(false);
    useRoomStore.getState().setGuestName("Bratin");

    renderCrewAt("/crew/GTK-5501?guest=1");
    const card = await screen.findByTestId("stop-vote-card-tiger-hill-sunrise");

    fireEvent.click(within(card).getByRole("button", { name: "In" }));

    expect(within(card).getByText("1 In · 0 Skip")).toBeInTheDocument();
    expect(
      within(card).getByRole("button", { name: "In" })
    ).toHaveAttribute("aria-pressed", "true");

    await waitFor(async () => {
      const ops = await getPendingOps({ roomCode: "GTK-5501" });
      expect(ops).toHaveLength(1);
      expect(ops[0]?.op_type).toBe("STOP_VOTE");
      expect(ops[0]?.payload.vote).toBe("in");
      expect(ops[0]?.payload.stop_id).toBe("tiger-hill-sunrise");
    });
  });

  it("proposes a custom stop, casts an initial In vote, and queues STOP_VOTE", async () => {
    useConnectivityStore.getState().setOnline(false);
    useRoomStore.getState().setGuestName("Meera");

    renderCrewAt("/crew/GTK-5501?guest=1");
    await screen.findByTestId("active-room-code");

    fireEvent.change(screen.getByLabelText("Suggest a stop or detour"), {
      target: { value: "Glenary's Breakfast" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add Stop" }));

    const proposedCard = await screen.findByTestId(
      "stop-vote-card-glenary-s-breakfast"
    );
    expect(
      within(proposedCard).getByText("Glenary's Breakfast")
    ).toBeInTheDocument();
    expect(within(proposedCard).getByText("1 In · 0 Skip")).toBeInTheDocument();

    await waitFor(async () => {
      const ops = await getPendingOps({ roomCode: "GTK-5501" });
      expect(ops[0]?.op_type).toBe("STOP_VOTE");
      expect(ops[0]?.payload.label).toBe("Glenary's Breakfast");
    });
  });

  it("switches vote from In to Skip and renders static scaleX bar in Trail Mode", async () => {
    document.documentElement.dataset.trailMode = "true";
    useConnectivityStore.getState().setOnline(false);
    useRoomStore.getState().setGuestName("Rohan");

    renderCrewAt("/crew/GTK-5501?guest=1");
    const card = await screen.findByTestId("stop-vote-card-rangpo-tea-halt");

    fireEvent.click(within(card).getByRole("button", { name: "In" }));
    expect(within(card).getByText("1 In · 0 Skip")).toBeInTheDocument();

    const bar = within(card).getByTestId("stop-tally-bar-rangpo-tea-halt");
    expect(bar).toHaveAttribute("data-static", "true");
    expect(bar.style.transform).toBe("scaleX(1)");

    fireEvent.click(within(card).getByRole("button", { name: "Skip" }));
    expect(within(card).getByText("0 In · 1 Skip")).toBeInTheDocument();
    expect(
      within(card).getByRole("button", { name: "Skip" })
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      within(card).getByRole("button", { name: "In" })
    ).toHaveAttribute("aria-pressed", "false");
    expect(bar.style.transform).toBe("scaleX(0)");
  });

  it("adds and toggles checklist items offline while queueing CHECKLIST_ADD and CHECKLIST_TOGGLE", async () => {
    useConnectivityStore.getState().setOnline(false);

    renderCrewAt("/crew/GTK-5501?guest=1");
    await screen.findByTestId("active-room-code");

    fireEvent.click(screen.getByRole("tab", { name: /Checklist/i }));

    fireEvent.change(screen.getByLabelText("Add permit or packing item"), {
      target: { value: "Original Voter ID" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add Item" }));

    const checkbox = await screen.findByRole("checkbox", {
      name: /Original Voter ID/i,
    });
    expect(checkbox).toHaveAttribute("aria-checked", "false");

    fireEvent.click(checkbox);
    expect(checkbox).toHaveAttribute("aria-checked", "true");
    expect(useRoomStore.getState().checklist["original-voter-id"]).toBe(true);

    await waitFor(async () => {
      const ops = await getPendingOps({ roomCode: "GTK-5501" });
      expect(ops).toHaveLength(2);
      expect(ops.map((op) => op.op_type).sort()).toEqual([
        "CHECKLIST_ADD",
        "CHECKLIST_TOGGLE",
      ]);
    });
  });

  it("flushes queued MEMBER_JOIN, STOP_VOTE, and CHECKLIST_TOGGLE ops when clicking Sync Now", async () => {
    useConnectivityStore.getState().setOnline(false);

    await enqueueRoomOp({
      roomCode: "GTK-5501",
      opId: "op-sync-join",
      opType: "MEMBER_JOIN",
      payload: { member_name: "Kabir", origin: "Siliguri" },
    });
    await enqueueRoomOp({
      roomCode: "GTK-5501",
      opId: "op-sync-vote",
      opType: "STOP_VOTE",
      payload: {
        stop_id: "tiger-hill-sunrise",
        label: "Tiger Hill Sunrise",
        voter: "Kabir",
        vote: "in",
      },
    });
    await enqueueRoomOp({
      roomCode: "GTK-5501",
      opId: "op-sync-chk",
      opType: "CHECKLIST_TOGGLE",
      payload: { item_id: "doc-govt-id", checked: true },
    });

    const syncSpy = vi
      .spyOn(pothikApi, "syncRoomOps")
      .mockImplementation(async (roomCode, payload) =>
        makeSyncResponse(roomCode, payload.client_id, {
          applied_op_ids: payload.ops.map((op) => op.op_id),
          room_state: makeRoomSnapshot({
            room_code: roomCode,
            checklist_state: { "doc-govt-id": true },
          }),
        })
      );

    renderCrewAt("/crew/GTK-5501?guest=1");
    await screen.findByTestId("active-room-code");

    fireEvent.click(screen.getByRole("button", { name: "Sync Now" }));

    await waitFor(() => {
      expect(syncSpy).toHaveBeenCalledTimes(1);
      expect(useConnectivityStore.getState().pendingOpsCount).toBe(0);
    });
    expect(await getPendingOps({ roomCode: "GTK-5501" })).toEqual([]);
  });

  it("ignores self-originated WebSocket echoes and preserves unsynced local edits on remote merge", async () => {
    const localClientId = getOrCreateClientId();
    const onStatusChange = vi.fn<(connected: boolean) => void>();
    const onRemoteSnapshot = vi.fn<(snapshot: Partial<TripRoomSnapshot>) => void>();

    const handle = connectRoomSocket({
      roomCode: "GTK-5501",
      clientId: localClientId,
      wsBaseUrl: "ws://127.0.0.1:8000",
      WebSocketImpl: FakeWebSocket as unknown as typeof WebSocket,
      onStatusChange,
      onRemoteSnapshot,
    });

    try {
      const socket = FakeWebSocket.instances[0];
      expect(socket).toBeDefined();
      socket?.emitOpen();
      expect(onStatusChange).toHaveBeenCalledWith(true);

      // Self-originated echo must be ignored.
      socket?.emitJson({
        type: "ROOM_STATE_SYNC",
        client_id: localClientId,
        room_state: makeRoomSnapshot({ room_code: "GTK-5501" }),
      });
      expect(onRemoteSnapshot).not.toHaveBeenCalled();

      // Teammate update must pass through and preserve unsynced local checklist/vote ops.
      socket?.emitJson({
        type: "ROOM_STATE_SYNC",
        client_id: "pothik-teammate-phone",
        room_state: makeRoomSnapshot({
          room_code: "GTK-5501",
          checklist_state: { "doc-govt-id": true },
          stop_votes: {
            "tiger-hill-sunrise::meera": {
              stop_id: "tiger-hill-sunrise",
              label: "Tiger Hill Sunrise",
              voter: "Meera",
              vote: "skip",
            },
          },
        }),
      });
      expect(onRemoteSnapshot).toHaveBeenCalledTimes(1);

      const remote = onRemoteSnapshot.mock.calls[0]?.[0];
      expect(remote).toBeDefined();
      if (!remote) {
        return;
      }
      const merged = mergeRoomSnapshotWithPendingOps(
        {
          ...makeRoomSnapshot({ room_code: "GTK-5501" }),
          ...remote,
        },
        [
        {
          op_id: "op-local-vote",
          room_code: "GTK-5501",
          op_type: "STOP_VOTE",
          client_id: localClientId,
          payload: {
            stop_id: "tiger-hill-sunrise",
            label: "Tiger Hill Sunrise",
            voter: "Bratin",
            vote: "in",
          },
          created_at: "2026-12-25T12:00:00.000Z",
          status: "pending",
          attempts: 0,
          next_retry_at: null,
          last_error: null,
        },
        {
          op_id: "op-local-chk",
          room_code: "GTK-5501",
          op_type: "CHECKLIST_TOGGLE",
          client_id: localClientId,
          payload: { item_id: "rain_poncho", checked: true },
          created_at: "2026-12-25T12:01:00.000Z",
          status: "pending",
          attempts: 0,
          next_retry_at: null,
          last_error: null,
        },
      ]);

      expect(merged.checklist_state?.["doc-govt-id"]).toBe(true);
      expect(merged.checklist_state?.rain_poncho).toBe(true);
      expect(merged.stop_votes?.["tiger-hill-sunrise::meera"]?.vote).toBe("skip");
      expect(merged.stop_votes?.["tiger-hill-sunrise::bratin"]?.vote).toBe("in");
    } finally {
      handle.close();
    }
  });

  it("copies guest share link /crew/GTK-5501?guest=1 and shows confirmation", async () => {
    useConnectivityStore.getState().setOnline(false);

    const writeText = vi.fn().mockResolvedValue(undefined);
    const originalClipboard = Object.getOwnPropertyDescriptor(
      navigator,
      "clipboard"
    );
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    try {
      renderCrewAt("/crew/GTK-5501?guest=1");
      await screen.findByTestId("active-room-code");

      fireEvent.click(screen.getByRole("button", { name: "Copy Guest Link" }));

      expect(
        await screen.findByRole("button", { name: "Guest link copied" })
      ).toBeInTheDocument();
      expect(writeText).toHaveBeenCalledTimes(1);
      const copiedArg = String(writeText.mock.calls[0]?.[0] ?? "");
      expect(copiedArg.endsWith("/crew/GTK-5501?guest=1")).toBe(true);
    } finally {
      if (originalClipboard) {
        Object.defineProperty(navigator, "clipboard", originalClipboard);
      }
    }
  });
});
