import { create } from "zustand";
import type {
  ConstraintReport,
  DietPreference,
  ItineraryDetailsResponse,
  ProactiveCheckResponse,
  RoutePlanResponse,
  TravelerProfile,
} from "@/api/types";
import {
  buildPlanSearchParams,
  clampBoundedInt,
  DEFAULT_PLAN_URL_PARAMS,
  normalizeDepartureHour,
  normalizeTravelerProfile,
  parsePlanSearchParams,
  PLAN_URL_BOUNDS,
  type PlanUrlParams,
} from "@/utils/urlSync";

const VALID_DIET_PREFERENCES: readonly DietPreference[] = [
  "Any",
  "Veg",
  "Non-Veg",
  "Regional",
] as const;

export interface TripState {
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
  itineraryDetails: ItineraryDetailsResponse | null;
  isPlanning: boolean;
  lastError: string | null;
  lastUpdatedAt: string | null;
}

export interface TripActions {
  setTripParams: (
    partial: Partial<PlanUrlParams & { diet: DietPreference }>
  ) => void;
  hydrateFromUrlSearch: (search: string | URLSearchParams) => void;
  toUrlSearch: () => string;
  toggleLockedDay: (dayNumber: number) => void;
  setActiveCorridorId: (corridorId: string | null) => void;
  setConstraintReport: (report: ConstraintReport | null) => void;
  setProactiveReport: (report: ProactiveCheckResponse | null) => void;
  setRoutePlan: (plan: RoutePlanResponse | null) => void;
  setItineraryDetails: (details: ItineraryDetailsResponse | null) => void;
  setPlanningStatus: (isPlanning: boolean, error?: string | null) => void;
  reset: () => void;
}

export type TripStore = TripState & TripActions;

function createInitialTripState(): TripState {
  return {
    origin: DEFAULT_PLAN_URL_PARAMS.origin,
    destination: DEFAULT_PLAN_URL_PARAMS.destination,
    days: DEFAULT_PLAN_URL_PARAMS.days,
    travelers: DEFAULT_PLAN_URL_PARAMS.travelers,
    budgetInr: DEFAULT_PLAN_URL_PARAMS.budgetInr,
    profile: DEFAULT_PLAN_URL_PARAMS.profile,
    diet: "Any",
    travelMonth: DEFAULT_PLAN_URL_PARAMS.travelMonth,
    departureHour: DEFAULT_PLAN_URL_PARAMS.departureHour,
    activeCorridorId: null,
    lockedDays: [],
    constraintReport: null,
    proactiveReport: null,
    routePlan: null,
    itineraryDetails: null,
    isPlanning: false,
    lastError: null,
    lastUpdatedAt: null,
  };
}

function sanitizePlaceInput(value: string | undefined): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim().replace(/\s+/g, " ");
  return trimmed.length > 0 ? trimmed.slice(0, 80) : null;
}

function applyTripPatch(
  current: TripState,
  partial: Partial<PlanUrlParams & { diet: DietPreference }>
): Partial<TripState> {
  const patch: Partial<TripState> = {};

  const origin = sanitizePlaceInput(partial.origin);
  if (origin !== null) {
    patch.origin = origin;
  }

  const destination = sanitizePlaceInput(partial.destination);
  if (destination !== null) {
    patch.destination = destination;
  }

  if (typeof partial.days === "number" && Number.isFinite(partial.days)) {
    patch.days = clampBoundedInt(
      partial.days,
      PLAN_URL_BOUNDS.daysMin,
      PLAN_URL_BOUNDS.daysMax
    );
  }

  if (
    typeof partial.travelers === "number" &&
    Number.isFinite(partial.travelers)
  ) {
    patch.travelers = clampBoundedInt(
      partial.travelers,
      PLAN_URL_BOUNDS.travelersMin,
      PLAN_URL_BOUNDS.travelersMax
    );
  }

  if (
    typeof partial.budgetInr === "number" &&
    Number.isFinite(partial.budgetInr)
  ) {
    patch.budgetInr = clampBoundedInt(
      partial.budgetInr,
      PLAN_URL_BOUNDS.budgetMin,
      PLAN_URL_BOUNDS.budgetMax
    );
  }

  const profile = normalizeTravelerProfile(partial.profile);
  if (profile !== null) {
    patch.profile = profile;
  }

  if (
    partial.diet !== undefined &&
    VALID_DIET_PREFERENCES.includes(partial.diet)
  ) {
    patch.diet = partial.diet;
  }

  if (
    typeof partial.travelMonth === "number" &&
    Number.isFinite(partial.travelMonth)
  ) {
    patch.travelMonth = clampBoundedInt(
      partial.travelMonth,
      PLAN_URL_BOUNDS.monthMin,
      PLAN_URL_BOUNDS.monthMax
    );
  }

  const departureHour = normalizeDepartureHour(partial.departureHour);
  if (departureHour !== null) {
    patch.departureHour = departureHour;
  }

  if (Object.keys(patch).length > 0 && current.lastUpdatedAt !== undefined) {
    patch.lastUpdatedAt = new Date().toISOString();
  }

  return patch;
}

export const useTripStore = create<TripStore>()((set, get) => ({
  ...createInitialTripState(),

  setTripParams: (partial) => {
    set((state) => applyTripPatch(state, partial));
  },

  hydrateFromUrlSearch: (search) => {
    const parsed = parsePlanSearchParams(search);
    set((state) =>
      applyTripPatch(state, {
        origin: parsed.origin,
        destination: parsed.destination,
        days: parsed.days,
        travelers: parsed.travelers,
        budgetInr: parsed.budgetInr,
        profile: parsed.profile,
        travelMonth: parsed.travelMonth,
        departureHour: parsed.departureHour,
      })
    );
  },

  toUrlSearch: () => {
    const state = get();
    return buildPlanSearchParams({
      origin: state.origin,
      destination: state.destination,
      days: state.days,
      travelers: state.travelers,
      budgetInr: state.budgetInr,
      profile: state.profile,
      travelMonth: state.travelMonth,
      departureHour: state.departureHour,
    });
  },

  toggleLockedDay: (dayNumber) => {
    if (!Number.isFinite(dayNumber)) {
      return;
    }
    const day = Math.round(dayNumber);
    if (day < 1) {
      return;
    }
    set((state) => {
      const exists = state.lockedDays.includes(day);
      const next = exists
        ? state.lockedDays.filter((item) => item !== day)
        : [...state.lockedDays, day].sort((a, b) => a - b);
      return {
        lockedDays: next,
        lastUpdatedAt: new Date().toISOString(),
      };
    });
  },

  setActiveCorridorId: (corridorId) => {
    set({
      activeCorridorId: corridorId,
      lastUpdatedAt: new Date().toISOString(),
    });
  },

  setConstraintReport: (report) => {
    set({
      constraintReport: report,
      lastUpdatedAt: new Date().toISOString(),
    });
  },

  setProactiveReport: (report) => {
    set({
      proactiveReport: report,
      lastUpdatedAt: new Date().toISOString(),
    });
  },

  setRoutePlan: (plan) => {
    set({
      routePlan: plan,
      lastUpdatedAt: new Date().toISOString(),
    });
  },

  setItineraryDetails: (details) => {
    set({
      itineraryDetails: details,
      lastUpdatedAt: new Date().toISOString(),
    });
  },

  setPlanningStatus: (isPlanning, error = null) => {
    set({
      isPlanning,
      lastError: error ?? null,
    });
  },

  reset: () => {
    set(createInitialTripState());
  },
}));
