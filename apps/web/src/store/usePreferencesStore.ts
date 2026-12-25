import { create } from "zustand";
import type { DisplayCurrency } from "@/api/types";
import { isDisplayCurrency } from "@/utils/money";

export const PREFERENCES_STORAGE_KEY = "pothik_v3_preferences";

export interface PreferencesState {
  displayCurrency: DisplayCurrency;
  highContrast: boolean;
  reduceMotion: boolean;
  trailMode: boolean;
  elderlyMode: boolean;
  voiceNarration: boolean;
}

export interface PreferencesActions {
  setDisplayCurrency: (currency: DisplayCurrency) => void;
  setHighContrast: (enabled: boolean) => void;
  toggleHighContrast: () => void;
  setReduceMotion: (enabled: boolean) => void;
  toggleReduceMotion: () => void;
  setTrailMode: (enabled: boolean) => void;
  toggleTrailMode: () => void;
  setElderlyMode: (enabled: boolean) => void;
  toggleElderlyMode: () => void;
  setVoiceNarration: (enabled: boolean) => void;
  hydratePreferencesFromStorage: () => void;
  reset: () => void;
}

export type PreferencesStore = PreferencesState & PreferencesActions;

const DEFAULT_PREFERENCES: PreferencesState = {
  displayCurrency: "INR",
  highContrast: false,
  reduceMotion: false,
  trailMode: false,
  elderlyMode: false,
  voiceNarration: false,
};

export function syncPreferencesToDom(
  prefs: Pick<
    PreferencesState,
    "highContrast" | "trailMode" | "elderlyMode" | "reduceMotion"
  >
): void {
  if (typeof document === "undefined" || !document.documentElement) {
    return;
  }
  const dataset = document.documentElement.dataset;
  if (prefs.highContrast) {
    dataset.highContrast = "true";
  } else {
    delete dataset.highContrast;
  }

  if (prefs.trailMode) {
    dataset.trailMode = "true";
  } else {
    delete dataset.trailMode;
  }

  if (prefs.elderlyMode) {
    dataset.elderlyMode = "true";
  } else {
    delete dataset.elderlyMode;
  }

  if (prefs.reduceMotion) {
    dataset.reduceMotion = "true";
  } else {
    delete dataset.reduceMotion;
  }
}

function readStoredPreferences(): Partial<PreferencesState> {
  if (typeof window === "undefined") {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== "object") {
      return {};
    }
    const record = parsed as Record<string, unknown>;
    const hydrated: Partial<PreferencesState> = {};

    if (isDisplayCurrency(record.displayCurrency)) {
      hydrated.displayCurrency = record.displayCurrency;
    }
    if (typeof record.highContrast === "boolean") {
      hydrated.highContrast = record.highContrast;
    }
    if (typeof record.reduceMotion === "boolean") {
      hydrated.reduceMotion = record.reduceMotion;
    }
    if (typeof record.trailMode === "boolean") {
      hydrated.trailMode = record.trailMode;
    }
    if (typeof record.elderlyMode === "boolean") {
      hydrated.elderlyMode = record.elderlyMode;
    }
    if (typeof record.voiceNarration === "boolean") {
      hydrated.voiceNarration = record.voiceNarration;
    }

    return hydrated;
  } catch {
    return {};
  }
}

function writeStoredPreferences(state: PreferencesState): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    const safePayload: PreferencesState = {
      displayCurrency: state.displayCurrency,
      highContrast: state.highContrast,
      reduceMotion: state.reduceMotion,
      trailMode: state.trailMode,
      elderlyMode: state.elderlyMode,
      voiceNarration: state.voiceNarration,
    };
    window.localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify(safePayload)
    );
  } catch {
    // Ignore storage failures in private browsing or restricted WebViews.
  }
}

function clearStoredPreferences(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.removeItem(PREFERENCES_STORAGE_KEY);
  } catch {
    // Ignore storage failures in private browsing or restricted WebViews.
  }
}

function snapshotPreferences(state: PreferencesStore): PreferencesState {
  return {
    displayCurrency: state.displayCurrency,
    highContrast: state.highContrast,
    reduceMotion: state.reduceMotion,
    trailMode: state.trailMode,
    elderlyMode: state.elderlyMode,
    voiceNarration: state.voiceNarration,
  };
}

export const usePreferencesStore = create<PreferencesStore>()((set, get) => {
  const applyUpdate = (patch: Partial<PreferencesState>): void => {
    const next: PreferencesState = {
      ...snapshotPreferences(get()),
      ...patch,
    };
    set(next);
    syncPreferencesToDom(next);
    writeStoredPreferences(next);
  };

  return {
    ...DEFAULT_PREFERENCES,

    setDisplayCurrency: (currency) => {
      if (!isDisplayCurrency(currency)) {
        return;
      }
      applyUpdate({ displayCurrency: currency });
    },

    setHighContrast: (enabled) => {
      applyUpdate({ highContrast: Boolean(enabled) });
    },

    toggleHighContrast: () => {
      applyUpdate({ highContrast: !get().highContrast });
    },

    setReduceMotion: (enabled) => {
      applyUpdate({ reduceMotion: Boolean(enabled) });
    },

    toggleReduceMotion: () => {
      applyUpdate({ reduceMotion: !get().reduceMotion });
    },

    setTrailMode: (enabled) => {
      applyUpdate({ trailMode: Boolean(enabled) });
    },

    toggleTrailMode: () => {
      applyUpdate({ trailMode: !get().trailMode });
    },

    setElderlyMode: (enabled) => {
      applyUpdate({ elderlyMode: Boolean(enabled) });
    },

    toggleElderlyMode: () => {
      applyUpdate({ elderlyMode: !get().elderlyMode });
    },

    setVoiceNarration: (enabled) => {
      applyUpdate({ voiceNarration: Boolean(enabled) });
    },

    hydratePreferencesFromStorage: () => {
      const next: PreferencesState = {
        ...DEFAULT_PREFERENCES,
        ...readStoredPreferences(),
      };
      set(next);
      syncPreferencesToDom(next);
    },

    reset: () => {
      const resetState: PreferencesState = { ...DEFAULT_PREFERENCES };
      set(resetState);
      syncPreferencesToDom(resetState);
      clearStoredPreferences();
    },
  };
});
