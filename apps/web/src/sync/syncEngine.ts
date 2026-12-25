import { isApiClientError, pothikApi } from "@/api/client";
import type {
  RoomChecklistItem,
  RoomExpense,
  RoomMember,
  RoomSyncOp,
  StopVoteEntry,
  SyncOpType,
  TripRoomSnapshot,
} from "@/api/types";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { useRoomStore } from "@/store/useRoomStore";
import { normalizeRoomCode } from "@/utils/urlSync";
import {
  countPendingOps,
  deletePendingOps,
  getPendingOps,
  initOfflineStore,
  putPendingOp,
  saveCachedRoom,
  stripForbiddenPaymentKeys,
  updatePendingOp,
  type PendingOpRecord,
} from "./offlineStore";

export const MAX_SYNC_BATCH_SIZE = 100;
export const BASE_BACKOFF_MS = 2000;
export const MAX_BACKOFF_MS = 60_000;

const CLIENT_ID_STORAGE_KEY = "pothik_v3_client_id";
const OFFLINE_SYNC_ERROR_COPY =
  "Saved offline. Will sync automatically when signal returns.";
const QUARANTINE_SYNC_ERROR_COPY =
  "Some offline changes could not be synced and were set aside.";
const INVALID_ROOM_CODE_COPY =
  "Please enter a valid trip room code before saving changes.";

let cachedClientId: string | null = null;
let inFlightFlushAll: Promise<FlushSummary> | null = null;
let externalOnlineRegistrar: ((cb: () => void) => () => void) | null = null;
let activeLifecycleOnlineCallback: (() => void) | null = null;
let activeExternalUnsubscribe: (() => void) | null = null;

export interface EnqueueRoomOpInput {
  roomCode: string;
  opType: SyncOpType;
  payload: Record<string, unknown>;
  clientUuid?: string;
  opId?: string;
  createdAt?: string;
}

export interface EnqueueRoomOpResult {
  cancelledLocally: boolean;
  op: PendingOpRecord | null;
  pendingCount: number;
}

export interface FlushRoomOptions {
  nowMs?: number;
  force?: boolean;
  syncFn?: typeof pothikApi.syncRoomOps;
}

export interface FlushRoomResult {
  roomCode: string;
  batchesSent: number;
  appliedOpIds: string[];
  duplicateOpIds: string[];
  quarantinedOpIds: string[];
  deferredOpIds: string[];
  hadTransientError: boolean;
  hadQuarantineError: boolean;
  lastError: string | null;
}

export interface FlushSummary {
  roomsProcessed: number;
  appliedCount: number;
  duplicateCount: number;
  quarantinedCount: number;
  deferredCount: number;
  hadTransientError: boolean;
  hadQuarantineError: boolean;
  roomResults: FlushRoomResult[];
}

function trimNonEmpty(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return null;
}

function generateIdentifier(prefix: string): string {
  try {
    if (
      typeof globalThis.crypto !== "undefined" &&
      typeof globalThis.crypto.randomUUID === "function"
    ) {
      return `${prefix}-${globalThis.crypto.randomUUID()}`;
    }
  } catch {
    // Fall back to timestamp + random entropy.
  }
  const timePart = Date.now().toString(36);
  const randA = Math.random().toString(36).slice(2, 10);
  const randB = Math.random().toString(36).slice(2, 6);
  return `${prefix}-${timePart}-${randA}-${randB}`;
}

function comparePendingChronologically(
  a: PendingOpRecord,
  b: PendingOpRecord
): number {
  const aMs = Date.parse(a.created_at);
  const bMs = Date.parse(b.created_at);
  if (Number.isFinite(aMs) && Number.isFinite(bMs) && aMs !== bMs) {
    return aMs - bMs;
  }
  const isoDiff = a.created_at.localeCompare(b.created_at);
  if (isoDiff !== 0) {
    return isoDiff;
  }
  return a.op_id.localeCompare(b.op_id);
}

function extractClientUuid(
  op: Pick<PendingOpRecord, "client_uuid" | "payload">
): string | null {
  const topLevel = trimNonEmpty(op.client_uuid);
  if (topLevel !== null) {
    return topLevel;
  }
  return trimNonEmpty(op.payload.client_uuid);
}

function toWireSyncOp(op: PendingOpRecord, fallbackNowMs: number): RoomSyncOp {
  const parsedMs = Date.parse(op.created_at);
  const clientTs =
    Number.isFinite(parsedMs) && parsedMs > 0
      ? Math.round(parsedMs)
      : Math.round(fallbackNowMs);

  return {
    op_id: op.op_id,
    op_type: op.op_type,
    client_ts: clientTs,
    payload: stripForbiddenPaymentKeys(op.payload),
  };
}

function isBrowserOnline(): boolean {
  if (typeof navigator !== "undefined" && typeof navigator.onLine === "boolean") {
    return navigator.onLine;
  }
  return true;
}

export function computeBackoffDelayMs(attempts: number): number {
  const exponent = Math.max(0, Math.floor(attempts) - 1);
  return Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** exponent);
}

export function getOrCreateClientId(): string {
  if (cachedClientId !== null) {
    return cachedClientId;
  }

  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const existing = trimNonEmpty(
        window.localStorage.getItem(CLIENT_ID_STORAGE_KEY)
      );
      if (existing !== null) {
        cachedClientId = existing;
        return cachedClientId;
      }
      const created = generateIdentifier("pothik");
      window.localStorage.setItem(CLIENT_ID_STORAGE_KEY, created);
      cachedClientId = created;
      return cachedClientId;
    }
  } catch {
    // Fall back to in-memory device identifier when storage is blocked.
  }

  cachedClientId = generateIdentifier("pothik");
  return cachedClientId;
}

export function shouldIgnoreWebSocketEcho(
  incomingClientId: string | null | undefined,
  localClientId?: string
): boolean {
  const incoming = trimNonEmpty(incomingClientId);
  if (incoming === null) {
    return false;
  }
  const activeLocal = trimNonEmpty(localClientId ?? getOrCreateClientId());
  if (activeLocal === null) {
    return false;
  }
  return incoming === activeLocal;
}

function buildInitialChecklistState(
  snapshot: TripRoomSnapshot
): Record<string, boolean> {
  const state: Record<string, boolean> = {};
  if (Array.isArray(snapshot.checklist)) {
    for (const item of snapshot.checklist) {
      const key = trimNonEmpty(item.id) ?? trimNonEmpty(item.label);
      if (key !== null) {
        state[key] = Boolean(item.checked);
      }
    }
  }
  if (snapshot.checklist_state && typeof snapshot.checklist_state === "object") {
    for (const [key, value] of Object.entries(snapshot.checklist_state)) {
      const trimmed = key.trim();
      if (trimmed.length > 0) {
        state[trimmed] = Boolean(value);
      }
    }
  }
  return state;
}

function upsertChecklistArrayItem(
  checklist: RoomChecklistItem[] | undefined,
  itemKey: string,
  checked: boolean,
  payload: Record<string, unknown>,
  onlyIfMissing: boolean
): RoomChecklistItem[] | undefined {
  if (!Array.isArray(checklist)) {
    return checklist;
  }
  const idx = checklist.findIndex(
    (entry) =>
      entry.id.trim().toLowerCase() === itemKey.toLowerCase() ||
      entry.label.trim().toLowerCase() === itemKey.toLowerCase()
  );
  if (idx >= 0) {
    if (onlyIfMissing) {
      return checklist;
    }
    const existing = checklist[idx];
    if (!existing) {
      return checklist;
    }
    const next = [...checklist];
    next[idx] = { ...existing, checked };
    return next;
  }

  const label = trimNonEmpty(payload.label) ?? itemKey;
  const category = trimNonEmpty(payload.category);
  const priority = trimNonEmpty(payload.priority);
  const created: RoomChecklistItem = {
    id: itemKey,
    label,
    checked,
    ...(category !== null ? { category } : {}),
    ...(priority !== null ? { priority } : {}),
  };
  return [...checklist, created];
}

function findExistingStopVoteKey(
  stopVotes: Record<string, StopVoteEntry>,
  stopId: string,
  voter: string
): string | null {
  const stopLower = stopId.toLowerCase();
  const voterLower = voter.toLowerCase();
  for (const [key, entry] of Object.entries(stopVotes)) {
    if (
      entry.stop_id.trim().toLowerCase() === stopLower &&
      entry.voter.trim().toLowerCase() === voterLower
    ) {
      return key;
    }
  }
  return null;
}

/**
 * Pure deterministic field-level merger that reapplies remaining pending local ops
 * on top of the latest authoritative server snapshot without clobbering sibling edits.
 */
export function mergeRoomSnapshotWithPendingOps(
  serverSnapshot: TripRoomSnapshot,
  pendingOps: readonly PendingOpRecord[]
): TripRoomSnapshot {
  const base = stripForbiddenPaymentKeys(serverSnapshot);
  const members: RoomMember[] = Array.isArray(base.members)
    ? base.members.map((member) => ({ ...member }))
    : [];
  const expenses: RoomExpense[] = Array.isArray(base.expenses)
    ? base.expenses.map((expense) => ({ ...expense }))
    : [];
  const checklistState = buildInitialChecklistState(base);
  let checklist: RoomChecklistItem[] | undefined = Array.isArray(base.checklist)
    ? base.checklist.map((item) => ({ ...item }))
    : undefined;
  const stopVotes: Record<string, StopVoteEntry> = {};
  if (base.stop_votes && typeof base.stop_votes === "object") {
    for (const [key, entry] of Object.entries(base.stop_votes)) {
      stopVotes[key] = { ...entry };
    }
  }

  const applicableOps = pendingOps
    .filter((op) => op.status === "pending")
    .sort(comparePendingChronologically);

  for (const op of applicableOps) {
    const payload = op.payload;

    if (op.op_type === "MEMBER_JOIN") {
      const name =
        trimNonEmpty(payload.member_name) ?? trimNonEmpty(payload.name);
      if (name === null) {
        continue;
      }
      const alreadyPresent = members.some(
        (member) => member.name.trim().toLowerCase() === name.toLowerCase()
      );
      if (!alreadyPresent) {
        const origin =
          trimNonEmpty(payload.origin) ??
          trimNonEmpty(payload.origin_label) ??
          "Siliguri";
        const lat = toFiniteNumber(payload.lat);
        const lng = toFiniteNumber(payload.lng);
        members.push({
          name,
          origin,
          lat,
          lng,
          joined_at: op.created_at,
        });
      }
      continue;
    }

    if (op.op_type === "EXPENSE_ADD") {
      const clientUuid = extractClientUuid(op);
      if (
        clientUuid !== null &&
        expenses.some(
          (expense) => trimNonEmpty(expense.client_uuid) === clientUuid
        )
      ) {
        continue;
      }
      const paidBy = trimNonEmpty(payload.paid_by);
      const amount = toFiniteNumber(payload.amount);
      if (paidBy === null || amount === null || amount <= 0) {
        continue;
      }
      const category = trimNonEmpty(payload.category) ?? "General";
      const note = typeof payload.note === "string" ? payload.note : "";
      expenses.push({
        room_code: base.room_code,
        paid_by: paidBy,
        category,
        amount,
        note,
        client_uuid: clientUuid,
        created_at: op.created_at,
      });
      continue;
    }

    if (op.op_type === "EXPENSE_DELETE") {
      const clientUuid = extractClientUuid(op);
      const targetId =
        toFiniteNumber(payload.expense_id) ??
        toFiniteNumber(payload.server_id) ??
        toFiniteNumber(payload.id);

      for (let i = expenses.length - 1; i >= 0; i -= 1) {
        const candidate = expenses[i];
        if (!candidate) {
          continue;
        }
        const matchesUuid =
          clientUuid !== null &&
          trimNonEmpty(candidate.client_uuid) === clientUuid;
        const matchesId =
          targetId !== null &&
          typeof candidate.id === "number" &&
          candidate.id === targetId;
        if (matchesUuid || matchesId) {
          expenses.splice(i, 1);
        }
      }
      continue;
    }

    if (op.op_type === "CHECKLIST_TOGGLE") {
      const itemKey =
        trimNonEmpty(payload.item_id) ??
        trimNonEmpty(payload.item) ??
        trimNonEmpty(payload.key);
      if (itemKey === null) {
        continue;
      }
      const nextChecked =
        typeof payload.checked === "boolean"
          ? payload.checked
          : !Boolean(checklistState[itemKey]);
      checklistState[itemKey] = nextChecked;
      checklist = upsertChecklistArrayItem(
        checklist,
        itemKey,
        nextChecked,
        payload,
        false
      );
      continue;
    }

    if (op.op_type === "CHECKLIST_ADD") {
      const itemKey =
        trimNonEmpty(payload.item_id) ??
        trimNonEmpty(payload.id) ??
        trimNonEmpty(payload.label);
      if (itemKey === null) {
        continue;
      }
      const nextChecked =
        typeof payload.checked === "boolean" ? payload.checked : false;
      if (!(itemKey in checklistState) || typeof payload.checked === "boolean") {
        checklistState[itemKey] = nextChecked;
      }
      checklist = upsertChecklistArrayItem(
        checklist,
        itemKey,
        nextChecked,
        payload,
        true
      );
      continue;
    }

    if (op.op_type === "STOP_VOTE") {
      const stopId =
        trimNonEmpty(payload.stop_id) ?? trimNonEmpty(payload.stopId);
      const voter =
        trimNonEmpty(payload.voter) ??
        trimNonEmpty(payload.member_name) ??
        trimNonEmpty(payload.name);
      const rawVote = payload.vote;
      if (
        stopId === null ||
        voter === null ||
        (rawVote !== "in" && rawVote !== "skip")
      ) {
        continue;
      }
      const label = trimNonEmpty(payload.label) ?? stopId;
      const existingKey = findExistingStopVoteKey(stopVotes, stopId, voter);
      const targetKey = existingKey ?? `${stopId}::${voter.toLowerCase()}`;
      stopVotes[targetKey] = {
        stop_id: stopId,
        label,
        voter,
        vote: rawVote,
        updated_at: op.created_at,
      };
    }
  }

  return stripForbiddenPaymentKeys({
    ...base,
    members,
    expenses,
    checklist_state: checklistState,
    ...(checklist !== undefined ? { checklist } : {}),
    stop_votes: stopVotes,
  });
}

export async function enqueueRoomOp(
  input: EnqueueRoomOpInput
): Promise<EnqueueRoomOpResult> {
  const normalizedRoomCode = normalizeRoomCode(input.roomCode);
  if (normalizedRoomCode === null) {
    throw new Error(INVALID_ROOM_CODE_COPY);
  }

  const sanitizedPayload = stripForbiddenPaymentKeys({ ...input.payload });
  const resolvedClientUuid =
    trimNonEmpty(input.clientUuid) ?? trimNonEmpty(sanitizedPayload.client_uuid);

  if (resolvedClientUuid !== null) {
    sanitizedPayload.client_uuid = resolvedClientUuid;
  }

  // Cancel matching unsynced EXPENSE_ADD + EXPENSE_DELETE pairs locally.
  if (input.opType === "EXPENSE_DELETE" && resolvedClientUuid !== null) {
    const existingPending = await getPendingOps({
      roomCode: normalizedRoomCode,
      status: "pending",
    });
    const matchingAdds = existingPending.filter(
      (row) =>
        row.op_type === "EXPENSE_ADD" &&
        extractClientUuid(row) === resolvedClientUuid
    );
    if (matchingAdds.length > 0) {
      await deletePendingOps(matchingAdds.map((row) => row.op_id));
      const pendingCount = await countPendingOps();
      useConnectivityStore.getState().setPendingOpsCount(pendingCount);
      return {
        cancelledLocally: true,
        op: null,
        pendingCount,
      };
    }
  }

  const record: PendingOpRecord = {
    op_id: trimNonEmpty(input.opId) ?? generateIdentifier("op"),
    room_code: normalizedRoomCode,
    op_type: input.opType,
    client_id: getOrCreateClientId(),
    ...(resolvedClientUuid !== null ? { client_uuid: resolvedClientUuid } : {}),
    payload: sanitizedPayload,
    created_at: trimNonEmpty(input.createdAt) ?? new Date().toISOString(),
    status: "pending",
    attempts: 0,
    next_retry_at: null,
    last_error: null,
  };

  await putPendingOp(record);
  const pendingCount = await countPendingOps();
  useConnectivityStore.getState().setPendingOpsCount(pendingCount);

  return {
    cancelledLocally: false,
    op: record,
    pendingCount,
  };
}

async function flushRoomOpsInternal(
  roomCode: string,
  options: FlushRoomOptions | undefined,
  managedByBatch: boolean
): Promise<FlushRoomResult> {
  const normalizedRoomCode = normalizeRoomCode(roomCode);
  if (normalizedRoomCode === null) {
    return {
      roomCode: roomCode.trim().toUpperCase(),
      batchesSent: 0,
      appliedOpIds: [],
      duplicateOpIds: [],
      quarantinedOpIds: [],
      deferredOpIds: [],
      hadTransientError: false,
      hadQuarantineError: false,
      lastError: INVALID_ROOM_CODE_COPY,
    };
  }

  const nowMs =
    typeof options?.nowMs === "number" && Number.isFinite(options.nowMs)
      ? options.nowMs
      : Date.now();
  const force = Boolean(options?.force);
  const syncFn = options?.syncFn ?? pothikApi.syncRoomOps;

  const pendingOps = await getPendingOps({
    roomCode: normalizedRoomCode,
    status: "pending",
  });

  const dueOps: PendingOpRecord[] = [];
  const deferredOpIds: string[] = [];

  for (const op of pendingOps) {
    if (
      !force &&
      typeof op.next_retry_at === "number" &&
      op.next_retry_at > nowMs
    ) {
      deferredOpIds.push(op.op_id);
      continue;
    }
    dueOps.push(op);
  }

  const result: FlushRoomResult = {
    roomCode: normalizedRoomCode,
    batchesSent: 0,
    appliedOpIds: [],
    duplicateOpIds: [],
    quarantinedOpIds: [],
    deferredOpIds,
    hadTransientError: false,
    hadQuarantineError: false,
    lastError: null,
  };

  if (dueOps.length === 0) {
    if (!managedByBatch) {
      const remaining = await countPendingOps();
      useConnectivityStore.getState().setPendingOpsCount(remaining);
    }
    return result;
  }

  const clientId = getOrCreateClientId();
  let latestServerSnapshot: TripRoomSnapshot | null = null;

  for (let start = 0; start < dueOps.length; start += MAX_SYNC_BATCH_SIZE) {
    const chunk = dueOps.slice(start, start + MAX_SYNC_BATCH_SIZE);
    const wireOps = chunk.map((op) => toWireSyncOp(op, nowMs));
    result.batchesSent += 1;

    try {
      const response = await syncFn(normalizedRoomCode, {
        client_id: clientId,
        ops: wireOps,
      });

      const appliedIds = Array.isArray(response.applied_op_ids)
        ? response.applied_op_ids
        : [];
      const duplicateIds = Array.isArray(response.duplicate_op_ids)
        ? response.duplicate_op_ids
        : [];
      const rejectedOps = Array.isArray(response.rejected_ops)
        ? response.rejected_ops
        : [];

      const ackedIds = [...appliedIds, ...duplicateIds];
      if (ackedIds.length > 0) {
        await deletePendingOps(ackedIds);
      }
      result.appliedOpIds.push(...appliedIds);
      result.duplicateOpIds.push(...duplicateIds);

      for (const rejected of rejectedOps) {
        const rejId = trimNonEmpty(rejected.op_id);
        if (rejId === null) {
          continue;
        }
        await updatePendingOp(rejId, {
          status: "quarantined",
          last_error: QUARANTINE_SYNC_ERROR_COPY,
        });
        result.quarantinedOpIds.push(rejId);
        result.hadQuarantineError = true;
        result.lastError = QUARANTINE_SYNC_ERROR_COPY;
      }

      if (response.room_state && typeof response.room_state === "object") {
        latestServerSnapshot = response.room_state;
      }
    } catch (err: unknown) {
      if (isApiClientError(err) && err.code === "CLIENT_ERROR") {
        for (const op of chunk) {
          await updatePendingOp(op.op_id, {
            status: "quarantined",
            last_error: QUARANTINE_SYNC_ERROR_COPY,
          });
          result.quarantinedOpIds.push(op.op_id);
        }
        result.hadQuarantineError = true;
        result.lastError = QUARANTINE_SYNC_ERROR_COPY;
        break;
      }

      if (isApiClientError(err) && err.code === "ABORTED") {
        result.hadTransientError = true;
        result.lastError = OFFLINE_SYNC_ERROR_COPY;
        break;
      }

      const retryAfterMs =
        isApiClientError(err) &&
        typeof err.retryAfterSec === "number" &&
        Number.isFinite(err.retryAfterSec) &&
        err.retryAfterSec >= 0
          ? err.retryAfterSec * 1000
          : null;

      for (const op of chunk) {
        const nextAttempts = op.attempts + 1;
        const delayMs = retryAfterMs ?? computeBackoffDelayMs(nextAttempts);
        await updatePendingOp(op.op_id, {
          attempts: nextAttempts,
          next_retry_at: nowMs + delayMs,
          last_error: OFFLINE_SYNC_ERROR_COPY,
        });
        result.deferredOpIds.push(op.op_id);
      }
      result.hadTransientError = true;
      result.lastError = OFFLINE_SYNC_ERROR_COPY;
      break;
    }
  }

  if (latestServerSnapshot !== null) {
    const remainingForRoom = await getPendingOps({
      roomCode: normalizedRoomCode,
      status: "pending",
    });
    const mergedSnapshot = mergeRoomSnapshotWithPendingOps(
      latestServerSnapshot,
      remainingForRoom
    );
    await saveCachedRoom(normalizedRoomCode, mergedSnapshot);
    if (useRoomStore.getState().roomCode === normalizedRoomCode) {
      useRoomStore.getState().applyRoomSnapshot(mergedSnapshot);
    }
  }

  if (!managedByBatch) {
    const totalRemaining = await countPendingOps();
    const connectivity = useConnectivityStore.getState();
    connectivity.setPendingOpsCount(totalRemaining);

    if (result.hadTransientError) {
      connectivity.setSyncStatus(false, OFFLINE_SYNC_ERROR_COPY);
    } else if (result.hadQuarantineError) {
      connectivity.setSyncStatus(false, QUARANTINE_SYNC_ERROR_COPY);
    } else if (totalRemaining === 0 && result.deferredOpIds.length === 0) {
      connectivity.markSynced();
    } else {
      connectivity.setSyncStatus(false, null);
    }
  }

  return result;
}

export async function flushRoomOps(
  roomCode: string,
  options?: FlushRoomOptions
): Promise<FlushRoomResult> {
  return flushRoomOpsInternal(roomCode, options, false);
}

export function flushAllPendingOps(
  options?: FlushRoomOptions
): Promise<FlushSummary> {
  if (inFlightFlushAll !== null) {
    return inFlightFlushAll;
  }

  const run = (async (): Promise<FlushSummary> => {
    const connectivity = useConnectivityStore.getState();
    const allPending = await getPendingOps({ status: "pending" });

    const distinctRooms: string[] = [];
    const seenRooms = new Set<string>();
    for (const op of allPending) {
      const code = op.room_code.trim().toUpperCase();
      if (code.length > 0 && !seenRooms.has(code)) {
        seenRooms.add(code);
        distinctRooms.push(code);
      }
    }

    if (distinctRooms.length === 0) {
      connectivity.setPendingOpsCount(0);
      return {
        roomsProcessed: 0,
        appliedCount: 0,
        duplicateCount: 0,
        quarantinedCount: 0,
        deferredCount: 0,
        hadTransientError: false,
        hadQuarantineError: false,
        roomResults: [],
      };
    }

    connectivity.setSyncStatus(true, null);

    const roomResults: FlushRoomResult[] = [];
    let appliedCount = 0;
    let duplicateCount = 0;
    let quarantinedCount = 0;
    let deferredCount = 0;
    let hadTransientError = false;
    let hadQuarantineError = false;

    try {
      for (const roomCode of distinctRooms) {
        const roomResult = await flushRoomOpsInternal(roomCode, options, true);
        roomResults.push(roomResult);
        appliedCount += roomResult.appliedOpIds.length;
        duplicateCount += roomResult.duplicateOpIds.length;
        quarantinedCount += roomResult.quarantinedOpIds.length;
        deferredCount += roomResult.deferredOpIds.length;
        if (roomResult.hadTransientError) {
          hadTransientError = true;
        }
        if (roomResult.hadQuarantineError) {
          hadQuarantineError = true;
        }
      }
    } finally {
      const remainingPending = await countPendingOps();
      const latestConnectivity = useConnectivityStore.getState();
      inFlightFlushAll = null;
      latestConnectivity.setPendingOpsCount(remainingPending);

      if (hadTransientError) {
        latestConnectivity.setSyncStatus(false, OFFLINE_SYNC_ERROR_COPY);
      } else if (hadQuarantineError) {
        latestConnectivity.setSyncStatus(false, QUARANTINE_SYNC_ERROR_COPY);
      } else if (remainingPending === 0) {
        latestConnectivity.markSynced();
      } else {
        latestConnectivity.setSyncStatus(false, null);
      }
    }

    return {
      roomsProcessed: distinctRooms.length,
      appliedCount,
      duplicateCount,
      quarantinedCount,
      deferredCount,
      hadTransientError,
      hadQuarantineError,
      roomResults,
    };
  })();

  inFlightFlushAll = run;
  return run;
}

/**
 * Registers a native/external connectivity listener hook (e.g., Capacitor Network in Phase 8A).
 */
export function registerExternalOnlineListener(
  registerFn: (cb: () => void) => () => void
): void {
  if (activeExternalUnsubscribe) {
    try {
      activeExternalUnsubscribe();
    } catch {
      // Ignore cleanup errors from previous listener.
    }
    activeExternalUnsubscribe = null;
  }

  externalOnlineRegistrar = registerFn;

  if (activeLifecycleOnlineCallback) {
    activeExternalUnsubscribe = registerFn(activeLifecycleOnlineCallback);
  }
}

export function startSyncLifecycle(): () => void {
  let stopped = false;

  void initOfflineStore()
    .then(() => countPendingOps())
    .then((count) => {
      if (!stopped) {
        useConnectivityStore.getState().setPendingOpsCount(count);
      }
    })
    .catch(() => {});

  const handleOnline = (): void => {
    if (stopped) {
      return;
    }
    useConnectivityStore.getState().setOnline(true);
    void flushAllPendingOps();
  };

  const handleVisibilityChange = (): void => {
    if (stopped) {
      return;
    }
    if (
      typeof document !== "undefined" &&
      document.visibilityState === "visible" &&
      isBrowserOnline()
    ) {
      void flushAllPendingOps();
    }
  };

  if (typeof window !== "undefined") {
    window.addEventListener("online", handleOnline);
  }
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", handleVisibilityChange);
  }

  activeLifecycleOnlineCallback = handleOnline;
  if (externalOnlineRegistrar) {
    if (activeExternalUnsubscribe) {
      try {
        activeExternalUnsubscribe();
      } catch {
        // Ignore cleanup errors from previous listener.
      }
    }
    activeExternalUnsubscribe = externalOnlineRegistrar(handleOnline);
  }

  return () => {
    stopped = true;
    if (typeof window !== "undefined") {
      window.removeEventListener("online", handleOnline);
    }
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    }
    if (activeLifecycleOnlineCallback === handleOnline) {
      activeLifecycleOnlineCallback = null;
      if (activeExternalUnsubscribe) {
        try {
          activeExternalUnsubscribe();
        } catch {
          // Ignore cleanup errors.
        }
        activeExternalUnsubscribe = null;
      }
    }
  };
}

export function resetSyncEngineForTests(): void {
  cachedClientId = null;
  inFlightFlushAll = null;
  externalOnlineRegistrar = null;
  activeLifecycleOnlineCallback = null;
  if (activeExternalUnsubscribe) {
    try {
      activeExternalUnsubscribe();
    } catch {
      // Ignore cleanup errors.
    }
    activeExternalUnsubscribe = null;
  }
}
