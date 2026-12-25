import { create } from "zustand";
import { clampBoundedInt } from "@/utils/urlSync";

export const CAPSULE_TOTAL_STEPS = 5;

export interface ConnectivityState {
  isOnline: boolean;
  pendingOpsCount: number;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  lastSyncError: string | null;
  capsuleReadySteps: number;
}

export interface ConnectivityActions {
  setOnline: (online: boolean) => void;
  setPendingOpsCount: (count: number) => void;
  setSyncStatus: (syncing: boolean, error?: string | null) => void;
  markSynced: (isoTimestamp?: string) => void;
  setCapsuleReadySteps: (steps: number) => void;
  reset: () => void;
}

export type ConnectivityStore = ConnectivityState & ConnectivityActions;

function readInitialOnlineStatus(): boolean {
  if (typeof navigator !== "undefined" && typeof navigator.onLine === "boolean") {
    return navigator.onLine;
  }
  return true;
}

function createInitialConnectivityState(): ConnectivityState {
  return {
    isOnline: readInitialOnlineStatus(),
    pendingOpsCount: 0,
    isSyncing: false,
    lastSyncedAt: null,
    lastSyncError: null,
    capsuleReadySteps: 0,
  };
}

export const useConnectivityStore = create<ConnectivityStore>()((set) => ({
  ...createInitialConnectivityState(),

  setOnline: (online) => {
    set({ isOnline: Boolean(online) });
  },

  setPendingOpsCount: (count) => {
    const safeCount = Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0;
    set({ pendingOpsCount: safeCount });
  },

  setSyncStatus: (syncing, error = null) => {
    set({
      isSyncing: Boolean(syncing),
      lastSyncError: error ?? null,
    });
  },

  markSynced: (isoTimestamp) => {
    set({
      isSyncing: false,
      lastSyncError: null,
      lastSyncedAt: isoTimestamp ?? new Date().toISOString(),
    });
  },

  setCapsuleReadySteps: (steps) => {
    const safeSteps = Number.isFinite(steps)
      ? clampBoundedInt(steps, 0, CAPSULE_TOTAL_STEPS)
      : 0;
    set({ capsuleReadySteps: safeSteps });
  },

  reset: () => {
    set(createInitialConnectivityState());
  },
}));
