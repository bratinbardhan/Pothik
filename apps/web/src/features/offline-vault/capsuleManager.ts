import type {
  ConstraintReport,
  DietPreference,
  ItineraryDetailsResponse,
  ProactiveCheckResponse,
  RoutePlanResponse,
  TravelerProfile,
  TripRoomSnapshot,
} from "@/api/types";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { listSavedCorridorPacks } from "@/sync/corridorPackManager";
import {
  listBreadcrumbs,
  loadCachedRoom,
  loadTripState,
  saveCachedRoom,
  saveTripState,
} from "@/sync/offlineStore";
import { resolveOriginHubReference } from "./emergencyDirectory";
import { recordManualHubBreadcrumb } from "./gpsTracker";

export type CapsuleStepId =
  | "trip_snapshot"
  | "corridor_map_pack"
  | "permits_and_crew"
  | "sos_breadcrumbs"
  | "field_readiness";

export interface CapsuleStepStatus {
  readonly id: CapsuleStepId;
  readonly stepNumber: number;
  readonly title: string;
  readonly detail: string;
  readonly ready: boolean;
  readonly actionLabel?: string;
  readonly actionRoute?: "/plan" | "/live" | "/crew" | "/permits";
}

export interface DeadZoneCapsuleState {
  readonly steps: CapsuleStepStatus[];
  readonly readyCount: number;
  readonly totalSteps: 5;
  readonly lastCheckedAt: string;
  readonly savedPacksCount: number;
  readonly savedTripAt: string | null;
  readonly breadcrumbsCount: number;
}

export interface CapsuleEvaluationContext {
  origin: string;
  destination: string;
  roomCode: string | null;
  trailMode: boolean;
  highContrast: boolean;
  dossierVerified?: boolean;
}

export interface TripStoreSnapshot {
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
}

export interface PrepareCapsuleInput {
  trip: TripStoreSnapshot;
  roomCode: string | null;
  roomSnapshot?: Partial<TripRoomSnapshot> | null;
  currentBreadcrumbsCount: number;
}

export async function evaluateDeadZoneCapsule(
  context: CapsuleEvaluationContext
): Promise<DeadZoneCapsuleState> {
  const [savedTrip, cachedRoom, breadcrumbs] = await Promise.all([
    loadTripState("active"),
    context.roomCode ? loadCachedRoom(context.roomCode) : Promise.resolve(null),
    listBreadcrumbs(),
  ]);

  const savedPacks = listSavedCorridorPacks();
  const savedPacksCount = savedPacks.length;
  const breadcrumbsCount = breadcrumbs.length;

  const tripReady = Boolean(savedTrip);
  const mapPackReady = savedPacksCount > 0;
  const permitsAndCrewReady = context.roomCode
    ? Boolean(cachedRoom)
    : tripReady;
  const sosReady = breadcrumbsCount > 0;
  const fieldReady = Boolean(
    context.trailMode || context.highContrast || context.dossierVerified
  );

  const steps: CapsuleStepStatus[] = [
    {
      id: "trip_snapshot",
      stepNumber: 1,
      title: "Active Trip Saved Locally",
      detail: tripReady
        ? `${savedTrip?.origin ?? context.origin} to ${savedTrip?.destination ?? context.destination} stored on this device.`
        : "Save your active itinerary and schedule before leaving town coverage.",
      ready: tripReady,
      ...(tripReady
        ? {}
        : { actionLabel: "Open Trip Studio", actionRoute: "/plan" as const }),
    },
    {
      id: "corridor_map_pack",
      stepNumber: 2,
      title: "Offline Corridor Map Pack",
      detail: mapPackReady
        ? `${savedPacksCount} ${savedPacksCount === 1 ? "map pack" : "map packs"} saved for zero-signal navigation.`
        : "Download a regional corridor pack inside Live Map for offline zooming.",
      ready: mapPackReady,
      ...(mapPackReady
        ? {}
        : { actionLabel: "Download Map Pack", actionRoute: "/live" as const }),
    },
    {
      id: "permits_and_crew",
      stepNumber: 3,
      title: "Permit & Crew Room Snapshot",
      detail: context.roomCode
        ? permitsAndCrewReady
          ? `Crew room ${context.roomCode} snapshot cached for offline access.`
          : `Cache room ${context.roomCode} and verify permit checklists before departure.`
        : permitsAndCrewReady
          ? "Solo corridor and permit baseline ready for checkpost checks."
          : "Prepare your capsule or review Sikkim & Dooars permit checklists.",
      ready: permitsAndCrewReady,
      ...(permitsAndCrewReady
        ? {}
        : {
            actionLabel: context.roomCode ? "Open Crew Hub" : "Review Permits",
            actionRoute: context.roomCode ? ("/crew" as const) : ("/permits" as const),
          }),
    },
    {
      id: "sos_breadcrumbs",
      stepNumber: 4,
      title: "GPS Breadcrumb & Trauma Directory Armed",
      detail: sosReady
        ? `${breadcrumbsCount} / 50 location ${breadcrumbsCount === 1 ? "point" : "points"} recorded with 112 and hospital lookup ready.`
        : "Capture a GPS fix or pin your starting hub to arm SOS coordinates.",
      ready: sosReady,
    },
    {
      id: "field_readiness",
      stepNumber: 5,
      title: "Field Display & Trail Readiness",
      detail: fieldReady
        ? "Offline display preferences and pre-departure verification confirmed."
        : "Confirm Battery-Saver Trail Mode, High-Contrast Mode, or package capsule.",
      ready: fieldReady,
    },
  ];

  const readyCount = steps.filter((step) => step.ready).length;
  useConnectivityStore.getState().setCapsuleReadySteps(readyCount);

  return {
    steps,
    readyCount,
    totalSteps: 5,
    lastCheckedAt: new Date().toISOString(),
    savedPacksCount,
    savedTripAt: savedTrip?.updatedAt ?? null,
    breadcrumbsCount,
  };
}

export async function prepareDeadZoneCapsule(
  input: PrepareCapsuleInput
): Promise<DeadZoneCapsuleState> {
  await saveTripState({
    origin: input.trip.origin,
    destination: input.trip.destination,
    days: input.trip.days,
    travelers: input.trip.travelers,
    budgetInr: input.trip.budgetInr,
    profile: input.trip.profile,
    diet: input.trip.diet,
    travelMonth: input.trip.travelMonth,
    departureHour: input.trip.departureHour,
    activeCorridorId: input.trip.activeCorridorId,
    lockedDays: [...input.trip.lockedDays],
    constraintReport: input.trip.constraintReport,
    proactiveReport: input.trip.proactiveReport,
    routePlan: input.trip.routePlan,
    itineraryDetails: input.trip.itineraryDetails ?? null,
  });

  if (input.roomCode && input.roomCode.trim().length > 0) {
    const cleanCode = input.roomCode.trim().toUpperCase();
    const partial = input.roomSnapshot ?? {};
    const normalizedSnapshot: TripRoomSnapshot = {
      room_code: cleanCode,
      origin: partial.origin ?? input.trip.origin,
      destination: partial.destination ?? input.trip.destination,
      days: partial.days ?? input.trip.days,
      members: Array.isArray(partial.members) ? partial.members : [],
      expenses: Array.isArray(partial.expenses) ? partial.expenses : [],
      checklist_state:
        partial.checklist_state && typeof partial.checklist_state === "object"
          ? { ...partial.checklist_state }
          : {},
      stop_votes:
        partial.stop_votes && typeof partial.stop_votes === "object"
          ? { ...partial.stop_votes }
          : {},
    };
    await saveCachedRoom(cleanCode, normalizedSnapshot);
  }

  const existingBreadcrumbs = await listBreadcrumbs();
  if (existingBreadcrumbs.length === 0 && input.currentBreadcrumbsCount === 0) {
    const hub = resolveOriginHubReference(input.trip.origin);
    await recordManualHubBreadcrumb(
      hub.label,
      hub.lat,
      hub.lng,
      hub.elevationM
    );
  }

  const prefs = usePreferencesStore.getState();
  return evaluateDeadZoneCapsule({
    origin: input.trip.origin,
    destination: input.trip.destination,
    roomCode: input.roomCode,
    trailMode: prefs.trailMode,
    highContrast: prefs.highContrast,
    dossierVerified: true,
  });
}
