import Dexie, { type Table } from "dexie";
import type {
  ConstraintReport,
  DietPreference,
  ItineraryDetailsResponse,
  ProactiveCheckResponse,
  RoutePlanResponse,
  SyncOpType,
  TravelerProfile,
  TripRoomSnapshot,
} from "@/api/types";
import type { SavedCorridorPackRecord } from "./corridorPackManager";

export const OFFLINE_DB_NAME = "pothik_offline_v3";
export const MAX_GPS_BREADCRUMBS = 50;

const ACTIVE_TRIP_STATE_ID = "active";
const FORBIDDEN_PAYMENT_KEY_PATTERN =
  /^(vpa|upi_vpa|upi_id|payee_vpa|upi_uri|receiver_vpa)$/i;

export type OfflineStoreMode = "indexeddb" | "memory";

export type PendingOpStatus = "pending" | "quarantined";

export interface TripStateRecord {
  id: string;
  origin: string;
  destination: string;
  days: number;
  travelers: number;
  budgetInr: number;
  profile: TravelerProfile;
  diet: DietPreference;
  travelMonth: number;
  departureHour: string;
  activeCorridorId: string | null;
  lockedDays: number[];
  constraintReport: ConstraintReport | null;
  proactiveReport: ProactiveCheckResponse | null;
  routePlan: RoutePlanResponse | null;
  itineraryDetails?: ItineraryDetailsResponse | null;
  updatedAt: string;
}

export interface PendingOpRecord {
  op_id: string;
  room_code: string;
  op_type: SyncOpType;
  client_id: string;
  client_uuid?: string;
  payload: Record<string, unknown>;
  created_at: string;
  status: PendingOpStatus;
  attempts: number;
  next_retry_at: number | null;
  last_error: string | null;
}

export interface CachedRoomRecord {
  room_code: string;
  snapshot: TripRoomSnapshot;
  updatedAt: string;
}

export type CorridorPackRecord = SavedCorridorPackRecord;

export interface GpsBreadcrumbRecord {
  id?: number;
  lat: number;
  lng: number;
  accuracyM: number | null;
  elevationM: number | null;
  recordedAt: string;
}

export interface InitOfflineStoreOptions {
  forceMemoryFallback?: boolean;
}

export interface PendingOpsFilter {
  roomCode?: string;
  status?: PendingOpStatus;
}

class PothikOfflineDb extends Dexie {
  tripState!: Table<TripStateRecord, string>;
  pendingOps!: Table<PendingOpRecord, string>;
  cachedRooms!: Table<CachedRoomRecord, string>;
  corridorPacks!: Table<CorridorPackRecord, string>;
  breadcrumbs!: Table<GpsBreadcrumbRecord, number>;

  constructor() {
    super(OFFLINE_DB_NAME);
    this.version(1).stores({
      tripState: "id",
      pendingOps: "op_id, room_code, status, created_at",
      cachedRooms: "room_code",
      corridorPacks: "packId",
      breadcrumbs: "++id, recordedAt",
    });
  }
}

interface MemoryTables {
  tripState: Map<string, TripStateRecord>;
  pendingOps: Map<string, PendingOpRecord>;
  cachedRooms: Map<string, CachedRoomRecord>;
  corridorPacks: Map<string, CorridorPackRecord>;
  breadcrumbs: GpsBreadcrumbRecord[];
  nextBreadcrumbId: number;
}

function createMemoryTables(): MemoryTables {
  return {
    tripState: new Map(),
    pendingOps: new Map(),
    cachedRooms: new Map(),
    corridorPacks: new Map(),
    breadcrumbs: [],
    nextBreadcrumbId: 1,
  };
}

let dbInstance: PothikOfflineDb | null = null;
let storeMode: OfflineStoreMode = "memory";
let hasInitialized = false;
let forceMemoryMode = false;
let initPromise: Promise<{ mode: OfflineStoreMode }> | null = null;
let memoryTables: MemoryTables = createMemoryTables();

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function sanitizeRecursive<T>(value: T, seen: WeakSet<object>): T {
  if (value === null || typeof value !== "object") {
    return value;
  }

  if (value instanceof Date) {
    return new Date(value.getTime()) as T;
  }

  const objRef = value as unknown as object;
  if (seen.has(objRef)) {
    return undefined as T;
  }
  seen.add(objRef);

  try {
    if (Array.isArray(value)) {
      const cleanedArray = value.map((item) => sanitizeRecursive(item, seen));
      return cleanedArray as T;
    }

    if (!isPlainObject(value)) {
      return value;
    }

    const cleaned: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (
        key === "__proto__" ||
        FORBIDDEN_PAYMENT_KEY_PATTERN.test(key.trim())
      ) {
        continue;
      }
      cleaned[key] = sanitizeRecursive(entry, seen);
    }
    return cleaned as T;
  } finally {
    seen.delete(objRef);
  }
}

/**
 * Recursively strips any forbidden payment-handle keys before persisting records locally.
 */
export function stripForbiddenPaymentKeys<T>(value: T): T {
  return sanitizeRecursive(value, new WeakSet<object>());
}

function cloneSafe<T>(value: T): T {
  return stripForbiddenPaymentKeys(value);
}

function compareIsoAsc(a: string, b: string): number {
  const aMs = Date.parse(a);
  const bMs = Date.parse(b);
  const aValid = Number.isFinite(aMs);
  const bValid = Number.isFinite(bMs);
  if (aValid && bValid && aMs !== bMs) {
    return aMs - bMs;
  }
  return a.localeCompare(b);
}

function sortPendingOps(ops: PendingOpRecord[]): PendingOpRecord[] {
  return [...ops].sort((a, b) => {
    const timeDiff = compareIsoAsc(a.created_at, b.created_at);
    if (timeDiff !== 0) {
      return timeDiff;
    }
    return a.op_id.localeCompare(b.op_id);
  });
}

function closeDbQuietly(): void {
  if (!dbInstance) {
    return;
  }
  try {
    if (dbInstance.isOpen()) {
      dbInstance.close();
    }
  } catch {
    // Ignore close errors in restricted WebViews.
  }
  dbInstance = null;
}

function switchToMemoryFallback(): void {
  closeDbQuietly();
  storeMode = "memory";
  hasInitialized = true;
}

function getActiveDb(): PothikOfflineDb | null {
  if (storeMode !== "indexeddb" || forceMemoryMode || !dbInstance) {
    return null;
  }
  return dbInstance;
}

async function performInit(
  forceMemoryFallback: boolean
): Promise<{ mode: OfflineStoreMode }> {
  if (forceMemoryFallback || typeof globalThis.indexedDB === "undefined") {
    forceMemoryMode = forceMemoryFallback;
    switchToMemoryFallback();
    return { mode: "memory" };
  }

  forceMemoryMode = false;
  closeDbQuietly();

  try {
    const candidate = new PothikOfflineDb();
    await candidate.open();
    dbInstance = candidate;
    storeMode = "indexeddb";
    hasInitialized = true;
    return { mode: "indexeddb" };
  } catch {
    switchToMemoryFallback();
    return { mode: "memory" };
  }
}

export async function initOfflineStore(
  options?: InitOfflineStoreOptions
): Promise<{ mode: OfflineStoreMode }> {
  const wantsMemory = Boolean(options?.forceMemoryFallback);

  if (wantsMemory) {
    initPromise = null;
    forceMemoryMode = true;
    switchToMemoryFallback();
    return { mode: "memory" };
  }

  if (hasInitialized && !forceMemoryMode) {
    return { mode: storeMode };
  }

  if (!initPromise) {
    initPromise = performInit(false).finally(() => {
      initPromise = null;
    });
  }

  return initPromise;
}

async function ensureReady(): Promise<PothikOfflineDb | null> {
  if (!hasInitialized) {
    await initOfflineStore({ forceMemoryFallback: forceMemoryMode });
  }
  return getActiveDb();
}

export function getOfflineStoreMode(): OfflineStoreMode {
  return storeMode;
}

export async function resetOfflineStoreForTests(): Promise<void> {
  initPromise = null;
  closeDbQuietly();
  memoryTables = createMemoryTables();
  storeMode = "memory";
  hasInitialized = false;
  forceMemoryMode = false;

  if (typeof globalThis.indexedDB !== "undefined") {
    try {
      await Dexie.delete(OFFLINE_DB_NAME);
    } catch {
      // Ignore delete failures in restricted contexts.
    }
  }
}

function mirrorPendingOpFilter(
  rows: PendingOpRecord[],
  filter?: PendingOpsFilter
): PendingOpRecord[] {
  const normalizedRoom = filter?.roomCode
    ? filter.roomCode.trim().toUpperCase()
    : null;
  const targetStatus = filter?.status;

  const filtered = rows.filter((row) => {
    if (normalizedRoom && row.room_code.trim().toUpperCase() !== normalizedRoom) {
      return false;
    }
    if (targetStatus && row.status !== targetStatus) {
      return false;
    }
    return true;
  });

  return sortPendingOps(filtered).map((row) => cloneSafe(row));
}

export async function saveTripState(
  record: Omit<TripStateRecord, "id" | "updatedAt"> & {
    id?: string;
    updatedAt?: string;
  }
): Promise<TripStateRecord> {
  const cleanRecord: TripStateRecord = stripForbiddenPaymentKeys({
    ...record,
    id: (record.id ?? ACTIVE_TRIP_STATE_ID).trim() || ACTIVE_TRIP_STATE_ID,
    updatedAt: record.updatedAt ?? new Date().toISOString(),
    lockedDays: [...record.lockedDays],
  });

  memoryTables.tripState.set(cleanRecord.id, cloneSafe(cleanRecord));

  const db = await ensureReady();
  if (db) {
    try {
      await db.tripState.put(cloneSafe(cleanRecord));
    } catch {
      switchToMemoryFallback();
    }
  }

  return cloneSafe(cleanRecord);
}

export async function loadTripState(
  id: string = ACTIVE_TRIP_STATE_ID
): Promise<TripStateRecord | null> {
  const key = id.trim() || ACTIVE_TRIP_STATE_ID;
  const db = await ensureReady();
  if (db) {
    try {
      const row = await db.tripState.get(key);
      if (row) {
        const sanitized = stripForbiddenPaymentKeys(row);
        memoryTables.tripState.set(key, cloneSafe(sanitized));
        return sanitized;
      }
      return null;
    } catch {
      switchToMemoryFallback();
    }
  }

  const mem = memoryTables.tripState.get(key);
  return mem ? cloneSafe(mem) : null;
}

export async function putPendingOp(op: PendingOpRecord): Promise<void> {
  const cleanOp: PendingOpRecord = stripForbiddenPaymentKeys({
    ...op,
    op_id: op.op_id.trim(),
    room_code: op.room_code.trim().toUpperCase(),
    payload: stripForbiddenPaymentKeys(op.payload),
  });

  memoryTables.pendingOps.set(cleanOp.op_id, cloneSafe(cleanOp));

  const db = await ensureReady();
  if (db) {
    try {
      await db.pendingOps.put(cloneSafe(cleanOp));
    } catch {
      switchToMemoryFallback();
    }
  }
}

export async function getPendingOps(
  filter?: PendingOpsFilter
): Promise<PendingOpRecord[]> {
  const db = await ensureReady();
  if (db) {
    try {
      const normalizedRoom = filter?.roomCode
        ? filter.roomCode.trim().toUpperCase()
        : null;
      const rows = normalizedRoom
        ? await db.pendingOps.where("room_code").equals(normalizedRoom).toArray()
        : filter?.status
          ? await db.pendingOps.where("status").equals(filter.status).toArray()
          : await db.pendingOps.toArray();
      return mirrorPendingOpFilter(rows, filter);
    } catch {
      switchToMemoryFallback();
    }
  }

  return mirrorPendingOpFilter(Array.from(memoryTables.pendingOps.values()), filter);
}

export async function deletePendingOps(
  opIds: readonly string[]
): Promise<void> {
  const cleanIds = opIds
    .map((id) => id.trim())
    .filter((id) => id.length > 0);
  if (cleanIds.length === 0) {
    return;
  }

  for (const id of cleanIds) {
    memoryTables.pendingOps.delete(id);
  }

  const db = await ensureReady();
  if (db) {
    try {
      await db.pendingOps.bulkDelete(cleanIds);
    } catch {
      switchToMemoryFallback();
    }
  }
}

export async function updatePendingOp(
  opId: string,
  patch: Partial<PendingOpRecord>
): Promise<void> {
  const key = opId.trim();
  if (!key) {
    return;
  }

  const cleanPatch = stripForbiddenPaymentKeys(patch);
  const existingMem = memoryTables.pendingOps.get(key);
  if (existingMem) {
    memoryTables.pendingOps.set(
      key,
      stripForbiddenPaymentKeys({
        ...existingMem,
        ...cleanPatch,
        op_id: existingMem.op_id,
      })
    );
  }

  const db = await ensureReady();
  if (db) {
    try {
      await db.transaction("rw", db.pendingOps, async () => {
        const existing = await db.pendingOps.get(key);
        if (!existing) {
          return;
        }
        const merged: PendingOpRecord = stripForbiddenPaymentKeys({
          ...existing,
          ...cleanPatch,
          op_id: existing.op_id,
        });
        await db.pendingOps.put(merged);
        memoryTables.pendingOps.set(key, cloneSafe(merged));
      });
    } catch {
      switchToMemoryFallback();
    }
  }
}

export async function countPendingOps(roomCode?: string): Promise<number> {
  const pending = await getPendingOps({
    roomCode,
    status: "pending",
  });
  return pending.length;
}

export async function saveCachedRoom(
  roomCode: string,
  snapshot: TripRoomSnapshot
): Promise<CachedRoomRecord> {
  const normalizedCode = roomCode.trim().toUpperCase();
  const cleanSnapshot = stripForbiddenPaymentKeys(snapshot);
  const record: CachedRoomRecord = {
    room_code: normalizedCode,
    snapshot: {
      ...cleanSnapshot,
      room_code: normalizedCode,
    },
    updatedAt: new Date().toISOString(),
  };

  memoryTables.cachedRooms.set(normalizedCode, cloneSafe(record));

  const db = await ensureReady();
  if (db) {
    try {
      await db.cachedRooms.put(cloneSafe(record));
    } catch {
      switchToMemoryFallback();
    }
  }

  return cloneSafe(record);
}

export async function loadCachedRoom(
  roomCode: string
): Promise<CachedRoomRecord | null> {
  const normalizedCode = roomCode.trim().toUpperCase();
  if (!normalizedCode) {
    return null;
  }

  const db = await ensureReady();
  if (db) {
    try {
      const row = await db.cachedRooms.get(normalizedCode);
      if (row) {
        const sanitized = stripForbiddenPaymentKeys(row);
        memoryTables.cachedRooms.set(normalizedCode, cloneSafe(sanitized));
        return sanitized;
      }
      return null;
    } catch {
      switchToMemoryFallback();
    }
  }

  const mem = memoryTables.cachedRooms.get(normalizedCode);
  return mem ? cloneSafe(mem) : null;
}

export async function saveCorridorPackMeta(
  record: CorridorPackRecord
): Promise<void> {
  const cleanRecord: CorridorPackRecord = stripForbiddenPaymentKeys({
    ...record,
    packId: record.packId.trim(),
    tileUrls: [...record.tileUrls],
  });

  memoryTables.corridorPacks.set(cleanRecord.packId, cloneSafe(cleanRecord));

  const db = await ensureReady();
  if (db) {
    try {
      await db.corridorPacks.put(cloneSafe(cleanRecord));
    } catch {
      switchToMemoryFallback();
    }
  }
}

export async function listCorridorPackMeta(): Promise<CorridorPackRecord[]> {
  const sortDesc = (rows: CorridorPackRecord[]): CorridorPackRecord[] =>
    [...rows]
      .sort((a, b) => compareIsoAsc(b.savedAt, a.savedAt))
      .map((row) => cloneSafe(row));

  const db = await ensureReady();
  if (db) {
    try {
      const rows = await db.corridorPacks.toArray();
      return sortDesc(rows);
    } catch {
      switchToMemoryFallback();
    }
  }

  return sortDesc(Array.from(memoryTables.corridorPacks.values()));
}

export async function deleteCorridorPackMeta(packId: string): Promise<void> {
  const key = packId.trim();
  if (!key) {
    return;
  }

  memoryTables.corridorPacks.delete(key);

  const db = await ensureReady();
  if (db) {
    try {
      await db.corridorPacks.delete(key);
    } catch {
      switchToMemoryFallback();
    }
  }
}

function appendBreadcrumbMemory(
  cleanPoint: Omit<GpsBreadcrumbRecord, "id">
): GpsBreadcrumbRecord[] {
  const inserted: GpsBreadcrumbRecord = {
    ...cleanPoint,
    id: memoryTables.nextBreadcrumbId,
  };
  memoryTables.nextBreadcrumbId += 1;
  memoryTables.breadcrumbs.push(inserted);
  if (memoryTables.breadcrumbs.length > MAX_GPS_BREADCRUMBS) {
    memoryTables.breadcrumbs.splice(
      0,
      memoryTables.breadcrumbs.length - MAX_GPS_BREADCRUMBS
    );
  }
  return memoryTables.breadcrumbs.map((item) => ({ ...item }));
}

export async function appendBreadcrumb(
  point: Omit<GpsBreadcrumbRecord, "id">
): Promise<GpsBreadcrumbRecord[]> {
  const cleanPoint: Omit<GpsBreadcrumbRecord, "id"> = {
    lat: point.lat,
    lng: point.lng,
    accuracyM: point.accuracyM,
    elevationM: point.elevationM,
    recordedAt: point.recordedAt,
  };

  const db = await ensureReady();
  if (db) {
    try {
      const retained = await db.transaction("rw", db.breadcrumbs, async () => {
        await db.breadcrumbs.add({ ...cleanPoint });
        const all = await db.breadcrumbs.orderBy("id").toArray();
        if (all.length > MAX_GPS_BREADCRUMBS) {
          const excess = all.slice(0, all.length - MAX_GPS_BREADCRUMBS);
          const excessIds = excess
            .map((row) => row.id)
            .filter((id): id is number => typeof id === "number");
          if (excessIds.length > 0) {
            await db.breadcrumbs.bulkDelete(excessIds);
          }
          return all.slice(all.length - MAX_GPS_BREADCRUMBS);
        }
        return all;
      });
      memoryTables.breadcrumbs = retained.map((item) => ({ ...item }));
      const maxId = retained.reduce(
        (acc, item) => (typeof item.id === "number" && item.id > acc ? item.id : acc),
        0
      );
      memoryTables.nextBreadcrumbId = Math.max(
        memoryTables.nextBreadcrumbId,
        maxId + 1
      );
      return retained.map((item) => ({ ...item }));
    } catch {
      switchToMemoryFallback();
    }
  }

  return appendBreadcrumbMemory(cleanPoint);
}

export async function listBreadcrumbs(): Promise<GpsBreadcrumbRecord[]> {
  const db = await ensureReady();
  if (db) {
    try {
      const rows = await db.breadcrumbs.orderBy("id").toArray();
      return rows.map((item) => ({ ...item }));
    } catch {
      switchToMemoryFallback();
    }
  }

  return memoryTables.breadcrumbs.map((item) => ({ ...item }));
}

export async function clearBreadcrumbs(): Promise<void> {
  memoryTables.breadcrumbs = [];
  const db = await ensureReady();
  if (db) {
    try {
      await db.breadcrumbs.clear();
    } catch {
      switchToMemoryFallback();
    }
  }
}
