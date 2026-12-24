import {
  bumpOpRetryCount,
  cacheRoomState,
  countPendingOps,
  countRejectedOps,
  enqueuePendingOp,
  getClientId,
  listPendingOps,
  markOpRejected,
  markOpSynced,
} from './offlineStore';

function normalizeRoomCode(roomCode) {
  return String(roomCode || '').trim().toUpperCase() || 'LOCAL-DRAFT';
}

function checkIsOnline() {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

function isTransientNetworkError(err) {
  if (!err) return false;
  if (err.isOffline === true || err.isNetworkError === true || err.isTimeout === true) {
    return true;
  }
  if (!checkIsOnline()) return true;
  if (err.name === 'AbortError' || err.name === 'TypeError') return true;
  const status = Number(err.status || 0);
  if (status >= 500 || status === 408 || status === 429) return true;
  return false;
}

function isNonRetryableClientError(err) {
  const status = Number(err?.status || 0);
  return status >= 400 && status < 500 && status !== 408 && status !== 429;
}

export function createSyncEngine({
  syncOpsRequest,
  onRoomSynced,
  onQueueChange,
} = {}) {
  const clientId = getClientId();
  const inFlightRooms = new Map();
  const pendingReflushRooms = new Set();

  let getActiveRoomCodeFn = null;
  let onlineHandler = null;
  let offlineHandler = null;
  let visibilityHandler = null;

  let status = {
    isOnline: checkIsOnline(),
    isSyncing: false,
    pendingCount: 0,
    rejectedCount: 0,
    lastSyncedAt: null,
    lastError: null,
    clientId,
    activeRoomCode: null,
  };

  function emitStatus() {
    if (typeof onQueueChange === 'function') {
      try {
        onQueueChange({ ...status });
      } catch {
        // Never allow UI listener errors to break queue flushing.
      }
    }
  }

  async function refreshStatus(roomCode = null) {
    const targetCode = roomCode
      ? normalizeRoomCode(roomCode)
      : typeof getActiveRoomCodeFn === 'function'
      ? normalizeRoomCode(getActiveRoomCodeFn())
      : null;

    const [pendingCount, rejectedCount] = await Promise.all([
      countPendingOps(targetCode),
      countRejectedOps(targetCode),
    ]);

    status = {
      ...status,
      isOnline: checkIsOnline(),
      isSyncing: inFlightRooms.size > 0,
      pendingCount,
      rejectedCount,
      activeRoomCode: targetCode,
    };
    emitStatus();
    return { ...status };
  }

  async function enqueue(op = {}) {
    const code = normalizeRoomCode(op.room_code);
    const queued = await enqueuePendingOp({
      room_code: code,
      op_type: op.op_type,
      payload: op.payload || {},
      client_ts: op.client_ts,
      op_id: op.op_id,
    });
    await refreshStatus(code);

    const shouldAutoFlush =
      op.autoFlush !== false &&
      !queued.cancelled &&
      code !== 'LOCAL-DRAFT' &&
      checkIsOnline() &&
      typeof syncOpsRequest === 'function';

    if (shouldAutoFlush) {
      flush(code).catch(() => {});
    }
    return queued;
  }

  async function flush(roomCode = null) {
    const resolvedRoom =
      roomCode || (typeof getActiveRoomCodeFn === 'function' ? getActiveRoomCodeFn() : '');
    const code = normalizeRoomCode(resolvedRoom);

    if (code === 'LOCAL-DRAFT' || typeof syncOpsRequest !== 'function') {
      await refreshStatus(code);
      return {
        skipped: true,
        reason: code === 'LOCAL-DRAFT' ? 'local-draft' : 'no-transport',
        applied_op_ids: [],
        duplicate_op_ids: [],
        rejected_ops: [],
      };
    }

    if (inFlightRooms.has(code)) {
      pendingReflushRooms.add(code);
      return {
        skipped: true,
        reason: 'in-flight',
        applied_op_ids: [],
        duplicate_op_ids: [],
        rejected_ops: [],
      };
    }

    const queuedOps = await listPendingOps(code, { includeRejected: false });
    if (queuedOps.length === 0) {
      await refreshStatus(code);
      return {
        skipped: true,
        reason: 'empty',
        applied_op_ids: [],
        duplicate_op_ids: [],
        rejected_ops: [],
      };
    }

    if (!checkIsOnline()) {
      status = {
        ...status,
        isOnline: false,
        lastError: null,
      };
      await refreshStatus(code);
      return {
        skipped: true,
        reason: 'offline',
        applied_op_ids: [],
        duplicate_op_ids: [],
        rejected_ops: [],
      };
    }

    const sentOpIds = queuedOps.map((op) => op.op_id);
    const runPromise = (async () => {
      status = {
        ...status,
        isOnline: checkIsOnline(),
        isSyncing: true,
        activeRoomCode: code,
      };
      emitStatus();

      let allowReflush = false;
      try {
        const response = await syncOpsRequest(code, {
          client_id: clientId,
          ops: queuedOps.map((op) => ({
            op_id: op.op_id,
            op_type: op.op_type,
            client_ts: op.client_ts,
            payload: op.payload || {},
          })),
        });

        const appliedIds = Array.isArray(response?.applied_op_ids)
          ? response.applied_op_ids
          : [];
        const duplicateIds = Array.isArray(response?.duplicate_op_ids)
          ? response.duplicate_op_ids
          : [];
        const rejectedOps = Array.isArray(response?.rejected_ops)
          ? response.rejected_ops
          : [];

        const ackedIds = [...appliedIds, ...duplicateIds];
        if (ackedIds.length > 0) {
          await markOpSynced(ackedIds);
        }

        for (const rej of rejectedOps) {
          if (rej?.op_id) {
            await markOpRejected(
              rej.op_id,
              rej.detail || 'Change could not be applied to this trip room.'
            );
          }
        }

        if (response?.room_state && typeof response.room_state === 'object') {
          await cacheRoomState(code, response.room_state);
          if (typeof onRoomSynced === 'function') {
            onRoomSynced(response.room_state, appliedIds, response);
          }
        }

        status = {
          ...status,
          lastSyncedAt: new Date().toISOString(),
          lastError: null,
        };
        allowReflush = true;
        return {
          skipped: false,
          applied_op_ids: appliedIds,
          duplicate_op_ids: duplicateIds,
          rejected_ops: rejectedOps,
          room_state: response?.room_state || null,
        };
      } catch (err) {
        if (isNonRetryableClientError(err)) {
          const reason = err?.message || 'Change was rejected by the server.';
          for (const opId of sentOpIds) {
            await markOpRejected(opId, reason);
          }
          status = {
            ...status,
            lastError: reason,
          };
          return {
            skipped: false,
            error: reason,
            applied_op_ids: [],
            duplicate_op_ids: [],
            rejected_ops: sentOpIds.map((opId) => ({ op_id: opId, detail: reason })),
          };
        }

        if (isTransientNetworkError(err)) {
          await bumpOpRetryCount(sentOpIds);
          status = {
            ...status,
            isOnline: checkIsOnline(),
            lastError: 'Connection unavailable. Changes remain queued locally.',
          };
          return {
            skipped: true,
            reason: 'network-error',
            error: status.lastError,
            applied_op_ids: [],
            duplicate_op_ids: [],
            rejected_ops: [],
          };
        }

        await bumpOpRetryCount(sentOpIds);
        const fallbackMsg = err?.message || 'Sync paused. Changes remain queued locally.';
        status = {
          ...status,
          lastError: fallbackMsg,
        };
        return {
          skipped: true,
          reason: 'retryable-error',
          error: fallbackMsg,
          applied_op_ids: [],
          duplicate_op_ids: [],
          rejected_ops: [],
        };
      } finally {
        inFlightRooms.delete(code);
        await refreshStatus(code);
        if (allowReflush && pendingReflushRooms.has(code)) {
          pendingReflushRooms.delete(code);
          flush(code).catch(() => {});
        } else {
          pendingReflushRooms.delete(code);
        }
      }
    })();

    inFlightRooms.set(code, runPromise);
    return runPromise;
  }

  function stopListeners() {
    if (typeof window !== 'undefined') {
      if (onlineHandler) window.removeEventListener('online', onlineHandler);
      if (offlineHandler) window.removeEventListener('offline', offlineHandler);
    }
    if (typeof document !== 'undefined' && visibilityHandler) {
      document.removeEventListener('visibilitychange', visibilityHandler);
    }
    onlineHandler = null;
    offlineHandler = null;
    visibilityHandler = null;
    getActiveRoomCodeFn = null;
  }

  function startListeners(getActiveRoomCode) {
    stopListeners();
    getActiveRoomCodeFn = typeof getActiveRoomCode === 'function' ? getActiveRoomCode : null;

    onlineHandler = () => {
      const code = getActiveRoomCodeFn ? getActiveRoomCodeFn() : null;
      status = { ...status, isOnline: true };
      emitStatus();
      if (code) {
        flush(code).catch(() => {});
      }
    };

    offlineHandler = () => {
      status = { ...status, isOnline: false };
      emitStatus();
    };

    visibilityHandler = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        const code = getActiveRoomCodeFn ? getActiveRoomCodeFn() : null;
        if (code && checkIsOnline()) {
          flush(code).catch(() => {});
        } else {
          refreshStatus(code).catch(() => {});
        }
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('online', onlineHandler);
      window.addEventListener('offline', offlineHandler);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', visibilityHandler);
    }

    const initialCode = getActiveRoomCodeFn ? getActiveRoomCodeFn() : null;
    refreshStatus(initialCode).catch(() => {});
  }

  function getStatus() {
    return { ...status };
  }

  return {
    enqueue,
    flush,
    startListeners,
    stopListeners,
    getStatus,
    refreshStatus,
  };
}
