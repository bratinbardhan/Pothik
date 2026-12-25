import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, type pothikApi } from "@/api/client";
import type { RoomSyncOpsResponse, TripRoomSnapshot } from "@/api/types";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { useRoomStore } from "@/store/useRoomStore";
import {
  getPendingOps,
  initOfflineStore,
  loadCachedRoom,
  resetOfflineStoreForTests,
  type PendingOpRecord,
} from "../offlineStore";
import {
  BASE_BACKOFF_MS,
  computeBackoffDelayMs,
  enqueueRoomOp,
  flushAllPendingOps,
  flushRoomOps,
  getOrCreateClientId,
  MAX_BACKOFF_MS,
  MAX_SYNC_BATCH_SIZE,
  mergeRoomSnapshotWithPendingOps,
  registerExternalOnlineListener,
  resetSyncEngineForTests,
  shouldIgnoreWebSocketEcho,
  startSyncLifecycle,
} from "../syncEngine";

function makeSnapshot(overrides: Partial<TripRoomSnapshot> = {}): TripRoomSnapshot {
  return {
    room_code: "DAR-1001",
    destination: "Darjeeling",
    origin: "Siliguri",
    days: 3,
    members: [
      { name: "Rohan", origin: "Siliguri" },
      { name: "Meera", origin: "NJP" },
    ],
    expenses: [],
    checklist: [
      { id: "rain_poncho", label: "Rain poncho", checked: false },
      { id: "voter_id", label: "Voter ID", checked: false },
    ],
    checklist_state: {
      rain_poncho: false,
      voter_id: false,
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
    room_state: makeSnapshot({ room_code: roomCode }),
    ...overrides,
  };
}

beforeEach(async () => {
  await resetOfflineStoreForTests();
  resetSyncEngineForTests();
  useConnectivityStore.getState().reset();
  useRoomStore.getState().reset();
  window.localStorage.clear();
  await initOfflineStore();
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetSyncEngineForTests();
  await resetOfflineStoreForTests();
  useConnectivityStore.getState().reset();
  useRoomStore.getState().reset();
  window.localStorage.clear();
});

describe("syncEngine (ADR-001 idempotent local-first outbox)", () => {
  it("enqueues core room op types and updates connectivity pendingOpsCount live", async () => {
    await enqueueRoomOp({
      roomCode: "dar-1001",
      opType: "MEMBER_JOIN",
      payload: { member_name: "Kabir", origin: "Bagdogra" },
    });
    await enqueueRoomOp({
      roomCode: "DAR-1001",
      opType: "EXPENSE_ADD",
      clientUuid: "exp-fuel-1",
      payload: { paid_by: "Rohan", category: "Transport", amount: 1200, note: "Shared cab" },
    });
    await enqueueRoomOp({
      roomCode: "DAR-1001",
      opType: "CHECKLIST_TOGGLE",
      payload: { item_id: "rain_poncho", checked: true },
    });
    await enqueueRoomOp({
      roomCode: "DAR-1001",
      opType: "STOP_VOTE",
      payload: { stop_id: "kurseong-tea", label: "Kurseong Tea Halt", voter: "Meera", vote: "in" },
    });
    await enqueueRoomOp({
      roomCode: "DAR-1001",
      opType: "SOS_OFFLINE_PING",
      payload: { member_name: "Kabir", lat: 27.041, lng: 88.2663, accuracy_m: 12 },
    });

    const ops = await getPendingOps({ roomCode: "DAR-1001" });
    expect(ops).toHaveLength(5);
    expect(useConnectivityStore.getState().pendingOpsCount).toBe(5);
  });

  it("cancels unsynced EXPENSE_ADD and EXPENSE_DELETE pairs locally by client_uuid", async () => {
    const added = await enqueueRoomOp({
      roomCode: "DAR-1001",
      opType: "EXPENSE_ADD",
      clientUuid: "exp-1",
      payload: { paid_by: "Rohan", category: "Food", amount: 450, note: "Tea halt" },
    });
    expect(added.cancelledLocally).toBe(false);
    expect(added.pendingCount).toBe(1);

    const deleted = await enqueueRoomOp({
      roomCode: "DAR-1001",
      opType: "EXPENSE_DELETE",
      clientUuid: "exp-1",
      payload: { client_uuid: "exp-1" },
    });
    expect(deleted.cancelledLocally).toBe(true);
    expect(deleted.op).toBeNull();
    expect(deleted.pendingCount).toBe(0);

    expect(await getPendingOps({ roomCode: "DAR-1001" })).toEqual([]);
    expect(useConnectivityStore.getState().pendingOpsCount).toBe(0);

    const syncFn = vi.fn<typeof pothikApi.syncRoomOps>();
    const flushRes = await flushRoomOps("DAR-1001", { syncFn });
    expect(flushRes.batchesSent).toBe(0);
    expect(syncFn).not.toHaveBeenCalled();
  });

  it("flushes applied and duplicate ops, caches snapshot, updates room store, and marks synced", async () => {
    useRoomStore.getState().hydrateFromRouteParam("DAR-1001");

    await enqueueRoomOp({
      roomCode: "DAR-1001",
      opId: "op-1",
      opType: "CHECKLIST_TOGGLE",
      payload: { item_id: "rain_poncho", checked: true },
    });
    await enqueueRoomOp({
      roomCode: "DAR-1001",
      opId: "op-2",
      opType: "MEMBER_JOIN",
      payload: { member_name: "Kabir", origin: "NJP" },
    });
    await enqueueRoomOp({
      roomCode: "DAR-1001",
      opId: "op-3",
      opType: "EXPENSE_ADD",
      clientUuid: "exp-cab-3",
      payload: { paid_by: "Rohan", category: "Transport", amount: 800, note: "Cab" },
    });

    const serverSnapshot = makeSnapshot({
      room_code: "DAR-1001",
      members: [
        { name: "Rohan", origin: "Siliguri" },
        { name: "Meera", origin: "NJP" },
        { name: "Kabir", origin: "NJP" },
      ],
      checklist_state: { rain_poncho: true, voter_id: false },
    });

    const syncFn = vi.fn<typeof pothikApi.syncRoomOps>(async (roomCode, payload) =>
      makeSyncResponse(roomCode, payload.client_id, {
        applied_op_ids: ["op-1", "op-3"],
        duplicate_op_ids: ["op-2"],
        room_state: serverSnapshot,
      })
    );

    const res = await flushRoomOps("DAR-1001", { syncFn });
    expect(res.appliedOpIds).toEqual(["op-1", "op-3"]);
    expect(res.duplicateOpIds).toEqual(["op-2"]);
    expect(await getPendingOps({ roomCode: "DAR-1001" })).toEqual([]);
    expect(useConnectivityStore.getState().pendingOpsCount).toBe(0);
    expect(useConnectivityStore.getState().lastSyncedAt).not.toBeNull();
    expect(useConnectivityStore.getState().lastSyncError).toBeNull();

    const cached = await loadCachedRoom("DAR-1001");
    expect(cached?.snapshot.members).toHaveLength(3);
    expect(useRoomStore.getState().members).toHaveLength(3);
    expect(useRoomStore.getState().checklist.rain_poncho).toBe(true);
  });

  it("batches 125 queued ops into strictly bounded chunks of 100 then 25", async () => {
    expect(MAX_SYNC_BATCH_SIZE).toBe(100);

    for (let i = 1; i <= 125; i += 1) {
      await enqueueRoomOp({
        roomCode: "GTK-1250",
        opId: `op-batch-${String(i).padStart(3, "0")}`,
        opType: "CHECKLIST_TOGGLE",
        createdAt: new Date(1735100000000 + i * 100).toISOString(),
        payload: { item_id: `item-${i}`, checked: true },
      });
    }

    const batchSizes: number[] = [];
    const syncFn = vi.fn<typeof pothikApi.syncRoomOps>(async (roomCode, payload) => {
      batchSizes.push(payload.ops.length);
      return makeSyncResponse(roomCode, payload.client_id, {
        applied_op_ids: payload.ops.map((op) => op.op_id),
        room_state: makeSnapshot({ room_code: roomCode }),
      });
    });

    const summary = await flushAllPendingOps({ syncFn });
    expect(batchSizes).toEqual([100, 25]);
    expect(summary.appliedCount).toBe(125);
    expect(await getPendingOps({ roomCode: "GTK-1250" })).toEqual([]);
    expect(useConnectivityStore.getState().pendingOpsCount).toBe(0);
  });

  it("quarantines per-op rejected changes without blocking valid sibling ops", async () => {
    await enqueueRoomOp({
      roomCode: "MRK-1004",
      opId: "op-good-1",
      opType: "EXPENSE_ADD",
      clientUuid: "exp-good",
      payload: { paid_by: "Meera", category: "Food", amount: 320, note: "Thukpa" },
    });
    await enqueueRoomOp({
      roomCode: "MRK-1004",
      opId: "op-bad-1",
      opType: "EXPENSE_ADD",
      clientUuid: "exp-bad",
      payload: { paid_by: "Rohan", category: "Food", amount: -50, note: "Invalid" },
    });

    const syncFn = vi.fn<typeof pothikApi.syncRoomOps>(async (roomCode, payload) => {
      if (payload.ops.some((op) => op.op_id === "op-bad-1")) {
        return makeSyncResponse(roomCode, payload.client_id, {
          applied_op_ids: ["op-good-1"],
          rejected_ops: [
            {
              op_id: "op-bad-1",
              op_type: "EXPENSE_ADD",
              status: "rejected",
              detail: "Invalid amount for op_id op-bad-1",
              server_id: null,
              client_uuid: "exp-bad",
            },
          ],
          room_state: makeSnapshot({ room_code: roomCode }),
        });
      }
      return makeSyncResponse(roomCode, payload.client_id, {
        applied_op_ids: payload.ops.map((op) => op.op_id),
        room_state: makeSnapshot({ room_code: roomCode }),
      });
    });

    const first = await flushRoomOps("MRK-1004", { syncFn });
    expect(first.appliedOpIds).toEqual(["op-good-1"]);
    expect(first.quarantinedOpIds).toEqual(["op-bad-1"]);
    expect((await getPendingOps({ status: "quarantined" })).map((op) => op.op_id)).toEqual([
      "op-bad-1",
    ]);

    const calmError = useConnectivityStore.getState().lastSyncError ?? "";
    expect(calmError.length).toBeGreaterThan(0);
    expect(calmError).not.toMatch(/dexie|indexeddb|sqlite|wal|op_id|client_uuid/i);

    await enqueueRoomOp({
      roomCode: "MRK-1004",
      opId: "op-good-2",
      opType: "CHECKLIST_TOGGLE",
      payload: { item_id: "voter_id", checked: true },
    });

    const second = await flushRoomOps("MRK-1004", { syncFn });
    expect(second.appliedOpIds).toEqual(["op-good-2"]);
    expect(syncFn.mock.calls[1]?.[1].ops.map((op) => op.op_id)).toEqual(["op-good-2"]);
  });

  it("quarantines a batch on HTTP 4xx CLIENT_ERROR without looping retries", async () => {
    await enqueueRoomOp({
      roomCode: "NOPE-9999",
      opId: "op-4xx",
      opType: "CHECKLIST_TOGGLE",
      payload: { item_id: "rain_poncho", checked: true },
    });

    const syncFn = vi.fn<typeof pothikApi.syncRoomOps>(async () => {
      throw new ApiClientError({
        code: "CLIENT_ERROR",
        status: 404,
        isOffline: false,
        userMessage: "The requested trip item could not be found.",
      });
    });

    const res = await flushRoomOps("NOPE-9999", { syncFn });
    expect(res.quarantinedOpIds).toEqual(["op-4xx"]);
    expect(useConnectivityStore.getState().pendingOpsCount).toBe(0);
    expect((await getPendingOps({ status: "quarantined" })).map((op) => op.op_id)).toEqual([
      "op-4xx",
    ]);

    const second = await flushRoomOps("NOPE-9999", { syncFn });
    expect(second.batchesSent).toBe(0);
    expect(syncFn).toHaveBeenCalledTimes(1);
  });

  it("keeps ops pending with exponential backoff on OFFLINE errors and retries when due", async () => {
    expect(computeBackoffDelayMs(1)).toBe(BASE_BACKOFF_MS);
    expect(computeBackoffDelayMs(2)).toBe(BASE_BACKOFF_MS * 2);
    expect(computeBackoffDelayMs(20)).toBe(MAX_BACKOFF_MS);

    await enqueueRoomOp({
      roomCode: "KLG-1002",
      opId: "op-offline-1",
      opType: "CHECKLIST_TOGGLE",
      payload: { item_id: "voter_id", checked: true },
    });

    const offlineSyncFn = vi.fn<typeof pothikApi.syncRoomOps>(async () => {
      throw new ApiClientError({
        code: "OFFLINE",
        isOffline: true,
        userMessage: "You appear to be offline.",
      });
    });

    const t0 = 1735100000000;
    const failRes = await flushRoomOps("KLG-1002", { nowMs: t0, syncFn: offlineSyncFn });
    expect(failRes.hadTransientError).toBe(true);
    expect(failRes.deferredOpIds).toEqual(["op-offline-1"]);

    const storedAfterFail = await getPendingOps({ roomCode: "KLG-1002" });
    expect(storedAfterFail[0]?.status).toBe("pending");
    expect(storedAfterFail[0]?.attempts).toBe(1);
    expect(storedAfterFail[0]?.next_retry_at).toBe(t0 + BASE_BACKOFF_MS);

    const calmCopy = useConnectivityStore.getState().lastSyncError ?? "";
    expect(calmCopy).toBe("Saved offline. Will sync automatically when signal returns.");
    expect(calmCopy).not.toMatch(/dexie|indexeddb|sqlite|wal|op_id|client_uuid/i);

    const onlineSyncFn = vi.fn<typeof pothikApi.syncRoomOps>(async (roomCode, payload) =>
      makeSyncResponse(roomCode, payload.client_id, {
        applied_op_ids: payload.ops.map((op) => op.op_id),
        room_state: makeSnapshot({ room_code: roomCode }),
      })
    );

    const skippedRes = await flushRoomOps("KLG-1002", {
      nowMs: t0 + BASE_BACKOFF_MS - 10,
      syncFn: onlineSyncFn,
    });
    expect(skippedRes.batchesSent).toBe(0);
    expect(onlineSyncFn).not.toHaveBeenCalled();

    const retryRes = await flushRoomOps("KLG-1002", {
      nowMs: t0 + BASE_BACKOFF_MS,
      syncFn: onlineSyncFn,
    });
    expect(retryRes.appliedOpIds).toEqual(["op-offline-1"]);
    expect(await getPendingOps({ roomCode: "KLG-1002" })).toEqual([]);
  });

  it("merges checklist items and stop votes at field level without clobbering sibling edits", () => {
    const serverSnapshot = makeSnapshot({
      checklist: [
        { id: "rain_poncho", label: "Rain poncho", checked: false },
        { id: "voter_id", label: "Voter ID", checked: true },
      ],
      checklist_state: {
        rain_poncho: false,
        voter_id: true,
      },
      stop_votes: {
        "kurseong-tea::meera": {
          stop_id: "kurseong-tea",
          label: "Kurseong Tea Halt",
          voter: "Meera",
          vote: "skip",
        },
      },
    });

    const localPending: PendingOpRecord[] = [
      {
        op_id: "op-a-chk",
        room_code: "DAR-1001",
        op_type: "CHECKLIST_TOGGLE",
        client_id: "phone-a",
        payload: { item_id: "rain_poncho", checked: true },
        created_at: "2026-12-25T10:00:00.000Z",
        status: "pending",
        attempts: 0,
        next_retry_at: null,
        last_error: null,
      },
      {
        op_id: "op-a-add",
        room_code: "DAR-1001",
        op_type: "CHECKLIST_ADD",
        client_id: "phone-a",
        payload: { item_id: "headlamp", label: "Headlamp", checked: false },
        created_at: "2026-12-25T10:01:00.000Z",
        status: "pending",
        attempts: 0,
        next_retry_at: null,
        last_error: null,
      },
      {
        op_id: "op-a-vote",
        room_code: "DAR-1001",
        op_type: "STOP_VOTE",
        client_id: "phone-a",
        payload: {
          stop_id: "kurseong-tea",
          label: "Kurseong Tea Halt",
          voter: "Rohan",
          vote: "in",
        },
        created_at: "2026-12-25T10:02:00.000Z",
        status: "pending",
        attempts: 0,
        next_retry_at: null,
        last_error: null,
      },
    ];

    const merged = mergeRoomSnapshotWithPendingOps(serverSnapshot, localPending);
    expect(merged.checklist_state?.rain_poncho).toBe(true);
    expect(merged.checklist_state?.voter_id).toBe(true);
    expect(merged.checklist_state?.headlamp).toBe(false);
    expect(merged.stop_votes?.["kurseong-tea::meera"]?.vote).toBe("skip");
    expect(merged.stop_votes?.["kurseong-tea::rohan"]?.vote).toBe("in");
    expect(serverSnapshot.checklist_state?.rain_poncho).toBe(false);
    expect(Object.keys(serverSnapshot.stop_votes ?? {})).toEqual([
      "kurseong-tea::meera",
    ]);
  });

  it("suppresses self-originated WebSocket echoes by client_id only", () => {
    const localId = getOrCreateClientId();
    expect(localId.startsWith("pothik-")).toBe(true);
    expect(shouldIgnoreWebSocketEcho(localId)).toBe(true);
    expect(shouldIgnoreWebSocketEcho("pothik-teammate-phone")).toBe(false);
    expect(shouldIgnoreWebSocketEcho(null)).toBe(false);
    expect(shouldIgnoreWebSocketEcho(undefined)).toBe(false);
  });

  it("triggers flushAllPendingOps on online, visibilitychange, and external Capacitor hooks", async () => {
    const originalVisibility = Object.getOwnPropertyDescriptor(
      document,
      "visibilityState"
    );
    let currentVisibility: DocumentVisibilityState = "visible";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => currentVisibility,
    });

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (_url, init) => {
        const parsed = JSON.parse(String(init?.body ?? "{}")) as {
          client_id: string;
          ops: Array<{ op_id: string }>;
        };
        return new Response(
          JSON.stringify(
            makeSyncResponse("DAR-1001", parsed.client_id, {
              applied_op_ids: parsed.ops.map((op) => op.op_id),
              room_state: makeSnapshot({ room_code: "DAR-1001" }),
            })
          ),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }
        );
      });

    const externalOnlineBox: { cb: (() => void) | null } = { cb: null };
    const unsubscribeExternal = vi.fn();
    registerExternalOnlineListener((cb) => {
      externalOnlineBox.cb = cb;
      return unsubscribeExternal;
    });

    const stopLifecycle = startSyncLifecycle();

    try {
      await enqueueRoomOp({
        roomCode: "DAR-1001",
        opId: "op-online-event",
        opType: "CHECKLIST_TOGGLE",
        payload: { item_id: "rain_poncho", checked: true },
      });

      window.dispatchEvent(new Event("online"));
      await vi.waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledTimes(1);
        expect(useConnectivityStore.getState().isSyncing).toBe(false);
        expect(useConnectivityStore.getState().pendingOpsCount).toBe(0);
      });

      await enqueueRoomOp({
        roomCode: "DAR-1001",
        opId: "op-vis-event",
        opType: "CHECKLIST_TOGGLE",
        payload: { item_id: "voter_id", checked: true },
      });

      currentVisibility = "visible";
      document.dispatchEvent(new Event("visibilitychange"));
      await vi.waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledTimes(2);
        expect(useConnectivityStore.getState().isSyncing).toBe(false);
        expect(useConnectivityStore.getState().pendingOpsCount).toBe(0);
      });

      await enqueueRoomOp({
        roomCode: "DAR-1001",
        opId: "op-cap-event",
        opType: "CHECKLIST_TOGGLE",
        payload: { item_id: "rain_poncho", checked: false },
      });

      externalOnlineBox.cb?.();
      await vi.waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledTimes(3);
        expect(useConnectivityStore.getState().isSyncing).toBe(false);
        expect(useConnectivityStore.getState().pendingOpsCount).toBe(0);
      });

      stopLifecycle();
      expect(unsubscribeExternal).toHaveBeenCalledTimes(1);

      await enqueueRoomOp({
        roomCode: "DAR-1001",
        opId: "op-after-stop",
        opType: "CHECKLIST_TOGGLE",
        payload: { item_id: "rain_poncho", checked: true },
      });
      window.dispatchEvent(new Event("online"));
      document.dispatchEvent(new Event("visibilitychange"));
      await Promise.resolve();
      expect(fetchSpy).toHaveBeenCalledTimes(3);
    } finally {
      stopLifecycle();
      if (originalVisibility) {
        Object.defineProperty(document, "visibilityState", originalVisibility);
      }
    }
  });

  it("forces immediate retry when force=true even before backoff delay elapses", async () => {
    await enqueueRoomOp({
      roomCode: "PLG-1005",
      opId: "op-force-1",
      opType: "CHECKLIST_TOGGLE",
      payload: { item_id: "rain_poncho", checked: true },
    });

    const t0 = 1735100000000;
    const rateLimitedFn = vi.fn<typeof pothikApi.syncRoomOps>(async () => {
      throw new ApiClientError({
        code: "RATE_LIMITED",
        status: 429,
        isOffline: false,
        retryAfterSec: 30,
        userMessage: "Too many requests.",
      });
    });

    await flushRoomOps("PLG-1005", { nowMs: t0, syncFn: rateLimitedFn });
    const afterRateLimit = await getPendingOps({ roomCode: "PLG-1005" });
    expect(afterRateLimit[0]?.next_retry_at).toBe(t0 + 30_000);

    const okFn = vi.fn<typeof pothikApi.syncRoomOps>(async (roomCode, payload) =>
      makeSyncResponse(roomCode, payload.client_id, {
        applied_op_ids: payload.ops.map((op) => op.op_id),
        room_state: makeSnapshot({ room_code: roomCode }),
      })
    );

    const forced = await flushRoomOps("PLG-1005", {
      nowMs: t0 + 1000,
      force: true,
      syncFn: okFn,
    });
    expect(forced.appliedOpIds).toEqual(["op-force-1"]);
    expect(await getPendingOps({ roomCode: "PLG-1005" })).toEqual([]);
  });

  it("rejects invalid room codes calmly without storing orphaned ops", async () => {
    await expect(
      enqueueRoomOp({
        roomCode: "bad!",
        opType: "CHECKLIST_TOGGLE",
        payload: { item_id: "rain_poncho", checked: true },
      })
    ).rejects.toThrow(/valid trip room code/i);

    expect(await getPendingOps()).toEqual([]);
  });
});
