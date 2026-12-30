import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  MapPin,
  Minus,
  Mountain,
  Plus,
  Repeat,
  ShieldAlert,
  ShieldCheck,
  Users,
  XCircle,
} from "lucide-react";
import { isApiClientError, pothikApi } from "@/api/client";
import type {
  NationalityType,
  PermitEvaluationResponse,
  PermitStatusLevel,
  WeekdayName,
} from "@/api/types";
import {
  EditorialSpotlightCard,
  type EditorialSpotlightTone,
} from "@/components/crafted/EditorialSpotlightCard";
import { ActionButton } from "@/design-system/ActionButton";
import { triggerLightTick, triggerSuccessPulse } from "@/design-system/haptics";
import { MonoMetric } from "@/design-system/MonoMetric";
import { SectionHeader } from "@/design-system/SectionHeader";
import { StatusBadge, type StatusBadgeTone } from "@/design-system/StatusBadge";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useRoomStore } from "@/store/useRoomStore";
import { useTripStore } from "@/store/useTripStore";
import { cn } from "@/utils/cn";
import { formatDisplayMoney } from "@/utils/money";
import {
  evaluatePermitFallback,
  LEAD_TIME_OPTIONS,
  MONTH_OPTIONS,
  NATIONALITY_OPTIONS,
  PERMIT_QUICK_ZONES,
  WEEKDAY_OPTIONS,
} from "./permitFallback";

const STATUS_META: Record<
  PermitStatusLevel,
  { readonly label: string; readonly tone: StatusBadgeTone }
> = {
  no_permit: { label: "No Permit Needed", tone: "verified" },
  permit_required: { label: "Permit Required", tone: "advisory" },
  restricted_entry: { label: "Entry Restricted", tone: "alert" },
  closed_season: { label: "Closed Season", tone: "alert" },
};

const WEEKDAY_FULL_MAP: Record<WeekdayName, string> = {
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
  Sat: "Saturday",
  Sun: "Sunday",
};

interface ZoneReferenceMeta {
  readonly elevationLabel: string;
  readonly cutoffIst: string;
  readonly checkpointHub: string;
  readonly monsoonWindow: string | null;
  readonly monsoonClosedMonths: readonly number[];
  readonly highAltitudeSnowMonths: readonly number[];
  readonly handoffGates: readonly ("rangpo" | "melli")[];
}

const ZONE_REFERENCE_META: Readonly<Record<string, ZoneReferenceMeta>> = {
  nathula_pass: {
    elevationLabel: "4,310m",
    cutoffIst: "15:00 IST",
    checkpointHub: "Rangpo Checkpost",
    monsoonWindow: null,
    monsoonClosedMonths: [],
    highAltitudeSnowMonths: [12, 1, 2, 3],
    handoffGates: ["rangpo"],
  },
  tsomgo_lake: {
    elevationLabel: "3,753m",
    cutoffIst: "15:00 IST",
    checkpointHub: "Rangpo Checkpost",
    monsoonWindow: null,
    monsoonClosedMonths: [],
    highAltitudeSnowMonths: [12, 1, 2, 3],
    handoffGates: ["rangpo"],
  },
  lachen_gurudongmar: {
    elevationLabel: "5,430m",
    cutoffIst: "15:00 IST",
    checkpointHub: "Chungthang Checkpost",
    monsoonWindow: null,
    monsoonClosedMonths: [],
    highAltitudeSnowMonths: [12, 1, 2, 3],
    handoffGates: ["rangpo"],
  },
  lachung_yumthang: {
    elevationLabel: "3,564m",
    cutoffIst: "15:00 IST",
    checkpointHub: "Chungthang Checkpost",
    monsoonWindow: null,
    monsoonClosedMonths: [],
    highAltitudeSnowMonths: [12, 1, 2, 3],
    handoffGates: ["rangpo"],
  },
  sandakphu_singalila: {
    elevationLabel: "3,636m",
    cutoffIst: "16:00 IST",
    checkpointHub: "Manebhanjan Forest Gate",
    monsoonWindow: "Jun 16 - Sep 15",
    monsoonClosedMonths: [6, 7, 8, 9],
    highAltitudeSnowMonths: [12, 1, 2],
    handoffGates: [],
  },
  gorumara_dooars: {
    elevationLabel: "105m",
    cutoffIst: "15:30 IST",
    checkpointHub: "Lataguri Forest Counter",
    monsoonWindow: "Jun 16 - Sep 15",
    monsoonClosedMonths: [6, 7, 8, 9],
    highAltitudeSnowMonths: [],
    handoffGates: [],
  },
  jaldapara_dooars: {
    elevationLabel: "100m",
    cutoffIst: "15:30 IST",
    checkpointHub: "Madarihat Range Counter",
    monsoonWindow: "Jun 16 - Sep 15",
    monsoonClosedMonths: [6, 7, 8, 9],
    highAltitudeSnowMonths: [],
    handoffGates: [],
  },
  gangtok_pelling_general: {
    elevationLabel: "1,650m",
    cutoffIst: "19:00 IST",
    checkpointHub: "Rangpo / Melli Checkpost",
    monsoonWindow: null,
    monsoonClosedMonths: [],
    highAltitudeSnowMonths: [],
    handoffGates: ["rangpo", "melli"],
  },
};

const WB_TOWN_ELEVATIONS: ReadonlyArray<{
  readonly match: string;
  readonly elevation: string;
}> = [
  { match: "rishyap", elevation: "2,591m" },
  { match: "lava", elevation: "2,190m" },
  { match: "darjeeling", elevation: "2,042m" },
  { match: "ghoom", elevation: "2,258m" },
  { match: "mirik", elevation: "1,495m" },
  { match: "kurseong", elevation: "1,482m" },
  { match: "kalimpong", elevation: "1,250m" },
  { match: "bagdogra", elevation: "126m" },
  { match: "siliguri", elevation: "122m" },
  { match: "njp", elevation: "122m" },
];

interface BorderGateInfo {
  readonly id: "rangpo" | "melli";
  readonly title: string;
  readonly subtitle: string;
  readonly windowIst: string;
  readonly bufferLabel: string;
  readonly plateRule: string;
  readonly serves: string;
  readonly guidance: string;
  readonly ilpNote: string;
}

const BORDER_HANDOFF_GATES: readonly BorderGateInfo[] = [
  {
    id: "rangpo",
    title: "Rangpo Checkpost",
    subtitle: "NH10 · East & North Sikkim",
    windowIst: "06:00-19:00 IST",
    bufferLabel: "45 min",
    plateRule: "WB -> SK Plate",
    serves: "Gangtok, Tsomgo Lake, Nathula Pass, Mangan, Lachung, and Lachen.",
    guidance:
      "West Bengal commercial cabs terminate local Sikkim sightseeing here. Transfer to an SK-registered vehicle at the stand, or book an SK cab directly from Siliguri SNT Stand.",
    ilpNote:
      "Foreign and OCI nationals stamp their free 30-day Inner Line Permit here with original Passport, valid Indian visa, and 2 color photos.",
  },
  {
    id: "melli",
    title: "Melli Checkpost",
    subtitle: "Teesta Valley · West & South Sikkim",
    windowIst: "06:00-19:00 IST",
    bufferLabel: "45 min",
    plateRule: "WB -> SK Plate",
    serves: "Pelling, Namchi, Ravangla, Jorethang, and West/South Sikkim towns.",
    guidance:
      "Primary state entry gate for Darjeeling-to-Pelling and Kalimpong-to-Namchi crossings. Leave daylight buffer for the WB-to-SK vehicle handoff before starting the uphill climb.",
    ilpNote:
      "Free 30-day Inner Line Permit counter operates for foreign and OCI travelers arriving via the Teesta-Jorethang highway.",
  },
];

type SeasonalStatus = "open" | "advisory" | "closed";

interface SeasonalMonthCell {
  readonly value: number;
  readonly shortLabel: string;
  readonly label: string;
  readonly status: SeasonalStatus;
  readonly tag: string;
}

function normalizeToken(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function isZoneChipActive(chipDestination: string, currentDest: string): boolean {
  const chip = normalizeToken(chipDestination);
  const current = normalizeToken(currentDest);
  if (!chip || !current) {
    return false;
  }
  if (chip === current) {
    return true;
  }
  const chipFirst = chip.split(" ")[0] ?? "";
  return chipFirst.length >= 4 && current.includes(chipFirst);
}

function buildCrewChecklistKey(docId: string): string {
  return `permit-${docId}`.slice(0, 64);
}

function resolveSpotlightTone(
  result: PermitEvaluationResponse,
  isChecking: boolean
): EditorialSpotlightTone {
  const hasHardAlert = result.alerts.some((alert) => alert.severity === "alert");
  if (
    result.status === "restricted_entry" ||
    result.status === "closed_season" ||
    hasHardAlert
  ) {
    return "vermilion";
  }
  if (
    result.status === "permit_required" ||
    result.alerts.length > 0 ||
    result.is_estimated_fallback
  ) {
    return "muga";
  }
  if (isChecking && !result.destination.trim()) {
    return "surface";
  }
  return "emerald";
}

function resolveElevationDisplay(result: PermitEvaluationResponse): string {
  if (result.matched_zone_id) {
    const meta = ZONE_REFERENCE_META[result.matched_zone_id];
    if (meta) {
      return meta.elevationLabel;
    }
  }
  const haystack = normalizeToken(`${result.zone_name} ${result.destination}`);
  for (const town of WB_TOWN_ELEVATIONS) {
    if (haystack.includes(town.match)) {
      return town.elevation;
    }
  }
  return "Verify locally";
}

function resolveCheckpointHub(result: PermitEvaluationResponse): string {
  if (result.matched_zone_id) {
    const meta = ZONE_REFERENCE_META[result.matched_zone_id];
    if (meta) {
      return meta.checkpointHub;
    }
  }
  const firstStep = result.checkpost_steps[0];
  if (firstStep) {
    return firstStep.checkpoint_name.replace(/\s*\(.*?\)\s*/g, "").trim();
  }
  return "Local checkpost";
}

function buildSeasonalStrip(
  zoneMeta: ZoneReferenceMeta | null
): SeasonalMonthCell[] {
  const monsoonClosed = zoneMeta?.monsoonClosedMonths ?? [];
  const snowMonths = zoneMeta?.highAltitudeSnowMonths ?? [];

  return MONTH_OPTIONS.map((month) => {
    if (monsoonClosed.includes(month.value)) {
      const isPartial = month.value === 6 || month.value === 9;
      return {
        value: month.value,
        shortLabel: month.shortLabel,
        label: month.label,
        status: isPartial ? "advisory" : "closed",
        tag: isPartial ? "Partial" : "Closed",
      };
    }
    if (snowMonths.includes(month.value)) {
      return {
        value: month.value,
        shortLabel: month.shortLabel,
        label: month.label,
        status: "advisory",
        tag: "Snow",
      };
    }
    if (month.value === 7 || month.value === 8) {
      return {
        value: month.value,
        shortLabel: month.shortLabel,
        label: month.label,
        status: "advisory",
        tag: "Monsoon",
      };
    }
    return {
      value: month.value,
      shortLabel: month.shortLabel,
      label: month.label,
      status: "open",
      tag: "Open",
    };
  });
}

export function PermitDeskPage() {
  const tripDestination = useTripStore((state) => state.destination);
  const tripTravelers = useTripStore((state) => state.travelers);
  const tripMonth = useTripStore((state) => state.travelMonth);
  const isOnline = useConnectivityStore((state) => state.isOnline);
  const displayCurrency = usePreferencesStore((state) => state.displayCurrency);
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const roomCode = useRoomStore((state) => state.roomCode);

  const [destination, setDestination] = useState<string>(tripDestination);
  const [nationality, setNationality] = useState<NationalityType>("indian");
  const [travelers, setTravelers] = useState<number>(tripTravelers);
  const [travelMonth, setTravelMonth] = useState<number>(tripMonth);
  const [travelWeekday, setTravelWeekday] = useState<WeekdayName>("Thu");
  const [leadTimeHours, setLeadTimeHours] = useState<number>(48);
  const [includesChildUnder5, setIncludesChildUnder5] = useState<boolean>(false);

  const [result, setResult] = useState<PermitEvaluationResponse>(() =>
    evaluatePermitFallback({
      destination: tripDestination,
      nationality: "indian",
      travelers: tripTravelers,
      travel_month: tripMonth,
      travel_weekday: "Thu",
      lead_time_hours: 48,
      includes_child_under_5: false,
    })
  );
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [usingOfflineFallback, setUsingOfflineFallback] =
    useState<boolean>(false);
  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean>>({});
  const [isPushingCrew, setIsPushingCrew] = useState<boolean>(false);
  const [crewPushStatus, setCrewPushStatus] = useState<string | null>(null);

  const requestSeqRef = useRef<number>(0);

  // Sync destination when trip store changes externally (e.g. Trip Studio navigation).
  useEffect(() => {
    setDestination(tripDestination);
  }, [tripDestination]);

  useEffect(() => {
    setTravelers(tripTravelers);
  }, [tripTravelers]);

  useEffect(() => {
    setTravelMonth(tripMonth);
  }, [tripMonth]);

  // Clear temporary crew push notice when parameters change.
  useEffect(() => {
    setCrewPushStatus(null);
  }, [destination, nationality, includesChildUnder5, roomCode]);

  // Evaluate permit requirements live with instant deterministic offline fallback.
  useEffect(() => {
    const cleanDest = destination.trim();
    if (!cleanDest) {
      return;
    }

    const requestPayload = {
      destination: cleanDest,
      nationality,
      travelers,
      travel_month: travelMonth,
      travel_weekday: travelWeekday,
      lead_time_hours: leadTimeHours,
      includes_child_under_5: includesChildUnder5,
    };

    const fallbackResult = evaluatePermitFallback(requestPayload);
    setResult(fallbackResult);

    const seq = requestSeqRef.current + 1;
    requestSeqRef.current = seq;
    const controller = new AbortController();
    setIsChecking(true);

    void (async () => {
      try {
        const live = await pothikApi.evaluatePermitRequirements(requestPayload, {
          signal: controller.signal,
          timeoutMs: 6000,
        });
        if (controller.signal.aborted || requestSeqRef.current !== seq) {
          return;
        }
        setResult(live);
        setUsingOfflineFallback(false);
      } catch (err) {
        if (controller.signal.aborted || requestSeqRef.current !== seq) {
          return;
        }
        if (isApiClientError(err) && err.code === "ABORTED") {
          return;
        }
        setResult(fallbackResult);
        setUsingOfflineFallback(true);
      } finally {
        if (!controller.signal.aborted && requestSeqRef.current === seq) {
          setIsChecking(false);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [
    destination,
    nationality,
    travelers,
    travelMonth,
    travelWeekday,
    leadTimeHours,
    includesChildUnder5,
  ]);

  const statusMeta = STATUS_META[result.status];
  const showOfflineBadge = usingOfflineFallback || !isOnline;

  const zoneMeta = result.matched_zone_id
    ? (ZONE_REFERENCE_META[result.matched_zone_id] ?? null)
    : null;

  const spotlightTone = useMemo(
    () => resolveSpotlightTone(result, isChecking),
    [result, isChecking]
  );

  const elevationLabel = useMemo(
    () => resolveElevationDisplay(result),
    [result]
  );

  const checkpointHub = useMemo(
    () => resolveCheckpointHub(result),
    [result]
  );

  const seasonalMonths = useMemo(
    () => buildSeasonalStrip(zoneMeta),
    [zoneMeta]
  );

  const readyCount = useMemo(
    () => result.documents.filter((doc) => Boolean(checkedDocs[doc.id])).length,
    [result.documents, checkedDocs]
  );

  const hasAadhaarTrapAlert = useMemo(
    () => result.alerts.some((alert) => alert.code === "aadhaar_rejected"),
    [result.alerts]
  );

  const selectedMonthLabel =
    MONTH_OPTIONS.find((item) => item.value === travelMonth)?.label ??
    "November";

  const surfaceCardClass = highContrast
    ? "rounded-2xl border border-[#132625] bg-[#FFFFFF] shadow-none"
    : trailMode
      ? "rounded-2xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] shadow-none"
      : "pothik-card rounded-2xl";

  const paperCardClass = highContrast
    ? "rounded-2xl border border-[#132625] bg-[#FFFFFF] shadow-none"
    : "pothik-card-paper rounded-2xl";

  const insetStripClass = highContrast
    ? "rounded-xl border border-[#132625] bg-[#FFFFFF]"
    : "rounded-xl border border-[color:var(--pothik-hairline)] bg-[#F1ECE1]/75";

  const hairlineDividerClass = highContrast
    ? "border-[#132625]"
    : "border-[color:var(--pothik-hairline)]";

  const handleToggleDoc = (docId: string): void => {
    void triggerLightTick();
    setCheckedDocs((prev) => ({
      ...prev,
      [docId]: !prev[docId],
    }));
  };

  const handleStepTravelers = (delta: number): void => {
    void triggerLightTick();
    setTravelers((prev) => Math.max(1, Math.min(20, prev + delta)));
  };

  const handlePushDocsToCrew = async (): Promise<void> => {
    if (!roomCode || result.documents.length === 0 || isPushingCrew) {
      return;
    }

    setIsPushingCrew(true);
    setCrewPushStatus(null);
    try {
      const currentChecklist = useRoomStore.getState().checklist;
      const missingDocs = result.documents.filter(
        (doc) =>
          !Object.prototype.hasOwnProperty.call(
            currentChecklist,
            buildCrewChecklistKey(doc.id)
          )
      );

      if (missingDocs.length === 0) {
        setCrewPushStatus("Added to Crew Checklist");
        void triggerSuccessPulse();
        return;
      }

      const { enqueueRoomOp } = await import("@/sync/syncEngine");
      const nextChecklistState: Record<string, boolean> = {
        ...currentChecklist,
      };

      for (const doc of missingDocs) {
        const itemKey = buildCrewChecklistKey(doc.id);
        const itemLabel = `${doc.label} (${doc.copies_per_person} ${doc.copies_per_person === 1 ? "copy" : "copies"}/pax)`;
        nextChecklistState[itemKey] = Boolean(checkedDocs[doc.id]);

        await enqueueRoomOp({
          roomCode,
          opType: "CHECKLIST_ADD",
          payload: {
            item_id: itemKey,
            label: itemLabel,
            category: "Permit Documents",
            priority: doc.mandatory ? "Essential" : "Recommended",
            checked: Boolean(checkedDocs[doc.id]),
          },
        });
      }

      useRoomStore.getState().applyRoomSnapshot({
        room_code: roomCode,
        checklist_state: nextChecklistState,
      });

      setCrewPushStatus("Added to Crew Checklist");
      void triggerSuccessPulse();
    } catch {
      setCrewPushStatus("Could not update the crew checklist right now.");
    } finally {
      setIsPushingCrew(false);
    }
  };

  const feeHint =
    result.status === "restricted_entry"
      ? "Permits not issued"
      : result.estimated_fee_per_person_inr === 0
        ? "No permit fee"
        : `${formatDisplayMoney(result.estimated_fee_per_person_inr, displayCurrency)} / person`;

  const leadTimeHint =
    result.closed_weekdays.length > 0
      ? `Closed: ${result.closed_weekdays.join(", ")}`
      : zoneMeta && result.minimum_lead_time_hours > 0
        ? `Cutoff ${zoneMeta.cutoffIst}`
        : "Minimum before departure";

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-5xl flex-col gap-6 overflow-x-clip">
      <SectionHeader
        as="h1"
        eyebrow="Permit & Checkpost Desk"
        title="Sikkim & Dooars Compliance"
        subtitle="Verify PAP, RAP, forest entry rules, non-Aadhaar ID requirements, closure schedules, and border handoff steps before departure."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {showOfflineBadge ? (
              <StatusBadge tone="neutral" size="md">
                Offline Regional Rules
              </StatusBadge>
            ) : null}
            <StatusBadge
              tone={result.wb_sk_handoff_note ? "advisory" : "verified"}
              size="md"
            >
              {result.wb_sk_handoff_note
                ? "WB-SK Handoff Active"
                : "Rangpo / Melli Ready"}
            </StatusBadge>
          </div>
        }
      />

      <section
        aria-label="Permit screening controls"
        className={cn(
          surfaceCardClass,
          "min-w-0 space-y-5 p-4 sm:p-5 print-hidden"
        )}
      >
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-xs font-medium uppercase tracking-wider text-[#3B5250]">
              Corridor or Protected Zone
            </p>
            {isChecking ? (
              <span className="font-mono text-xs text-[#3B5250]">
                Updating rules...
              </span>
            ) : null}
          </div>

          <div
            className="flex min-w-0 max-w-full flex-nowrap gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
            role="group"
            aria-label="Quick permit zone selector"
          >
            {PERMIT_QUICK_ZONES.map((zone) => {
              const active = isZoneChipActive(zone.destination, destination);
              return (
                <button
                  key={zone.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    void triggerLightTick();
                    setDestination(zone.destination);
                  }}
                  className={cn(
                    "inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm",
                    !trailMode && "transition-colors duration-150",
                    active
                      ? "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4]"
                      : highContrast
                        ? "border-[#132625] bg-[#FFFFFF] text-[#132625] hover:bg-[#F1ECE1]"
                        : "border-[color:var(--pothik-hairline)] bg-[#F1ECE1] text-[#132625] hover:border-[color:var(--pothik-hairline-strong)]"
                  )}
                >
                  <span>{zone.label}</span>
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 font-mono-num text-[10px] font-medium uppercase tracking-wide",
                      active
                        ? "bg-[#FBF9F4]/20 text-[#FBF9F4]"
                        : highContrast
                          ? "border border-[#132625] bg-[#FFFFFF] text-[#132625]"
                          : "bg-[#FFFFFF] text-[#3B5250]"
                    )}
                  >
                    {zone.tag}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pt-0.5">
            <label
              htmlFor="permit-destination-input"
              className="mb-1.5 block text-xs font-medium text-[#3B5250]"
            >
              Or check another North Bengal / Sikkim town
            </label>
            <input
              id="permit-destination-input"
              type="text"
              value={destination}
              onChange={(event) => setDestination(event.target.value)}
              placeholder="e.g., Tsomgo Lake, Yumthang, Tinchuley"
              maxLength={80}
              className={cn(
                "min-h-[44px] w-full rounded-xl border bg-[#FFFFFF] px-3.5 py-2 text-base text-[#132625] placeholder:text-[#3B5250]/85 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1B5E3F] sm:text-sm",
                highContrast
                  ? "border-[#132625]"
                  : "border-[color:var(--pothik-hairline)]"
              )}
            />
          </div>
        </div>

        <div
          className={cn(
            "grid grid-cols-1 gap-4 border-t pt-4 md:grid-cols-2",
            hairlineDividerClass
          )}
        >
          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#3B5250]">
              Traveler Nationality
            </span>
            <div
              role="radiogroup"
              aria-label="Traveler nationality"
              className={cn(
                "grid grid-cols-1 gap-1 p-1 sm:grid-cols-3",
                insetStripClass
              )}
            >
              {NATIONALITY_OPTIONS.map((option) => {
                const active = nationality === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      void triggerLightTick();
                      setNationality(option.value);
                    }}
                    className={cn(
                      "min-h-[44px] rounded-lg px-2.5 py-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                      !trailMode && "transition-colors duration-150",
                      active
                        ? "bg-[#1B5E3F] text-[#FBF9F4]"
                        : "bg-transparent text-[#132625] hover:bg-[#FFFFFF]"
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#3B5250]">
              Lead Time Before Departure
            </span>
            <div
              role="radiogroup"
              aria-label="Submission lead time"
              className={cn("grid grid-cols-4 gap-1 p-1", insetStripClass)}
            >
              {LEAD_TIME_OPTIONS.map((option) => {
                const active = leadTimeHours === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      void triggerLightTick();
                      setLeadTimeHours(option.value);
                    }}
                    className={cn(
                      "min-h-[44px] rounded-lg px-2 py-2 font-mono-num text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                      !trailMode && "transition-colors duration-150",
                      active
                        ? "bg-[#1B5E3F] text-[#FBF9F4]"
                        : "bg-transparent text-[#132625] hover:bg-[#FFFFFF]"
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div
          className={cn(
            "grid grid-cols-1 gap-4 border-t pt-4 md:grid-cols-2",
            hairlineDividerClass
          )}
        >
          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#3B5250]">
              Planned Pass Weekday
            </span>
            <div
              role="radiogroup"
              aria-label="Planned weekday"
              className={cn(
                "grid grid-cols-4 gap-1 p-1 sm:grid-cols-7",
                insetStripClass
              )}
            >
              {WEEKDAY_OPTIONS.map((day) => {
                const active = travelWeekday === day;
                return (
                  <button
                    key={day}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      void triggerLightTick();
                      setTravelWeekday(day);
                    }}
                    className={cn(
                      "min-h-[44px] rounded-lg px-1.5 py-2 font-mono-num text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                      !trailMode && "transition-colors duration-150",
                      active
                        ? "bg-[#1B5E3F] text-[#FBF9F4]"
                        : "bg-transparent text-[#132625] hover:bg-[#FFFFFF]"
                    )}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <span className="block text-xs font-medium text-[#3B5250]">
                Travelers
              </span>
              <div
                className={cn(
                  "flex min-h-[52px] items-center justify-between gap-2 p-1",
                  insetStripClass
                )}
              >
                <button
                  type="button"
                  aria-label="Decrease travelers"
                  onClick={() => handleStepTravelers(-1)}
                  disabled={travelers <= 1}
                  className={cn(
                    "inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#132625] hover:bg-[#FFFFFF] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#1B5E3F]",
                    !trailMode && "transition-colors duration-150"
                  )}
                >
                  <Minus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
                <span className="flex items-center gap-1.5 font-mono-num text-sm font-semibold text-[#132625]">
                  <Users
                    className="h-4 w-4 text-[#3B5250]"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  {`${travelers} pax`}
                </span>
                <button
                  type="button"
                  aria-label="Increase travelers"
                  onClick={() => handleStepTravelers(1)}
                  disabled={travelers >= 20}
                  className={cn(
                    "inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#132625] hover:bg-[#FFFFFF] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#1B5E3F]",
                    !trailMode && "transition-colors duration-150"
                  )}
                >
                  <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-[#3B5250]">
                Altitude Safety Filter
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={includesChildUnder5}
                onClick={() => {
                  void triggerLightTick();
                  setIncludesChildUnder5((prev) => !prev);
                }}
                className={cn(
                  "flex min-h-[52px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                  !trailMode && "transition-colors duration-150",
                  includesChildUnder5
                    ? highContrast
                      ? "border-2 border-[#B83227] bg-[#FFFFFF] text-[#B83227]"
                      : "border-[#B83227]/45 bg-[#B83227]/[0.08] text-[#B83227]"
                    : highContrast
                      ? "border-[#132625] bg-[#FFFFFF] text-[#132625] hover:bg-[#F1ECE1]"
                      : "border-[color:var(--pothik-hairline)] bg-[#F1ECE1]/75 text-[#132625] hover:bg-[#F1ECE1]"
                )}
              >
                <span>Child Under 5</span>
                <span className="font-mono-num text-[11px] font-semibold uppercase">
                  {includesChildUnder5 ? "Yes" : "No"}
                </span>
              </button>
            </div>
          </div>
        </div>

        <div className={cn("space-y-2 border-t pt-4", hairlineDividerClass)}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#3B5250]">
              Travel Month
            </span>
            <span className="font-mono text-xs font-medium text-[#132625]">
              {selectedMonthLabel}
            </span>
          </div>
          <div
            role="radiogroup"
            aria-label="Travel month"
            className={cn(
              "grid grid-cols-4 gap-1 p-1 sm:grid-cols-6 md:grid-cols-12",
              insetStripClass
            )}
          >
            {MONTH_OPTIONS.map((month) => {
              const active = travelMonth === month.value;
              return (
                <button
                  key={month.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={month.label}
                  onClick={() => {
                    void triggerLightTick();
                    setTravelMonth(month.value);
                  }}
                  className={cn(
                    "min-h-[44px] rounded-lg px-1.5 py-2 font-mono-num text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                    !trailMode && "transition-colors duration-150",
                    active
                      ? "bg-[#1B5E3F] text-[#FBF9F4]"
                      : "bg-transparent text-[#132625] hover:bg-[#FFFFFF]"
                  )}
                >
                  {month.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <EditorialSpotlightCard
        as="section"
        tone={spotlightTone}
        dataTestId="permit-verdict-card"
        data-permit-status={result.status}
        ariaLabel="Active permit compliance verdict"
        paddingClassName="p-5 sm:p-6"
        className="space-y-5 print:border-[#132625]"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="font-mono text-xs font-medium uppercase tracking-wider text-[#3B5250]">
              Compliance Verdict
            </p>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#132625] sm:text-[1.75rem]">
              {result.zone_name}
            </h2>
            <p className="max-w-3xl text-sm leading-relaxed text-[#3B5250]">
              {result.summary_note}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {result.is_estimated_fallback ? (
              <StatusBadge tone="advisory" size="md">
                Unlisted Town
              </StatusBadge>
            ) : null}
            <StatusBadge
              tone={statusMeta.tone}
              size="md"
              icon={
                result.status === "no_permit" ? (
                  <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                ) : result.status === "permit_required" ? (
                  <ClipboardCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                ) : (
                  <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.75} />
                )
              }
            >
              {statusMeta.label}
            </StatusBadge>
          </div>
        </div>

        <div
          className={cn(
            "space-y-4 p-4 print:border-[#132625] print:bg-[#FFFFFF]",
            highContrast
              ? "rounded-xl border border-[#132625] bg-[#FFFFFF]"
              : "rounded-xl border border-[color:var(--pothik-hairline)] bg-[#F1ECE1]/85"
          )}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <MonoMetric
              label="Permit Type"
              value={result.permit_code}
              hint={result.permit_label}
              tone={
                result.status === "no_permit"
                  ? "verified"
                  : result.status === "permit_required"
                    ? "advisory"
                    : "alert"
              }
              size="md"
            />
            <MonoMetric
              label="Processing Lead Time"
              value={`${result.minimum_lead_time_hours}h`}
              hint={leadTimeHint}
              size="md"
            />
            <MonoMetric
              label="Est. Fees"
              value={formatDisplayMoney(
                result.estimated_total_fee_inr,
                displayCurrency
              )}
              hint={feeHint}
              size="md"
            />
          </div>

          <div
            className={cn(
              "grid grid-cols-1 gap-3 border-t pt-3.5 sm:grid-cols-3",
              hairlineDividerClass
            )}
          >
            <div className="flex items-start gap-2.5">
              <Mountain
                className="mt-0.5 h-4 w-4 shrink-0 text-[#3B5250]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <span className="block text-[11px] font-medium uppercase tracking-wide text-[#3B5250]">
                  Max Elevation
                </span>
                <span className="font-mono-num text-sm font-semibold text-[#132625]">
                  {elevationLabel}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <MapPin
                className="mt-0.5 h-4 w-4 shrink-0 text-[#3B5250]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <span className="block text-[11px] font-medium uppercase tracking-wide text-[#3B5250]">
                  Primary Checkpoint
                </span>
                <span className="text-sm font-semibold text-[#132625]">
                  {checkpointHub}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <ClipboardCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-[#3B5250]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <span className="block text-[11px] font-medium uppercase tracking-wide text-[#3B5250]">
                  Document Progress
                </span>
                <span className="font-mono-num text-sm font-semibold text-[#132625]">
                  {`${readyCount}/${result.documents.length} checked`}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div
          className={cn(
            "flex flex-wrap items-center gap-2 border-t pt-3 text-xs text-[#3B5250]",
            hairlineDividerClass
          )}
        >
          <span className="font-medium text-[#132625]">Filing Channel:</span>
          <span>{result.issuing_authority}</span>
        </div>

        {!hasAadhaarTrapAlert &&
        (result.accepted_ids.length > 0 || result.rejected_ids.length > 0) ? (
          <div
            className={cn(
              "flex flex-wrap items-center gap-2 border-t pt-3",
              hairlineDividerClass
            )}
          >
            <span className="text-xs font-medium text-[#3B5250]">
              Accepted IDs:
            </span>
            {result.accepted_ids.map((idLabel) => (
              <StatusBadge key={idLabel} tone="verified" size="sm">
                {idLabel}
              </StatusBadge>
            ))}
            {result.rejected_ids.map((idLabel) => (
              <StatusBadge key={idLabel} tone="alert" size="sm">
                {`No ${idLabel}`}
              </StatusBadge>
            ))}
          </div>
        ) : null}

        {result.wb_sk_handoff_note ? (
          <div
            className={cn(
              "rounded-r-xl border bg-[#FFFFFF] p-3.5 print:border-[#132625]",
              highContrast
                ? "border-[#132625] border-l-[4px] border-l-[#C97A1B]"
                : "border-[color:var(--pothik-hairline)] border-l-[3px] border-l-[#C97A1B]"
            )}
          >
            <div className="flex items-start gap-2.5">
              <Repeat
                className="mt-0.5 h-4 w-4 shrink-0 text-[#9A5B10]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-0.5">
                <p className="font-display text-sm font-semibold text-[#132625]">
                  WB-to-SK Border Cab Handoff
                </p>
                <p className="text-xs leading-relaxed text-[#3B5250]">
                  {result.wb_sk_handoff_note}
                </p>
              </div>
            </div>
          </div>
        ) : null}
      </EditorialSpotlightCard>

      {result.alerts.length > 0 ? (
        <section
          data-testid="permit-alerts-section"
          aria-label="Critical compliance traps and alerts"
          className="space-y-3"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle
              className="h-4 w-4 shrink-0 text-[#B83227]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <h2 className="font-display text-lg font-semibold text-[#132625]">
              Compliance Traps & Closure Alerts
            </h2>
          </div>

          <div className="space-y-3">
            {result.alerts.map((alert) => {
              const isHardAlert = alert.severity === "alert";
              const isAadhaarTrap = alert.code === "aadhaar_rejected";
              const useVermilionRail = isHardAlert || isAadhaarTrap;

              return (
                <article
                  key={alert.code}
                  data-alert-code={alert.code}
                  role={useVermilionRail ? "alert" : undefined}
                  className={cn(
                    "rounded-r-2xl border p-4 sm:p-5 print:break-inside-avoid print:border-[#132625] print:bg-[#FFFFFF]",
                    highContrast
                      ? "border-2 border-[#132625] bg-[#FFFFFF]"
                      : useVermilionRail
                        ? "border-[color:var(--pothik-hairline)] bg-[#FFFFFF]"
                        : "border-[color:var(--pothik-hairline)] bg-[#F1ECE1]/70",
                    useVermilionRail
                      ? highContrast
                        ? "border-l-[4px] border-l-[#B83227]"
                        : "border-l-[3px] border-l-[#B83227]"
                      : highContrast
                        ? "border-l-[4px] border-l-[#C97A1B]"
                        : "border-l-[3px] border-l-[#C97A1B]"
                  )}
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        {useVermilionRail ? (
                          <ShieldAlert
                            className="h-4 w-4 shrink-0 text-[#B83227]"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        ) : (
                          <AlertTriangle
                            className="h-4 w-4 shrink-0 text-[#9A5B10]"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        )}
                        <h3 className="font-display text-base font-semibold text-[#132625]">
                          {alert.title}
                        </h3>
                      </div>
                      <StatusBadge
                        tone={isHardAlert ? "alert" : "advisory"}
                        size="sm"
                      >
                        {isHardAlert ? "Action Required" : "ID Trap"}
                      </StatusBadge>
                    </div>

                    <p className="text-sm leading-relaxed text-[#132625]">
                      {alert.message}
                    </p>
                    <p className="text-xs leading-relaxed text-[#3B5250]">
                      {alert.action_tip}
                    </p>

                    {isAadhaarTrap ? (
                      <div
                        className={cn(
                          "grid grid-cols-1 gap-3 border-t p-3 sm:grid-cols-2",
                          highContrast
                            ? "mt-1 rounded-xl border border-[#132625] bg-[#FFFFFF]"
                            : "mt-1 rounded-xl border border-[color:var(--pothik-hairline)] bg-[#F1ECE1]/70"
                        )}
                      >
                        <div className="space-y-1.5">
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#1B5E3F]">
                            <CheckCircle2
                              className="h-3.5 w-3.5 shrink-0"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                            <span>Accepted Original IDs</span>
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {result.accepted_ids.map((idLabel) => (
                              <StatusBadge
                                key={idLabel}
                                tone="verified"
                                size="sm"
                              >
                                {idLabel}
                              </StatusBadge>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#B83227]">
                            <XCircle
                              className="h-3.5 w-3.5 shrink-0"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                            <span>Rejected at Counter</span>
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {result.rejected_ids.map((idLabel) => (
                              <StatusBadge
                                key={idLabel}
                                tone="alert"
                                size="sm"
                              >
                                {idLabel}
                              </StatusBadge>
                            ))}
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section
          data-testid="permit-documents-checklist"
          aria-label="Document readiness checklist"
          className={cn(
            paperCardClass,
            "space-y-4 p-4 sm:p-5 lg:col-span-6 print:border-[#132625] print:bg-[#FFFFFF]"
          )}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-[#132625]">
                Document Readiness Checklist
              </h2>
              <p className="text-xs text-[#3B5250]">
                Tap each item as you place originals and copies in your pouch.
              </p>
            </div>
            <StatusBadge
              tone={
                result.documents.length > 0 &&
                readyCount === result.documents.length
                  ? "verified"
                  : "neutral"
              }
              mono
              size="sm"
            >
              {`${readyCount} / ${result.documents.length} ready`}
            </StatusBadge>
          </div>

          {result.documents.length === 0 ? (
            <p
              className={cn(
                "rounded-xl border bg-[#FFFFFF] p-3.5 text-xs leading-relaxed text-[#3B5250]",
                hairlineDividerClass
              )}
            >
              No permit filing checklist is available because entry is restricted
              for the selected traveler category. Review the alert guidance above.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {result.documents.map((doc) => {
                const isChecked = Boolean(checkedDocs[doc.id]);
                const copyText = `${doc.copies_per_person} ${doc.copies_per_person === 1 ? "copy" : "copies"} / person`;
                return (
                  <li key={doc.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={isChecked}
                      onClick={() => handleToggleDoc(doc.id)}
                      className={cn(
                        "flex min-h-[48px] w-full items-start gap-3 rounded-xl border p-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                        !trailMode && "transition-colors duration-150",
                        isChecked
                          ? highContrast
                            ? "border-2 border-[#1B5E3F] bg-[#FFFFFF]"
                            : "border-[#1B5E3F]/40 bg-[#1B5E3F]/[0.06]"
                          : highContrast
                            ? "border-[#132625] bg-[#FFFFFF] hover:bg-[#F1ECE1]"
                            : "border-[color:var(--pothik-hairline)] bg-[#FFFFFF] hover:border-[color:var(--pothik-hairline-strong)]"
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border",
                          !trailMode && "transition-colors duration-150",
                          isChecked
                            ? "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4]"
                            : highContrast
                              ? "border-[#132625] bg-[#FFFFFF]"
                              : "border-[#132625]/30 bg-[#FFFFFF]"
                        )}
                      >
                        {isChecked ? (
                          <Check className="h-3.5 w-3.5" strokeWidth={2.25} />
                        ) : null}
                      </span>

                      <span className="min-w-0 flex-1 space-y-1.5">
                        <span className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              "text-sm font-medium",
                              isChecked
                                ? "text-[#1B5E3F] line-through"
                                : "text-[#132625]"
                            )}
                          >
                            {doc.label}
                          </span>
                          {doc.mandatory ? (
                            <StatusBadge tone="advisory" size="sm">
                              Mandatory
                            </StatusBadge>
                          ) : null}
                        </span>
                        <span className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full border px-2 py-0.5 font-mono-num text-[11px] font-medium text-[#3B5250]",
                              highContrast
                                ? "border-[#132625] bg-[#FFFFFF] text-[#132625]"
                                : "border-[color:var(--pothik-hairline)] bg-[#F1ECE1]"
                            )}
                          >
                            {copyText}
                          </span>
                        </span>
                        <span className="block text-xs leading-relaxed text-[#3B5250]">
                          {doc.note}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {roomCode && result.documents.length > 0 ? (
            <div
              className={cn(
                "flex flex-col gap-3 border-t pt-3.5 sm:flex-row sm:items-center sm:justify-between print-hidden",
                hairlineDividerClass
              )}
            >
              <div className="min-w-0">
                <p className="font-mono text-xs font-medium text-[#132625]">
                  {`Active Crew Room: ${roomCode}`}
                </p>
                {crewPushStatus ? (
                  <p
                    role="status"
                    className="text-xs font-medium text-[#1B5E3F]"
                  >
                    {crewPushStatus}
                  </p>
                ) : (
                  <p className="text-xs text-[#3B5250]">
                    Sync these documents to your shared packing checklist.
                  </p>
                )}
              </div>
              <ActionButton
                variant="primary"
                data-testid="push-docs-to-crew-btn"
                loading={isPushingCrew}
                loadingLabel="Adding..."
                onClick={() => {
                  void handlePushDocsToCrew();
                }}
                className="shrink-0"
              >
                Push to Crew Checklist
              </ActionButton>
            </div>
          ) : null}
        </section>

        <section
          data-testid="checkpost-steps-list"
          aria-label="Checkpost and border steps"
          className={cn(
            surfaceCardClass,
            "space-y-4 p-4 sm:p-5 lg:col-span-6 print:border-[#132625] print:shadow-none"
          )}
        >
          <div className="flex items-start gap-2.5">
            <MapPin
              className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-[#132625]">
                Checkpost & Border Steps
              </h2>
              <p className="text-xs text-[#3B5250]">
                Expected inspection sequence from Siliguri/NJP toward your route.
              </p>
            </div>
          </div>

          <ol className="space-y-0">
            {result.checkpost_steps.map((step, index) => {
              const isLast = index === result.checkpost_steps.length - 1;
              return (
                <li
                  key={`${step.order}-${step.checkpoint_name}`}
                  className={cn(
                    "flex gap-3 py-3.5",
                    !isLast && cn("border-b", hairlineDividerClass)
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-mono-num text-xs font-semibold text-[#1B5E3F]",
                      highContrast
                        ? "border-[#1B5E3F] bg-[#FFFFFF]"
                        : "border-[#1B5E3F]/30 bg-[#1B5E3F]/[0.08]"
                    )}
                  >
                    {step.order}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="font-display text-sm font-semibold text-[#132625] sm:text-base">
                      {step.checkpoint_name}
                    </h3>
                    <p className="font-mono text-xs text-[#3B5250]">
                      {step.location_note}
                    </p>
                    <p className="text-xs leading-relaxed text-[#132625]">
                      {step.requirement}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      <section
        data-testid="permit-closure-calendar"
        aria-label="Weekly and seasonal closure calendar"
        className={cn(
          surfaceCardClass,
          "space-y-5 p-4 sm:p-5 print:border-[#132625] print:shadow-none"
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Calendar
              className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-[#132625]">
                Weekly & Seasonal Closure Calendar
              </h2>
              <p className="text-xs text-[#3B5250]">
                {`Operating rhythm for ${result.zone_name}. Highlighted borders mark your selected day and month.`}
              </p>
            </div>
          </div>

          <div
            className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-[#3B5250]"
            aria-label="Calendar legend"
          >
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-[#1B5E3F]"
              />
              Open
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-[#9A5B10]"
              />
              Weather / Partial
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-[#B83227]"
              />
              Closed
            </span>
          </div>
        </div>

        <div className="space-y-2.5">
          <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#3B5250]">
            Weekly Checkpost Schedule
          </p>
          <ul
            aria-label="Weekly operating schedule"
            className="grid grid-cols-4 gap-1.5 sm:grid-cols-7 sm:gap-2"
          >
            {WEEKDAY_OPTIONS.map((day) => {
              const fullName = WEEKDAY_FULL_MAP[day];
              const isClosed = result.closed_weekdays.includes(fullName);
              const isSelected = travelWeekday === day;
              return (
                <li
                  key={day}
                  aria-label={`${fullName}: ${isClosed ? "Closed" : "Open"}${isSelected ? ", selected day" : ""}`}
                  className={cn(
                    "rounded-xl border px-2 py-2.5 text-center",
                    isClosed
                      ? highContrast
                        ? "border-2 border-[#B83227] bg-[#FFFFFF]"
                        : "border-[#B83227]/30 bg-[#B83227]/[0.07]"
                      : highContrast
                        ? "border-[#132625] bg-[#FFFFFF]"
                        : "border-[color:var(--pothik-hairline)] bg-[#F1ECE1]/50",
                    isSelected && "ring-1 ring-[#132625] border-[#132625]"
                  )}
                >
                  <span className="block font-mono-num text-xs font-semibold text-[#132625]">
                    {day}
                  </span>
                  <span
                    className={cn(
                      "mt-0.5 block text-[11px] font-medium",
                      isClosed ? "text-[#B83227]" : "text-[#1B5E3F]"
                    )}
                  >
                    {isClosed ? "Closed" : "Open"}
                  </span>
                  {isSelected ? (
                    <span
                      aria-hidden="true"
                      className="mx-auto mt-1 block h-0.5 w-6 rounded-full bg-[#132625]"
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>

        <div className={cn("space-y-2.5 border-t pt-4", hairlineDividerClass)}>
          <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#3B5250]">
            Annual Seasonal Access
          </p>
          <ul
            aria-label="Annual seasonal access calendar"
            className="grid grid-cols-3 gap-1.5 sm:grid-cols-6 lg:grid-cols-12"
          >
            {seasonalMonths.map((month) => {
              const isSelected = travelMonth === month.value;
              return (
                <li
                  key={month.value}
                  aria-label={`${month.label}: ${month.tag}${isSelected ? ", selected month" : ""}`}
                  className={cn(
                    "rounded-xl border px-1.5 py-2 text-center",
                    month.status === "closed"
                      ? highContrast
                        ? "border-2 border-[#B83227] bg-[#FFFFFF]"
                        : "border-[#B83227]/30 bg-[#B83227]/[0.07]"
                      : month.status === "advisory"
                        ? highContrast
                          ? "border-2 border-[#9A5B10] bg-[#FFFFFF]"
                          : "border-[#C97A1B]/30 bg-[#C97A1B]/[0.09]"
                        : highContrast
                          ? "border-[#132625] bg-[#FFFFFF]"
                          : "border-[#1B5E3F]/20 bg-[#1B5E3F]/[0.06]",
                    isSelected && "ring-1 ring-[#132625] border-[#132625]"
                  )}
                >
                  <span className="block font-mono-num text-xs font-semibold text-[#132625]">
                    {month.shortLabel}
                  </span>
                  <span
                    className={cn(
                      "mt-0.5 block text-[10px] font-medium",
                      month.status === "closed"
                        ? "text-[#B83227]"
                        : month.status === "advisory"
                          ? "text-[#9A5B10]"
                          : "text-[#1B5E3F]"
                    )}
                  >
                    {month.tag}
                  </span>
                  {isSelected ? (
                    <span
                      aria-hidden="true"
                      className="mx-auto mt-1 block h-0.5 w-5 rounded-full bg-[#132625]"
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>

        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-[#3B5250]",
            hairlineDividerClass
          )}
        >
          <span className="inline-flex items-center gap-1.5">
            <Clock
              className="h-3.5 w-3.5 shrink-0 text-[#3B5250]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            {zoneMeta && result.minimum_lead_time_hours > 0 ? (
              <span className="font-mono-num text-[#132625]">
                {`Daily filing cutoff: ${zoneMeta.cutoffIst}`}
              </span>
            ) : (
              <span>No advance filing cutoff for this corridor.</span>
            )}
          </span>
          <span>
            {zoneMeta?.monsoonWindow
              ? `Monsoon closure window: ${zoneMeta.monsoonWindow}`
              : "High-altitude passes stay subject to morning police and weather clearance."}
          </span>
        </div>
      </section>

      <section
        data-testid="border-handoff-cards"
        aria-label="Rangpo and Melli border handoff cards"
        className="space-y-3"
      >
        <div className="flex items-start gap-2.5">
          <ArrowLeftRight
            className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-[#132625]">
              Rangpo & Melli State Taxi Handoff
            </h2>
            <p className="text-xs text-[#3B5250]">
              Border gate timing, commercial vehicle rules, and foreign-national
              ILP counters between West Bengal and Sikkim.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {BORDER_HANDOFF_GATES.map((gate) => {
            const isActiveGate = Boolean(
              zoneMeta && zoneMeta.handoffGates.includes(gate.id)
            );
            const isPrimaryOnly =
              isActiveGate && zoneMeta?.handoffGates.length === 1;

            return (
              <article
                key={gate.id}
                className={cn(
                  surfaceCardClass,
                  "space-y-4 p-4 sm:p-5 print:break-inside-avoid print:border-[#132625] print:shadow-none",
                  isActiveGate &&
                    (isPrimaryOnly
                      ? "border-l-[3px] border-l-[#1B5E3F]"
                      : "border-l-[3px] border-l-[#C97A1B]")
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-semibold text-[#132625]">
                      {gate.title}
                    </h3>
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[#3B5250]">
                      {gate.subtitle}
                    </p>
                  </div>
                  <StatusBadge
                    tone={
                      isPrimaryOnly
                        ? "verified"
                        : isActiveGate
                          ? "advisory"
                          : "neutral"
                    }
                    size="sm"
                  >
                    {isPrimaryOnly
                      ? "Primary Gate"
                      : isActiveGate
                        ? "Active Option"
                        : "Alternate Gate"}
                  </StatusBadge>
                </div>

                <div
                  className={cn(
                    "grid grid-cols-2 gap-3 p-3 sm:grid-cols-3",
                    insetStripClass
                  )}
                >
                  <div className="col-span-2 sm:col-span-1">
                    <span className="block text-[10px] font-medium uppercase tracking-wide text-[#3B5250]">
                      Gate Window
                    </span>
                    <span className="font-mono-num text-xs font-semibold text-[#132625]">
                      {gate.windowIst}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-medium uppercase tracking-wide text-[#3B5250]">
                      Handoff Buffer
                    </span>
                    <span className="font-mono-num text-xs font-semibold text-[#132625]">
                      {gate.bufferLabel}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-medium uppercase tracking-wide text-[#3B5250]">
                      Vehicle Rule
                    </span>
                    <span className="font-mono-num text-xs font-semibold text-[#132625]">
                      {gate.plateRule}
                    </span>
                  </div>
                </div>

                <div className="space-y-2 text-xs leading-relaxed">
                  <p className="text-[#132625]">
                    <span className="font-semibold">Serves: </span>
                    {gate.serves}
                  </p>
                  <p className="text-[#3B5250]">{gate.guidance}</p>
                  <p
                    className={cn(
                      "border-t pt-2 text-[#3B5250]",
                      hairlineDividerClass
                    )}
                  >
                    <span className="font-semibold text-[#132625]">
                      Foreign / OCI ILP:{" "}
                    </span>
                    {gate.ilpNote}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
