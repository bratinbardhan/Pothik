import { getWsBaseUrl } from "@/api/client";
import type { TripRoomSnapshot } from "@/api/types";
import {
  getOrCreateClientId,
  shouldIgnoreWebSocketEcho,
} from "@/sync/syncEngine";
import { normalizeRoomCode } from "@/utils/urlSync";

const RECONNECT_DELAYS_MS = [2000, 4000, 8000, 16000, 30000] as const;

const NON_SNAPSHOT_EVENT_TYPES = new Set([
  "ROOM_PRESENCE",
  "SOS_TRIGGERED",
  "SOS_RESOLVED",
  "REPLAN_APPLIED",
]);

export interface RoomSocketOptions {
  roomCode: string;
  clientId?: string;
  wsBaseUrl?: string;
  WebSocketImpl?: typeof WebSocket;
  onStatusChange: (connected: boolean) => void;
  onRemoteSnapshot: (snapshot: Partial<TripRoomSnapshot>) => void;
}

export interface RoomSocketHandle {
  close: () => void;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readOriginClientId(message: Record<string, unknown>): string | null {
  if (typeof message.client_id === "string") {
    return message.client_id;
  }
  if (typeof message.origin_client_id === "string") {
    return message.origin_client_id;
  }
  if (
    isPlainRecord(message.meta) &&
    typeof message.meta.client_id === "string"
  ) {
    return message.meta.client_id;
  }
  return null;
}

function hasSnapshotFields(record: Record<string, unknown>): boolean {
  return (
    Array.isArray(record.members) ||
    Array.isArray(record.expenses) ||
    Array.isArray(record.checklist) ||
    isPlainRecord(record.checklist_state) ||
    isPlainRecord(record.stop_votes)
  );
}

function extractSnapshot(
  message: Record<string, unknown>
): Partial<TripRoomSnapshot> | null {
  const candidates: unknown[] = [
    message.room_state,
    message.room,
    message.snapshot,
    message.data,
  ];
  for (const candidate of candidates) {
    if (isPlainRecord(candidate) && hasSnapshotFields(candidate)) {
      return candidate as Partial<TripRoomSnapshot>;
    }
  }
  if (hasSnapshotFields(message)) {
    return message as Partial<TripRoomSnapshot>;
  }
  return null;
}

function normalizeWsBase(base: string): string {
  return base.trim().replace(/\/+$/, "");
}

export function connectRoomSocket(
  options: RoomSocketOptions
): RoomSocketHandle {
  const normalizedCode = normalizeRoomCode(options.roomCode);
  const SocketCtor = options.WebSocketImpl ?? globalThis.WebSocket;

  if (normalizedCode === null || typeof SocketCtor !== "function") {
    return {
      close: () => {},
    };
  }

  const localClientId = options.clientId ?? getOrCreateClientId();
  const baseUrl = normalizeWsBase(options.wsBaseUrl ?? getWsBaseUrl());
  const url = `${baseUrl}/ws/rooms/${encodeURIComponent(normalizedCode)}`;

  let disposed = false;
  let activeSocket: WebSocket | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let attemptIndex = 0;

  const clearReconnectTimer = (): void => {
    if (reconnectTimer !== null) {
      globalThis.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  const scheduleReconnect = (): void => {
    if (disposed || reconnectTimer !== null) {
      return;
    }
    const delay =
      RECONNECT_DELAYS_MS[
        Math.min(attemptIndex, RECONNECT_DELAYS_MS.length - 1)
      ] ?? 30000;
    attemptIndex += 1;
    reconnectTimer = globalThis.setTimeout(() => {
      reconnectTimer = null;
      openSocket();
    }, delay);
  };

  const openSocket = (): void => {
    if (disposed) {
      return;
    }

    let socket: WebSocket;
    try {
      socket = new SocketCtor(url);
    } catch {
      options.onStatusChange(false);
      scheduleReconnect();
      return;
    }

    activeSocket = socket;

    socket.onopen = () => {
      if (disposed || activeSocket !== socket) {
        return;
      }
      attemptIndex = 0;
      options.onStatusChange(true);
    };

    socket.onmessage = (event: MessageEvent) => {
      if (disposed || activeSocket !== socket) {
        return;
      }
      if (typeof event.data !== "string") {
        return;
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(event.data);
      } catch {
        return;
      }
      if (!isPlainRecord(parsed)) {
        return;
      }

      const rawType =
        typeof parsed.type === "string" ? parsed.type.trim().toUpperCase() : "";
      if (rawType.length > 0 && NON_SNAPSHOT_EVENT_TYPES.has(rawType)) {
        return;
      }

      const originClientId = readOriginClientId(parsed);
      if (shouldIgnoreWebSocketEcho(originClientId, localClientId)) {
        return;
      }

      const snapshot = extractSnapshot(parsed);
      if (snapshot !== null) {
        options.onRemoteSnapshot(snapshot);
      }
    };

    socket.onerror = () => {
      if (disposed || activeSocket !== socket) {
        return;
      }
      options.onStatusChange(false);
    };

    socket.onclose = () => {
      if (activeSocket === socket) {
        activeSocket = null;
      }
      if (disposed) {
        return;
      }
      options.onStatusChange(false);
      scheduleReconnect();
    };
  };

  openSocket();

  return {
    close: () => {
      disposed = true;
      clearReconnectTimer();
      if (activeSocket) {
        const socketToClose = activeSocket;
        activeSocket = null;
        socketToClose.onopen = null;
        socketToClose.onmessage = null;
        socketToClose.onerror = null;
        socketToClose.onclose = null;
        try {
          socketToClose.close();
        } catch {
          // Ignore errors when closing an unestablished socket.
        }
      }
    },
  };
}
