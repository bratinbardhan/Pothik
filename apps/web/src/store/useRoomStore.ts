import { create } from "zustand";
import type {
  RoomExpense,
  RoomMember,
  StopVoteEntry,
  TripRoomSnapshot,
} from "@/api/types";
import { normalizeRoomCode } from "@/utils/urlSync";

export interface RoomState {
  roomCode: string | null;
  guestName: string;
  isGuestMode: boolean;
  members: RoomMember[];
  expenses: RoomExpense[];
  checklist: Record<string, boolean>;
  stopVotes: Record<string, StopVoteEntry>;
  wsConnected: boolean;
  lastRoomSyncAt: string | null;
}

export interface RoomActions {
  hydrateFromRouteParam: (
    rawRoomCode: string | undefined,
    isGuest?: boolean
  ) => string | null;
  setGuestName: (name: string) => void;
  applyRoomSnapshot: (snapshot: Partial<TripRoomSnapshot>) => void;
  setWsConnected: (connected: boolean) => void;
  clearRoom: () => void;
  reset: () => void;
}

export type RoomStore = RoomState & RoomActions;

function createEmptyRoomData(): Omit<RoomState, "guestName"> {
  return {
    roomCode: null,
    isGuestMode: false,
    members: [],
    expenses: [],
    checklist: {},
    stopVotes: {},
    wsConnected: false,
    lastRoomSyncAt: null,
  };
}

function createInitialRoomState(): RoomState {
  return {
    ...createEmptyRoomData(),
    guestName: "",
  };
}

function extractChecklistMap(
  snapshot: Partial<TripRoomSnapshot>
): Record<string, boolean> | null {
  if (
    snapshot.checklist_state !== undefined &&
    snapshot.checklist_state !== null &&
    typeof snapshot.checklist_state === "object"
  ) {
    const cloned: Record<string, boolean> = {};
    for (const [key, value] of Object.entries(snapshot.checklist_state)) {
      if (key.trim().length > 0) {
        cloned[key] = Boolean(value);
      }
    }
    return cloned;
  }

  if (Array.isArray(snapshot.checklist)) {
    const derived: Record<string, boolean> = {};
    for (const item of snapshot.checklist) {
      const key = (item.id || item.label || "").trim();
      if (key.length > 0) {
        derived[key] = Boolean(item.checked);
      }
    }
    return derived;
  }

  return null;
}

export const useRoomStore = create<RoomStore>()((set, get) => ({
  ...createInitialRoomState(),

  hydrateFromRouteParam: (rawRoomCode, isGuest = false) => {
    const normalized = normalizeRoomCode(rawRoomCode);
    if (normalized === null) {
      set(createEmptyRoomData());
      return null;
    }

    const previousCode = get().roomCode;
    if (previousCode !== normalized) {
      set({
        ...createEmptyRoomData(),
        roomCode: normalized,
        isGuestMode: Boolean(isGuest),
      });
    } else {
      set({ isGuestMode: Boolean(isGuest) });
    }
    return normalized;
  },

  setGuestName: (name) => {
    set({ guestName: name.trim().slice(0, 60) });
  },

  applyRoomSnapshot: (snapshot) => {
    const patch: Partial<RoomState> = {
      lastRoomSyncAt: new Date().toISOString(),
    };

    if (snapshot.room_code !== undefined) {
      const normalized = normalizeRoomCode(snapshot.room_code);
      if (normalized !== null) {
        patch.roomCode = normalized;
      }
    }

    if (Array.isArray(snapshot.members)) {
      patch.members = [...snapshot.members];
    }

    if (Array.isArray(snapshot.expenses)) {
      patch.expenses = [...snapshot.expenses];
    }

    const checklistMap = extractChecklistMap(snapshot);
    if (checklistMap !== null) {
      patch.checklist = checklistMap;
    }

    if (
      snapshot.stop_votes !== undefined &&
      snapshot.stop_votes !== null &&
      typeof snapshot.stop_votes === "object"
    ) {
      patch.stopVotes = { ...snapshot.stop_votes };
    }

    set(patch);
  },

  setWsConnected: (connected) => {
    set({ wsConnected: Boolean(connected) });
  },

  clearRoom: () => {
    set(createEmptyRoomData());
  },

  reset: () => {
    set(createInitialRoomState());
  },
}));
