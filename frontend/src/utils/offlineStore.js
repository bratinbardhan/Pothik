import Dexie from 'dexie';

const DB_NAME = 'pothik_offline_v2';
const CLIENT_ID_STORAGE_KEY = 'pothik_client_id_v2';

let dbInstance = null;
let idbUnavailable = false;
let cachedClientId = '';

// Graceful in-memory fallback for private browsing, restricted WebViews,
// or quota-limited IndexedDB contexts.
const memoryStore = {
  tripState: new Map(),
  cachedRooms: new Map(),
  pendingOps: [],
  corridorPacks: new Map(),
  nextMemId: 1,
};

function normalizeRoomCode(roomCode) {
  return String(roomCode || '').trim().toUpperCase() || 'LOCAL-DRAFT';
}

function generateUuid(prefix = '') {
  let raw = '';
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      raw = crypto.randomUUID();
    }
  } catch {
    raw = '';
  }
  if (!raw) {
    const timePart = Date.now().toString(36);
    const randA = Math.random().toString(36).slice(2, 10);
    const randB = Math.random().toString(36).slice(2, 6);
    raw = `${timePart}-${randA}-${randB}`;
  }
  return prefix ? `${prefix}-${raw}` : raw;
}

function getDb() {
  if (idbUnavailable) return null;
  if (dbInstance) return dbInstance;
  try {
    if (typeof indexedDB === 'undefined') {
      idbUnavailable = true;
      return null;
    }
    const db = new Dexie(DB_NAME);
    db.version(1).stores({
      tripState: 'key',
      pendingOps: '++id, &op_id, room_code, client_ts, status, op_type',
      cachedRooms: 'room_code, updated_at',
      corridorPacks: 'corridor_id, downloaded_at',
    });
    dbInstance = db;
    return dbInstance;
  } catch {
    idbUnavailable = true;
    return null;
  }
}

function sortOpsDeterministically(ops = []) {
  return [...ops].sort((a, b) => {
    const tsDiff = (Number(a?.client_ts) || 0) - (Number(b?.client_ts) || 0);
    if (tsDiff !== 0) return tsDiff;
    return (Number(a?.id) || 0) - (Number(b?.id) || 0);
  });
}

export function getClientId() {
  if (cachedClientId) return cachedClientId;
  try {
    if (typeof localStorage !== 'undefined') {
      const existing = localStorage.getItem(CLIENT_ID_STORAGE_KEY);
      if (existing && existing.trim()) {
        cachedClientId = existing.trim();
        return cachedClientId;
      }
      const created = generateUuid('pothik');
      localStorage.setItem(CLIENT_ID_STORAGE_KEY, created);
      cachedClientId = created;
      return cachedClientId;
    }
  } catch {
    // Fallback to session-scoped identifier when localStorage is unavailable.
  }
  cachedClientId = generateUuid('pothik');
  return cachedClientId;
}

export async function saveTripSnapshot(key, data) {
  const cleanKey = String(key || '').trim();
  if (!cleanKey) return false;
  const record = {
    key: cleanKey,
    data,
    updated_at: new Date().toISOString(),
  };
  memoryStore.tripState.set(cleanKey, record);

  const db = getDb();
  if (!db) return false;
  try {
    await db.tripState.put(record);
    return true;
  } catch {
    return false;
  }
}

export async function loadTripSnapshot(key) {
  const cleanKey = String(key || '').trim();
  if (!cleanKey) return null;

  const db = getDb();
  if (db) {
    try {
      const row = await db.tripState.get(cleanKey);
      if (row) {
        memoryStore.tripState.set(cleanKey, row);
        return row.data ?? null;
      }
    } catch {
      // Fall back to in-memory copy below.
    }
  }
  const mem = memoryStore.tripState.get(cleanKey);
  return mem ? mem.data ?? null : null;
}

export async function cacheRoomState(roomCode, state) {
  const code = normalizeRoomCode(roomCode);
  if (!state || typeof state !== 'object') return false;
  const record = {
    room_code: code,
    state,
    updated_at: new Date().toISOString(),
  };
  memoryStore.cachedRooms.set(code, record);

  const db = getDb();
  if (!db) return false;
  try {
    await db.cachedRooms.put(record);
    return true;
  } catch {
    return false;
  }
}

export async function loadCachedRoomState(roomCode) {
  const code = normalizeRoomCode(roomCode);
  const db = getDb();
  if (db) {
    try {
      const row = await db.cachedRooms.get(code);
      if (row) {
        memoryStore.cachedRooms.set(code, row);
        return row.state ?? null;
      }
    } catch {
      // Fall back to in-memory copy below.
    }
  }
  const mem = memoryStore.cachedRooms.get(code);
  return mem ? mem.state ?? null : null;
}

export async function enqueuePendingOp({
  room_code,
  op_type,
  payload = {},
  client_ts,
  op_id,
} = {}) {
  const code = normalizeRoomCode(room_code);
  const opType = String(op_type || '').trim().toUpperCase();
  if (!opType) {
    throw new Error('Operation type is required.');
  }

  const finalOpId = String(op_id || '').trim() || generateUuid('op');
  const finalTs =
    Number.isFinite(Number(client_ts)) && Number(client_ts) > 0
      ? Math.round(Number(client_ts))
      : Date.now();
  const cleanPayload = payload && typeof payload === 'object' ? { ...payload } : {};
  const clientUuid =
    typeof cleanPayload.client_uuid === 'string' ? cleanPayload.client_uuid.trim() : '';

  const db = getDb();

  // Deduplicate by op_id and cancel pending EXPENSE_ADD + EXPENSE_DELETE pairs
  // sharing the same client_uuid before flushing.
  if (db) {
    try {
      const existingById = await db.pendingOps.where('op_id').equals(finalOpId).first();
      if (existingById) {
        return { ...existingById, deduplicated: true };
      }

      if (opType === 'EXPENSE_DELETE' && clientUuid) {
        const roomOps = await db.pendingOps.where('room_code').equals(code).toArray();
        const matchingAdd = roomOps.find(
          (row) =>
            row.status === 'pending' &&
            row.op_type === 'EXPENSE_ADD' &&
            String(row.payload?.client_uuid || '').trim() === clientUuid
        );
        if (matchingAdd) {
          await db.pendingOps.delete(matchingAdd.id);
          memoryStore.pendingOps = memoryStore.pendingOps.filter(
            (row) => row.op_id !== matchingAdd.op_id
          );
          return {
            op_id: finalOpId,
            room_code: code,
            op_type: opType,
            client_uuid: clientUuid,
            status: 'cancelled',
            cancelled: true,
            cancelled_op_id: matchingAdd.op_id,
          };
        }
      }

      const record = {
        op_id: finalOpId,
        room_code: code,
        op_type: opType,
        payload: cleanPayload,
        client_ts: finalTs,
        status: 'pending',
        error: null,
        retry_count: 0,
      };
      const id = await db.pendingOps.add(record);
      return { ...record, id };
    } catch {
      // Fall through to in-memory store if IndexedDB write fails.
    }
  }

  const existingMem = memoryStore.pendingOps.find((row) => row.op_id === finalOpId);
  if (existingMem) {
    return { ...existingMem, deduplicated: true };
  }

  if (opType === 'EXPENSE_DELETE' && clientUuid) {
    const matchIdx = memoryStore.pendingOps.findIndex(
      (row) =>
        row.room_code === code &&
        row.status === 'pending' &&
        row.op_type === 'EXPENSE_ADD' &&
        String(row.payload?.client_uuid || '').trim() === clientUuid
    );
    if (matchIdx >= 0) {
      const [removed] = memoryStore.pendingOps.splice(matchIdx, 1);
      return {
        op_id: finalOpId,
        room_code: code,
        op_type: opType,
        client_uuid: clientUuid,
        status: 'cancelled',
        cancelled: true,
        cancelled_op_id: removed.op_id,
      };
    }
  }

  const memRecord = {
    id: memoryStore.nextMemId++,
    op_id: finalOpId,
    room_code: code,
    op_type: opType,
    payload: cleanPayload,
    client_ts: finalTs,
    status: 'pending',
    error: null,
    retry_count: 0,
  };
  memoryStore.pendingOps.push(memRecord);
  return { ...memRecord };
}

export async function listPendingOps(roomCode = null, options = {}) {
  const includeRejected = Boolean(options?.includeRejected);
  const filterCode = roomCode ? normalizeRoomCode(roomCode) : null;

  const filterRows = (rows) =>
    sortOpsDeterministically(
      rows.filter((row) => {
        if (filterCode && row.room_code !== filterCode) return false;
        if (!includeRejected && row.status !== 'pending') return false;
        return true;
      })
    );

  const db = getDb();
  if (db) {
    try {
      const rows = filterCode
        ? await db.pendingOps.where('room_code').equals(filterCode).toArray()
        : await db.pendingOps.toArray();
      return filterRows(rows);
    } catch {
      // Fall back to in-memory queue below.
    }
  }
  return filterRows(memoryStore.pendingOps);
}

export async function countPendingOps(roomCode = null) {
  const ops = await listPendingOps(roomCode, { includeRejected: false });
  return ops.length;
}

export async function countRejectedOps(roomCode = null) {
  const filterCode = roomCode ? normalizeRoomCode(roomCode) : null;
  const db = getDb();
  if (db) {
    try {
      const rows = filterCode
        ? await db.pendingOps.where('room_code').equals(filterCode).toArray()
        : await db.pendingOps.toArray();
      return rows.filter((row) => row.status === 'rejected').length;
    } catch {
      // Fall back to in-memory queue below.
    }
  }
  return memoryStore.pendingOps.filter(
    (row) => (!filterCode || row.room_code === filterCode) && row.status === 'rejected'
  ).length;
}

export async function markOpSynced(opIds) {
  const ids = (Array.isArray(opIds) ? opIds : [opIds])
    .map((id) => String(id || '').trim())
    .filter(Boolean);
  if (ids.length === 0) return 0;

  const idSet = new Set(ids);
  memoryStore.pendingOps = memoryStore.pendingOps.filter((row) => !idSet.has(row.op_id));

  const db = getDb();
  if (!db) return ids.length;
  try {
    return await db.pendingOps.where('op_id').anyOf(ids).delete();
  } catch {
    return 0;
  }
}

export async function markOpRejected(opId, reason = 'Change was rejected by the server.') {
  const cleanId = String(opId || '').trim();
  if (!cleanId) return false;
  const cleanReason = String(reason || 'Change was rejected by the server.');

  const memRow = memoryStore.pendingOps.find((row) => row.op_id === cleanId);
  if (memRow) {
    memRow.status = 'rejected';
    memRow.error = cleanReason;
  }

  const db = getDb();
  if (!db) return Boolean(memRow);
  try {
    const updated = await db.pendingOps
      .where('op_id')
      .equals(cleanId)
      .modify({ status: 'rejected', error: cleanReason });
    return updated > 0;
  } catch {
    return Boolean(memRow);
  }
}

export async function bumpOpRetryCount(opIds) {
  const ids = (Array.isArray(opIds) ? opIds : [opIds])
    .map((id) => String(id || '').trim())
    .filter(Boolean);
  if (ids.length === 0) return;

  const idSet = new Set(ids);
  for (const row of memoryStore.pendingOps) {
    if (idSet.has(row.op_id)) {
      row.retry_count = (Number(row.retry_count) || 0) + 1;
    }
  }

  const db = getDb();
  if (!db) return;
  try {
    await db.pendingOps
      .where('op_id')
      .anyOf(ids)
      .modify((row) => {
        row.retry_count = (Number(row.retry_count) || 0) + 1;
      });
  } catch {
    // ignore retry metadata errors
  }
}

export async function clearRoomPendingOps(roomCode) {
  const code = normalizeRoomCode(roomCode);
  memoryStore.pendingOps = memoryStore.pendingOps.filter((row) => row.room_code !== code);

  const db = getDb();
  if (!db) return true;
  try {
    await db.pendingOps.where('room_code').equals(code).delete();
    return true;
  } catch {
    return false;
  }
}

export async function saveCorridorPackMeta(corridorId, meta = {}) {
  const cleanId = String(corridorId || '').trim();
  if (!cleanId) return false;
  const record = {
    ...(meta && typeof meta === 'object' ? meta : {}),
    corridor_id: cleanId,
    downloaded_at: meta?.downloaded_at || new Date().toISOString(),
  };
  memoryStore.corridorPacks.set(cleanId, record);

  const db = getDb();
  if (!db) return false;
  try {
    await db.corridorPacks.put(record);
    return true;
  } catch {
    return false;
  }
}

export async function listCorridorPackMeta() {
  const sortDesc = (rows) =>
    [...rows].sort((a, b) =>
      String(b?.downloaded_at || '').localeCompare(String(a?.downloaded_at || ''))
    );

  const db = getDb();
  if (db) {
    try {
      const rows = await db.corridorPacks.toArray();
      return sortDesc(rows);
    } catch {
      // Fall back to in-memory copy below.
    }
  }
  return sortDesc(Array.from(memoryStore.corridorPacks.values()));
}

export async function deleteCorridorPackMeta(corridorId) {
  const cleanId = String(corridorId || '').trim();
  if (!cleanId) return false;
  memoryStore.corridorPacks.delete(cleanId);

  const db = getDb();
  if (!db) return true;
  try {
    await db.corridorPacks.delete(cleanId);
    return true;
  } catch {
    return false;
  }
}
