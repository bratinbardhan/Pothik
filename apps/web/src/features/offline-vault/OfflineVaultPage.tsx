import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  BatteryCharging,
  Contrast,
  Type,
  ZapOff,
} from "lucide-react";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { triggerLightTick } from "@/design-system/haptics";
import { SectionHeader } from "@/design-system/SectionHeader";
import { StatusBadge } from "@/design-system/StatusBadge";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useRoomStore } from "@/store/useRoomStore";
import { useTripStore } from "@/store/useTripStore";
import {
  listBreadcrumbs,
  type GpsBreadcrumbRecord,
} from "@/sync/offlineStore";
import {
  evaluateDeadZoneCapsule,
  prepareDeadZoneCapsule,
  type DeadZoneCapsuleState,
} from "./capsuleManager";
import { DeadZoneCapsuleCard } from "./DeadZoneCapsuleCard";
import type { DossierBuildInput } from "./dossierBuilder";
import { EmergencySosPanel } from "./EmergencySosPanel";
import { FieldDossierCard } from "./FieldDossierCard";
import { HillPhrasebookPanel } from "./HillPhrasebookPanel";
import { HillUtilitiesPanel } from "./HillUtilitiesPanel";
import { resolveDestinationElevationM } from "./hillUtilitiesMath";
import { MicroWaypointsPanel } from "./MicroWaypointsPanel";
import { SurvivalModePanel } from "./SurvivalModePanel";
import { WellnessCareSection } from "./WellnessCareSection";

const LazyFieldDossierSheet = lazy(() => import("./FieldDossierSheet"));

function createInitialCapsuleState(
  origin: string,
  destination: string,
  roomCode: string | null
): DeadZoneCapsuleState {
  return {
    readyCount: 0,
    totalSteps: 5,
    lastCheckedAt: "",
    savedPacksCount: 0,
    savedTripAt: null,
    breadcrumbsCount: 0,
    steps: [
      {
        id: "trip_snapshot",
        stepNumber: 1,
        title: "Active Trip Saved Locally",
        detail: `${origin} to ${destination} is not saved for offline access yet.`,
        ready: false,
        actionLabel: "Open Trip Studio",
        actionRoute: "/plan",
      },
      {
        id: "corridor_map_pack",
        stepNumber: 2,
        title: "Offline Corridor Map Pack",
        detail: "Download a regional corridor pack inside Live Map for offline zooming.",
        ready: false,
        actionLabel: "Download Map Pack",
        actionRoute: "/live",
      },
      {
        id: "permits_and_crew",
        stepNumber: 3,
        title: "Permit & Crew Room Snapshot",
        detail: roomCode
          ? `Cache room ${roomCode} and verify permit checklists before departure.`
          : "Prepare your capsule or review Sikkim & Dooars permit checklists.",
        ready: false,
        actionLabel: roomCode ? "Open Crew Hub" : "Review Permits",
        actionRoute: roomCode ? "/crew" : "/permits",
      },
      {
        id: "sos_breadcrumbs",
        stepNumber: 4,
        title: "GPS Breadcrumb & Trauma Directory Armed",
        detail: "Capture a GPS fix or pin your starting hub to arm SOS coordinates.",
        ready: false,
      },
      {
        id: "field_readiness",
        stepNumber: 5,
        title: "Field Display & Trail Readiness",
        detail: "Confirm Battery-Saver Trail Mode, High-Contrast Mode, or package capsule.",
        ready: false,
      },
    ],
  };
}

export function OfflineVaultPage() {
  const origin = useTripStore((state) => state.origin);
  const destination = useTripStore((state) => state.destination);
  const days = useTripStore((state) => state.days);
  const travelers = useTripStore((state) => state.travelers);
  const budgetInr = useTripStore((state) => state.budgetInr);
  const profile = useTripStore((state) => state.profile);
  const diet = useTripStore((state) => state.diet);
  const travelMonth = useTripStore((state) => state.travelMonth);
  const departureHour = useTripStore((state) => state.departureHour);
  const activeCorridorId = useTripStore((state) => state.activeCorridorId);
  const lockedDays = useTripStore((state) => state.lockedDays);
  const constraintReport = useTripStore((state) => state.constraintReport);
  const proactiveReport = useTripStore((state) => state.proactiveReport);
  const routePlan = useTripStore((state) => state.routePlan);
  const itineraryDetails = useTripStore((state) => state.itineraryDetails);

  const isOnline = useConnectivityStore((state) => state.isOnline);
  const pendingOpsCount = useConnectivityStore((state) => state.pendingOpsCount);
  const roomCode = useRoomStore((state) => state.roomCode);

  const displayCurrency = usePreferencesStore((state) => state.displayCurrency);
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const toggleTrailMode = usePreferencesStore((state) => state.toggleTrailMode);
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const toggleHighContrast = usePreferencesStore(
    (state) => state.toggleHighContrast
  );
  const elderlyMode = usePreferencesStore((state) => state.elderlyMode);
  const toggleElderlyMode = usePreferencesStore(
    (state) => state.toggleElderlyMode
  );

  const [breadcrumbs, setBreadcrumbs] = useState<GpsBreadcrumbRecord[]>([]);
  const [dossierVerified, setDossierVerified] = useState<boolean>(false);
  const [dossierSheetMounted, setDossierSheetMounted] = useState<boolean>(false);
  const [dossierSheetOpen, setDossierSheetOpen] = useState<boolean>(false);
  const [lastExportedFilename, setLastExportedFilename] = useState<string | null>(
    null
  );
  const [isPreparing, setIsPreparing] = useState<boolean>(false);
  const [capsuleState, setCapsuleState] = useState<DeadZoneCapsuleState>(() =>
    createInitialCapsuleState(origin, destination, roomCode)
  );

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const [storedTrail, evaluated] = await Promise.all([
          listBreadcrumbs(),
          evaluateDeadZoneCapsule({
            origin,
            destination,
            roomCode,
            trailMode,
            highContrast,
            dossierVerified,
          }),
        ]);
        if (!active) {
          return;
        }
        setBreadcrumbs(storedTrail);
        setCapsuleState(evaluated);
      } catch {
        // Silent fallback keeps offline route rendering resilient in restricted storage modes.
      }
    })();

    return () => {
      active = false;
    };
  }, [origin, destination, roomCode, trailMode, highContrast, dossierVerified]);

  const handleBreadcrumbsChange = (next: GpsBreadcrumbRecord[]): void => {
    setBreadcrumbs(next);
    void evaluateDeadZoneCapsule({
      origin,
      destination,
      roomCode,
      trailMode,
      highContrast,
      dossierVerified,
    })
      .then((evaluated) => {
        setCapsuleState(evaluated);
      })
      .catch(() => {});
  };

  const handlePrepareCapsule = async (): Promise<void> => {
    if (isPreparing) {
      return;
    }
    setIsPreparing(true);
    try {
      const roomState = useRoomStore.getState();
      const updated = await prepareDeadZoneCapsule({
        trip: {
          origin,
          destination,
          days,
          travelers,
          budgetInr,
          profile,
          diet,
          travelMonth,
          departureHour,
          activeCorridorId,
          lockedDays: [...lockedDays],
          constraintReport,
          proactiveReport,
          routePlan,
          itineraryDetails,
        },
        roomCode,
        roomSnapshot: roomCode
          ? {
              room_code: roomCode,
              origin,
              destination,
              days,
              members: roomState.members,
              expenses: roomState.expenses,
              checklist_state: roomState.checklist,
              stop_votes: roomState.stopVotes,
            }
          : null,
        currentBreadcrumbsCount: breadcrumbs.length,
      });
      const latestTrail = await listBreadcrumbs();
      setDossierVerified(true);
      setBreadcrumbs(latestTrail);
      setCapsuleState(updated);
    } finally {
      setIsPreparing(false);
    }
  };

  const dossierBuildInput = useMemo<Omit<DossierBuildInput, "options">>(
    () => ({
      origin,
      destination,
      corridorId: activeCorridorId,
      days,
      travelers,
      budgetInr,
      profile,
      travelMonth,
      departureHour,
      roomCode,
      constraintReport,
      proactiveReport,
      routePlan,
      itineraryDetails,
    }),
    [
      origin,
      destination,
      activeCorridorId,
      days,
      travelers,
      budgetInr,
      profile,
      travelMonth,
      departureHour,
      roomCode,
      constraintReport,
      proactiveReport,
      routePlan,
      itineraryDetails,
    ]
  );

  const handleOpenDossierSheet = (): void => {
    setDossierSheetMounted(true);
    setDossierSheetOpen(true);
  };

  const markDossierReadiness = (): void => {
    setDossierVerified(true);
    void evaluateDeadZoneCapsule({
      origin,
      destination,
      roomCode,
      trailMode,
      highContrast,
      dossierVerified: true,
    })
      .then((evaluated) => {
        setCapsuleState(evaluated);
      })
      .catch(() => {});
  };

  const handleDossierExported = (filename: string): void => {
    setLastExportedFilename(filename);
    markDossierReadiness();
  };

  const handlePrintOffline = (): void => {
    markDossierReadiness();
    if (typeof window !== "undefined" && typeof window.print === "function") {
      try {
        window.print();
      } catch {
        // Ignore restricted WebView print errors gracefully.
      }
    }
  };

  const handleToggleTrailMode = (): void => {
    void triggerLightTick();
    toggleTrailMode();
  };

  const handleToggleHighContrast = (): void => {
    void triggerLightTick();
    toggleHighContrast();
  };

  const handleToggleElderlyMode = (): void => {
    void triggerLightTick();
    toggleElderlyMode();
  };

  const maxAltitudeM = useMemo(
    () => resolveDestinationElevationM(destination),
    [destination]
  );

  const controlsInsetClass = highContrast
    ? "rounded-xl border border-[#132625] bg-[#FFFFFF]"
    : "rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]/65";

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-5xl flex-col gap-6 overflow-x-clip">
      <SectionHeader
        as="h1"
        eyebrow="Offline Vault"
        title="Dead-Zone Capsule & Hill Utilities"
        subtitle="Prepare offline trip data, track rolling GPS coordinates, and access regional emergency contacts without mobile signal."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {pendingOpsCount > 0 ? (
              <StatusBadge tone="advisory" mono size="md">
                {`${pendingOpsCount} queued`}
              </StatusBadge>
            ) : null}
            <StatusBadge tone={isOnline ? "verified" : "advisory"} size="md">
              {isOnline ? "Online" : "Offline Mode"}
            </StatusBadge>
          </div>
        }
      />

      <DeadZoneCapsuleCard
        state={capsuleState}
        isPreparing={isPreparing}
        onPrepareCapsule={handlePrepareCapsule}
      />

      <SurvivalModePanel breadcrumbs={breadcrumbs} />

      <EmergencySosPanel
        breadcrumbs={breadcrumbs}
        onBreadcrumbsChange={handleBreadcrumbsChange}
      />

      <EditorialCard
        tone={trailMode || highContrast || elderlyMode ? "muga" : "canvas"}
        padding="md"
        aria-label="Field display and battery controls"
        className={
          highContrast
            ? "space-y-4 border-[#132625] bg-[#FFFFFF] shadow-none print-hidden"
            : "space-y-4 print-hidden"
        }
      >
        <div className="space-y-1">
          <p className="font-mono text-xs uppercase tracking-wider text-[#3B5250]">
            Display & Power
          </p>
          <h2 className="font-display text-lg font-semibold text-[#132625]">
            Field Display & Battery Controls
          </h2>
          <p className="text-xs leading-relaxed text-[#3B5250]">
            Tune screen contrast and pause heavy terrain visuals to stay legible
            in mountain glare and stretch battery charge on long ridges.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div
            className={`flex min-w-0 flex-col justify-between gap-3 p-3.5 ${controlsInsetClass}`}
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-semibold text-[#132625]">
                  Battery-Saver Trail Mode
                </h3>
                <StatusBadge
                  tone={trailMode ? "advisory" : "neutral"}
                  size="sm"
                >
                  {trailMode ? "Active" : "Off"}
                </StatusBadge>
              </div>
              <p className="text-xs leading-relaxed text-[#3B5250]">
                Pauses 3D terrain effects and visual transitions to stretch
                battery life on climbs and low-signal stretches.
              </p>
            </div>
            <div>
              <ActionButton
                data-testid="vault-trail-mode-toggle"
                variant={trailMode ? "primary" : "secondary"}
                aria-pressed={trailMode}
                onClick={handleToggleTrailMode}
                leftIcon={
                  trailMode ? (
                    <ZapOff className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <BatteryCharging className="h-4 w-4" strokeWidth={1.75} />
                  )
                }
              >
                {trailMode ? "Disable Trail Mode" : "Enable Trail Mode"}
              </ActionButton>
            </div>
          </div>

          <div
            className={`flex min-w-0 flex-col justify-between gap-3 p-3.5 ${controlsInsetClass}`}
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-semibold text-[#132625]">
                  High-Contrast Sunlight Mode
                </h3>
                <StatusBadge
                  tone={highContrast ? "verified" : "neutral"}
                  size="sm"
                >
                  {highContrast ? "Active" : "Off"}
                </StatusBadge>
              </div>
              <p className="text-xs leading-relaxed text-[#3B5250]">
                Sharpens surface contrast and ink hierarchy for direct outdoor
                glare across passes and viewpoints.
              </p>
            </div>
            <div>
              <ActionButton
                data-testid="vault-high-contrast-toggle"
                variant={highContrast ? "primary" : "secondary"}
                aria-pressed={highContrast}
                onClick={handleToggleHighContrast}
                leftIcon={<Contrast className="h-4 w-4" strokeWidth={1.75} />}
              >
                {highContrast
                  ? "Disable High Contrast"
                  : "Enable High Contrast"}
              </ActionButton>
            </div>
          </div>

          <div
            className={`flex min-w-0 flex-col justify-between gap-3 p-3.5 ${controlsInsetClass}`}
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-semibold text-[#132625]">
                  Elderly / Large-Text Mode
                </h3>
                <StatusBadge
                  tone={elderlyMode ? "verified" : "neutral"}
                  size="sm"
                >
                  {elderlyMode ? "Active" : "Off"}
                </StatusBadge>
              </div>
              <p className="text-xs leading-relaxed text-[#3B5250]">
                Enlarges text and relaxes line spacing for seniors and easier
                reading during bumpy hill drives.
              </p>
            </div>
            <div>
              <ActionButton
                data-testid="vault-elderly-mode-toggle"
                variant={elderlyMode ? "primary" : "secondary"}
                aria-pressed={elderlyMode}
                onClick={handleToggleElderlyMode}
                leftIcon={<Type className="h-4 w-4" strokeWidth={1.75} />}
              >
                {elderlyMode ? "Disable Large Text" : "Enable Large Text"}
              </ActionButton>
            </div>
          </div>
        </div>
      </EditorialCard>

      <FieldDossierCard
        buildInput={dossierBuildInput}
        lastExportedFilename={lastExportedFilename}
        onOpenSheet={handleOpenDossierSheet}
        onPrintOffline={handlePrintOffline}
      />

      <HillPhrasebookPanel />

      <HillUtilitiesPanel />

      <WellnessCareSection
        destination={destination}
        maxAltitudeM={maxAltitudeM}
        travelerProfile={profile}
      />

      <MicroWaypointsPanel />

      {dossierSheetMounted ? (
        <Suspense fallback={null}>
          <LazyFieldDossierSheet
            open={dossierSheetOpen}
            onOpenChange={setDossierSheetOpen}
            buildInput={dossierBuildInput}
            displayCurrency={displayCurrency}
            isOnline={isOnline}
            onDossierExported={handleDossierExported}
            onTriggerPrintFallback={handlePrintOffline}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
