import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  Minus,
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
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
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

export function PermitDeskPage() {
  const tripDestination = useTripStore((state) => state.destination);
  const tripTravelers = useTripStore((state) => state.travelers);
  const tripMonth = useTripStore((state) => state.travelMonth);
  const isOnline = useConnectivityStore((state) => state.isOnline);
  const displayCurrency = usePreferencesStore((state) => state.displayCurrency);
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
        (doc) => !Object.prototype.hasOwnProperty.call(currentChecklist, buildCrewChecklistKey(doc.id))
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

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 overflow-x-clip">
      <SectionHeader
        as="h1"
        eyebrow="04 · Permit & Checkpost Desk"
        title="Sikkim & Dooars Compliance"
        subtitle="Check PAP, RAP, forest entry rules, non-Aadhaar ID requirements, and checkpost procedures before departure."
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

      <EditorialCard
        tone="canvas"
        padding="md"
        aria-label="Permit screening controls"
        className="space-y-5"
      >
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-xs font-medium uppercase tracking-wider text-[#3B5250]">
              Select Corridor or Protected Zone
            </p>
            {isChecking ? (
              <span className="font-mono text-xs text-[#3B5250]">
                Updating rules...
              </span>
            ) : null}
          </div>

          <div
            className="flex flex-wrap gap-2"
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
                    "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm",
                    active
                      ? "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4]"
                      : "border-[#132625]/15 bg-[#F1ECE1] text-[#132625] hover:border-[#132625]/30"
                  )}
                >
                  <span>{zone.label}</span>
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wide",
                      active
                        ? "bg-[#FBF9F4]/18 text-[#FBF9F4]"
                        : "bg-[#FBF9F4] text-[#3B5250]"
                    )}
                  >
                    {zone.tag}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pt-1">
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
              className="min-h-[44px] w-full rounded-lg border border-[#132625]/18 bg-[#FFFFFF] px-3 py-2 text-sm text-[#132625] placeholder:text-[#3B5250]/70 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1B5E3F]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-[#132625]/10 pt-4 md:grid-cols-2">
          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#3B5250]">
              Traveler Nationality
            </span>
            <div
              role="radiogroup"
              aria-label="Traveler nationality"
              className="grid grid-cols-1 gap-2 sm:grid-cols-3"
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
                      "min-h-[44px] rounded-lg border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                      active
                        ? "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4]"
                        : "border-[#132625]/15 bg-[#FFFFFF] text-[#132625] hover:bg-[#F1ECE1]"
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
              className="grid grid-cols-4 gap-2"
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
                      "min-h-[44px] rounded-lg border px-2 py-2 font-mono-num text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                      active
                        ? "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4]"
                        : "border-[#132625]/15 bg-[#FFFFFF] text-[#132625] hover:bg-[#F1ECE1]"
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-[#132625]/10 pt-4 md:grid-cols-2">
          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#3B5250]">
              Planned Pass Weekday
            </span>
            <div
              role="radiogroup"
              aria-label="Planned weekday"
              className="grid grid-cols-4 gap-1.5 sm:grid-cols-7"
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
                      "min-h-[44px] rounded-lg border px-2 py-2 font-mono text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                      active
                        ? "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4]"
                        : "border-[#132625]/15 bg-[#FFFFFF] text-[#132625] hover:bg-[#F1ECE1]"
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
              <div className="flex items-center justify-between gap-2 rounded-lg border border-[#132625]/15 bg-[#FFFFFF] p-1">
                <button
                  type="button"
                  aria-label="Decrease travelers"
                  onClick={() => handleStepTravelers(-1)}
                  disabled={travelers <= 1}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-[#132625] transition-colors hover:bg-[#F1ECE1] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#1B5E3F]"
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
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-[#132625] transition-colors hover:bg-[#F1ECE1] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#1B5E3F]"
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
                  "flex min-h-[54px] w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                  includesChildUnder5
                    ? "border-[#B83227]/45 bg-[#B83227]/[0.08] text-[#B83227]"
                    : "border-[#132625]/15 bg-[#FFFFFF] text-[#132625] hover:bg-[#F1ECE1]"
                )}
              >
                <span>Child Under 5</span>
                <span className="font-mono text-[11px] uppercase">
                  {includesChildUnder5 ? "Yes" : "No"}
                </span>
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-2 border-t border-[#132625]/10 pt-4">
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
            className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 md:grid-cols-12"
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
                    "min-h-[44px] rounded-lg border px-1.5 py-2 font-mono text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                    active
                      ? "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4]"
                      : "border-[#132625]/15 bg-[#FFFFFF] text-[#132625] hover:bg-[#F1ECE1]"
                  )}
                >
                  {month.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      </EditorialCard>

      <EditorialCard
        tone="canvas"
        padding="md"
        data-testid="permit-verdict-card"
        data-permit-status={result.status}
        className="space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-mono text-xs uppercase tracking-wider text-[#3B5250]">
              Compliance Verdict
            </p>
            <h2 className="font-serif text-xl font-semibold text-[#132625] sm:text-2xl">
              {result.zone_name}
            </h2>
            <p className="text-sm leading-relaxed text-[#3B5250]">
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

        <div className="grid grid-cols-1 gap-4 border-t border-[#132625]/10 pt-4 sm:grid-cols-3">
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
            label="Lead Time"
            value={`${result.minimum_lead_time_hours}h`}
            hint={
              result.closed_weekdays.length > 0
                ? `Closed: ${result.closed_weekdays.join(", ")}`
                : "Minimum before departure"
            }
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

        <div className="flex flex-wrap items-center gap-2 border-t border-[#132625]/10 pt-3 text-xs text-[#3B5250]">
          <span className="font-medium text-[#132625]">Filing Channel:</span>
          <span>{result.issuing_authority}</span>
        </div>

        {!hasAadhaarTrapAlert &&
        (result.accepted_ids.length > 0 || result.rejected_ids.length > 0) ? (
          <div className="flex flex-wrap items-center gap-2 border-t border-[#132625]/10 pt-3">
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
          <EditorialCard tone="muga" padding="sm">
            <div className="flex items-start gap-2.5">
              <Repeat
                className="mt-0.5 h-4 w-4 shrink-0 text-[#9A5B10]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="space-y-0.5">
                <p className="font-serif text-sm font-semibold text-[#132625]">
                  WB-to-SK Border Cab Handoff
                </p>
                <p className="text-xs leading-relaxed text-[#3B5250]">
                  {result.wb_sk_handoff_note}
                </p>
              </div>
            </div>
          </EditorialCard>
        ) : null}
      </EditorialCard>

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
            <h2 className="font-serif text-lg font-semibold text-[#132625]">
              Compliance Traps & Closure Alerts
            </h2>
          </div>

          <div className="space-y-3">
            {result.alerts.map((alert) => {
              const isHardAlert = alert.severity === "alert";
              return (
                <EditorialCard
                  key={alert.code}
                  as="article"
                  tone={isHardAlert ? "vermilion" : "muga"}
                  padding="sm"
                  data-alert-code={alert.code}
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="font-serif text-base font-semibold text-[#132625]">
                        {alert.title}
                      </h3>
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

                    {alert.code === "aadhaar_rejected" ? (
                      <div className="grid grid-cols-1 gap-3 border-t border-[#132625]/12 pt-2.5 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <p className="flex items-center gap-1.5 text-xs font-medium text-[#1B5E3F]">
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
                          <p className="flex items-center gap-1.5 text-xs font-medium text-[#B83227]">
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
                </EditorialCard>
              );
            })}
          </div>
        </section>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <EditorialCard
          tone="parchment"
          padding="md"
          data-testid="permit-documents-checklist"
          className="space-y-4 lg:col-span-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-serif text-lg font-semibold text-[#132625]">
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
            <p className="rounded-lg border border-[#132625]/12 bg-[#FBF9F4] p-3 text-xs leading-relaxed text-[#3B5250]">
              No permit filing checklist is available because entry is restricted
              for the selected traveler category. Review the alert guidance above.
            </p>
          ) : (
            <ul className="space-y-2">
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
                        "flex min-h-[44px] w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                        isChecked
                          ? "border-[#1B5E3F]/35 bg-[#1B5E3F]/[0.07]"
                          : "border-[#132625]/12 bg-[#FBF9F4] hover:border-[#132625]/25"
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors",
                          isChecked
                            ? "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4]"
                            : "border-[#132625]/30 bg-[#FFFFFF]"
                        )}
                      >
                        {isChecked ? (
                          <Check className="h-3.5 w-3.5" strokeWidth={2.25} />
                        ) : null}
                      </span>

                      <span className="min-w-0 flex-1 space-y-1">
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
                        <span className="block font-mono-num text-xs text-[#3B5250]">
                          {copyText}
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
            <div className="flex flex-col gap-2 border-t border-[#132625]/12 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#132625]">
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
        </EditorialCard>

        <EditorialCard
          tone="canvas"
          padding="md"
          data-testid="checkpost-steps-list"
          className="space-y-4 lg:col-span-6"
        >
          <div className="flex items-start gap-2">
            <MapPin
              className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div>
              <h2 className="font-serif text-lg font-semibold text-[#132625]">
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
                    "flex gap-3 py-3",
                    !isLast && "border-b border-[#132625]/10"
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#1B5E3F]/30 bg-[#1B5E3F]/10 font-mono-num text-xs font-semibold text-[#1B5E3F]"
                  >
                    {step.order}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="font-serif text-sm font-semibold text-[#132625] sm:text-base">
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
        </EditorialCard>
      </div>
    </div>
  );
}
