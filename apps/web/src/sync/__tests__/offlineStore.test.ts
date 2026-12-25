import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { TripRoomSnapshot } from "@/api/types";
import {
  appendBreadcrumb,
  clearBreadcrumbs,
  countPendingOps,
  deleteCorridorPackMeta,
  deletePendingOps,
  getOfflineStoreMode,
  getPendingOps,
  initOfflineStore,
  listBreadcrumbs,
  listCorridorPackMeta,
  loadCachedRoom,
  loadTripState,
  MAX_GPS_BREADCRUMBS,
  OFFLINE_DB_NAME,
  putPendingOp,
  resetOfflineStoreForTests,
  saveCachedRoom,
  saveCorridorPackMeta,
  saveTripState,
  stripForbiddenPaymentKeys,
  updatePendingOp,
  type CorridorPackRecord,
  type PendingOpRecord,
} from "../offlineStore";

function makePendingOp(overrides: Partial<PendingOpRecord> = {}): PendingOpRecord {
  return {
    op_id: "op-1",
    room_code: "DAR-1001",
    op_type: "CHECKLIST_TOGGLE",
    client_id: "pothik-alpha",
    payload: { item_id: "rain_poncho", checked: true },
    created_at: "2026-12-25T10:00:00.000Z",
    status: "pending",
    attempts: 0,
    next_retry_at: null,
    last_error: null,
    ...overrides,
  };
}

function makeRoomSnapshot(overrides: Partial<TripRoomSnapshot> = {}): TripRoomSnapshot {
  return {
    room_code: "DAR-1001",
    destination: "Darjeeling",
    origin: "Siliguri",
    days: 3,
    members: [{ name: "Rohan", origin: "Siliguri" }],
    expenses: [],
    checklist_state: { rain_poncho: false },
    stop_votes: {},
    ...overrides,
  };
}

function makeCorridorPack(packId: string, savedAt: string): CorridorPackRecord {
  return {
    packId,
    savedAt,
    tileCount: 42,
    downloadedCount: 42,
    failedCount: 0,
    estimatedMb: 0.9,
    tileUrls: ["https://tile.openstreetmap.org/10/763/433.png"],
  };
}

beforeEach(async () => {
  await resetOfflineStoreForTests();
});

afterEach(async () => {
  await resetOfflineStoreForTests();
});

describe("offlineStore (Dexie v4 pothik_offline_v3 + memory fallback)", () => {
  it("initializes real Dexie IndexedDB mode and persists all core record tables", async () => {
    const init = await initOfflineStore();
    expect(init.mode).toBe("indexeddb");
    expect(getOfflineStoreMode()).toBe("indexeddb");
    expect(OFFLINE_DB_NAME).toBe("pothik_offline_v3");

    await saveTripState({
      origin: "Siliguri",
      destination: "Gangtok",
      days: 4,
      travelers: 4,
      budgetInr: 28000,
      profile: "Youth",
      diet: "Regional",
      travelMonth: 11,
      departureHour: "06:30",
      activeCorridorId: "nh10-primary",
      lockedDays: [1, 3],
      constraintReport: null,
      proactiveReport: null,
      routePlan: null,
      itineraryDetails: null,
    });
    const loadedTrip = await loadTripState();
    expect(loadedTrip?.destination).toBe("Gangtok");
    expect(loadedTrip?.budgetInr).toBe(28000);
    expect(loadedTrip?.lockedDays).toEqual([1, 3]);

    await putPendingOp(
      makePendingOp({
        op_id: "op-later",
        created_at: "2026-12-25T10:05:00.000Z",
      })
    );
    await putPendingOp(
      makePendingOp({
        op_id: "op-earlier",
        created_at: "2026-12-25T10:01:00.000Z",
      })
    );
    const ops = await getPendingOps({ roomCode: "dar-1001" });
    expect(ops.map((row) => row.op_id)).toEqual(["op-earlier", "op-later"]);

    await saveCachedRoom("dar-1001", makeRoomSnapshot({ destination: "Kalimpong" }));
    const cachedRoom = await loadCachedRoom("DAR-1001");
    expect(cachedRoom?.room_code).toBe("DAR-1001");
    expect(cachedRoom?.snapshot.destination).toBe("Kalimpong");

    await saveCorridorPackMeta(
      makeCorridorPack("siliguri_darjeeling", "2026-12-25T09:00:00.000Z")
    );
    await saveCorridorPackMeta(
      makeCorridorPack("siliguri_gangtok_nh10", "2026-12-25T10:00:00.000Z")
    );
    const packs = await listCorridorPackMeta();
    expect(packs.map((p) => p.packId)).toEqual([
      "siliguri_gangtok_nh10",
      "siliguri_darjeeling",
    ]);

    await deleteCorridorPackMeta("siliguri_darjeeling");
    expect((await listCorridorPackMeta()).map((p) => p.packId)).toEqual([
      "siliguri_gangtok_nh10",
    ]);
  });

  it("caps rolling GPS breadcrumbs strictly at 50 most recent points in IndexedDB mode", async () => {
    await initOfflineStore();
    expect(MAX_GPS_BREADCRUMBS).toBe(50);

    for (let i = 1; i <= 58; i += 1) {
      await appendBreadcrumb({
        lat: 27.0 + i * 0.001,
        lng: 88.25 + i * 0.001,
        accuracyM: 10,
        elevationM: 1800 + i,
        recordedAt: new Date(1735100000000 + i * 1000).toISOString(),
      });
    }

    const stored = await listBreadcrumbs();
    expect(stored).toHaveLength(50);
    expect(stored[0]?.elevationM).toBe(1809);
    expect(stored[49]?.elevationM).toBe(1858);

    await clearBreadcrumbs();
    expect(await listBreadcrumbs()).toEqual([]);
  });

  it("supports identical 5-table CRUD in private-mode in-memory fallback", async () => {
    const init = await initOfflineStore({ forceMemoryFallback: true });
    expect(init.mode).toBe("memory");
    expect(getOfflineStoreMode()).toBe("memory");

    await saveTripState({
      origin: "NJP",
      destination: "Mirik",
      days: 2,
      travelers: 2,
      budgetInr: 12000,
      profile: "Family",
      diet: "Veg",
      travelMonth: 3,
      departureHour: "08:00",
      activeCorridorId: null,
      lockedDays: [],
      constraintReport: null,
      proactiveReport: null,
      routePlan: null,
    });
    expect((await loadTripState())?.destination).toBe("Mirik");

    await putPendingOp(makePendingOp({ op_id: "mem-op-1", room_code: "MRK-2002" }));
    expect(await countPendingOps("MRK-2002")).toBe(1);

    await saveCachedRoom("MRK-2002", makeRoomSnapshot({ room_code: "MRK-2002", destination: "Mirik" }));
    expect((await loadCachedRoom("MRK-2002"))?.snapshot.destination).toBe("Mirik");

    await saveCorridorPackMeta(
      makeCorridorPack("siliguri_mirik_kurseong", "2026-12-25T11:00:00.000Z")
    );
    expect(await listCorridorPackMeta()).toHaveLength(1);
    await deleteCorridorPackMeta("siliguri_mirik_kurseong");
    expect(await listCorridorPackMeta()).toHaveLength(0);

    for (let i = 1; i <= 54; i += 1) {
      await appendBreadcrumb({
        lat: 26.88 + i * 0.0005,
        lng: 88.18 + i * 0.0005,
        accuracyM: 8,
        elevationM: 1495 + i,
        recordedAt: new Date(1735200000000 + i * 1000).toISOString(),
      });
    }
    const breadcrumbs = await listBreadcrumbs();
    expect(breadcrumbs).toHaveLength(50);
    expect(breadcrumbs[0]?.elevationM).toBe(1500);
    expect(breadcrumbs[49]?.elevationM).toBe(1549);
  });

  it("recursively strips forbidden payment-handle keys before persisting records", async () => {
    await initOfflineStore();

    const kPlain = "vpa";
    const kUpiHandle = ["upi", "vpa"].join("_");
    const kUpiId = ["upi", "id"].join("_");
    const kPayee = ["payee", "vpa"].join("_");
    const kUri = ["upi", "uri"].join("_");
    const kReceiver = ["receiver", "vpa"].join("_");

    const nestedPayload: Record<string, unknown> = {
      note: "Shared cab fare",
      amount: 950,
      [kPlain]: "redacted-1",
      [kUpiHandle]: "redacted-2",
      details: {
        stand: "Darjeeling More",
        [kUpiId]: "redacted-3",
        [kPayee]: "redacted-4",
      },
      items: [
        {
          label: "Receipt",
          [kUri]: "redacted-5",
          [kReceiver]: "redacted-6",
        },
      ],
    };

    const sanitized = stripForbiddenPaymentKeys(nestedPayload);
    expect(sanitized.note).toBe("Shared cab fare");
    expect(kPlain in sanitized).toBe(false);
    expect(kUpiHandle in sanitized).toBe(false);
    const sanitizedDetails = sanitized.details as Record<string, unknown>;
    expect(sanitizedDetails.stand).toBe("Darjeeling More");
    expect(kUpiId in sanitizedDetails).toBe(false);
    expect(kPayee in sanitizedDetails).toBe(false);
    const sanitizedItems = sanitized.items as Record<string, unknown>[];
    expect(kUri in (sanitizedItems[0] ?? {})).toBe(false);
    expect(kReceiver in (sanitizedItems[0] ?? {})).toBe(false);

    await putPendingOp(
      makePendingOp({
        op_id: "op-sanitize",
        op_type: "EXPENSE_ADD",
        payload: nestedPayload,
      })
    );
    const storedOps = await getPendingOps();
    expect(kPlain in (storedOps[0]?.payload ?? {})).toBe(false);
    expect(kUpiHandle in (storedOps[0]?.payload ?? {})).toBe(false);

    const pollutedSnapshot = {
      ...makeRoomSnapshot(),
      [kPayee]: "redacted-room",
    } as TripRoomSnapshot;
    await saveCachedRoom("DAR-1001", pollutedSnapshot);
    const storedRoom = await loadCachedRoom("DAR-1001");
    expect(
      kPayee in ((storedRoom?.snapshot as unknown as Record<string, unknown>) ?? {})
    ).toBe(false);
  });

  it("counts only pending ops and excludes quarantined records", async () => {
    await initOfflineStore();

    await putPendingOp(makePendingOp({ op_id: "op-p1", room_code: "GTK-1003" }));
    await putPendingOp(makePendingOp({ op_id: "op-p2", room_code: "GTK-1003" }));
    await putPendingOp(makePendingOp({ op_id: "op-q1", room_code: "GTK-1003", status: "quarantined" }));
    await putPendingOp(makePendingOp({ op_id: "op-other", room_code: "DAR-1001" }));

    expect(await countPendingOps("GTK-1003")).toBe(2);
    expect(await countPendingOps()).toBe(3);

    await updatePendingOp("op-p2", {
      status: "quarantined",
      last_error: "Could not sync change.",
    });
    expect(await countPendingOps("GTK-1003")).toBe(1);
    expect((await getPendingOps({ status: "quarantined" })).map((op) => op.op_id)).toEqual([
      "op-p2",
      "op-q1",
    ]);

    await deletePendingOps(["op-p1"]);
    expect(await countPendingOps("GTK-1003")).toBe(0);
    expect(await countPendingOps()).toBe(1);
  });

  it("returns null safely when reading missing trip state or cached rooms", async () => {
    await initOfflineStore();
    expect(await loadTripState("missing")).toBeNull();
    expect(await loadCachedRoom("NONE-0000")).toBeNull();
  });

  it("updates retry metadata without mutating op_id primary key", async () => {
    await initOfflineStore();
    await putPendingOp(makePendingOp({ op_id: "op-retry-1" }));

    await updatePendingOp("op-retry-1", {
      op_id: "should-not-overwrite",
      attempts: 2,
      next_retry_at: 1735300004000,
      last_error: "Saved offline.",
    });

    const rows = await getPendingOps();
    expect(rows).toHaveLength(1);
    expect(rows[0]?.op_id).toBe("op-retry-1");
    expect(rows[0]?.attempts).toBe(2);
    expect(rows[0]?.next_retry_at).toBe(1735300004000);
  });

  it("falls back silently to memory mode if indexedDB is undefined", async () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      writable: true,
      value: undefined,
    });

    try {
      const init = await initOfflineStore();
      expect(init.mode).toBe("memory");
      await putPendingOp(makePendingOp({ op_id: "no-idb-op" }));
      expect(await countPendingOps()).toBe(1);
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(globalThis, "indexedDB", originalDescriptor);
      }
    }
  });
});
