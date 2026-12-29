import { useMemo, useState } from "react";
import {
  Check,
  Compass,
  MapPin,
  Plus,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import * as m from "motion/react-m";
import { pothikApi } from "@/api/client";
import type { RoomMember } from "@/api/types";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { triggerLightTick, triggerSuccessPulse } from "@/design-system/haptics";
import { MonoMetric } from "@/design-system/MonoMetric";
import { EDITORIAL_EASE, useShouldDisableMotion } from "@/design-system/motion";
import { SectionHeader } from "@/design-system/SectionHeader";
import { StatusBadge } from "@/design-system/StatusBadge";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";
import {
  MEETUP_QUICK_PRESETS,
  normalizeMeetupApiResponse,
  REGIONAL_MEETUP_HUBS,
  resolveHubByName,
  solveFairMeetupOffline,
  type FairMeetupSolution,
  type MeetupOptimizationMode,
  type MemberOriginInput,
} from "./meetupSolver";

const MAX_ORIGIN_ROWS = 10;
const FALLBACK_HUB_SEQUENCE = [
  "Siliguri Junction",
  "New Jalpaiguri (NJP)",
  "Bagdogra Airport (IXB)",
  "Kurseong",
  "Kalimpong",
] as const;

export interface FairMeetupPanelProps {
  roomCode: string;
  members: readonly RoomMember[];
  guestName: string;
  isOnline: boolean;
  onAdoptTripOrigin: (hubName: string) => void;
  onProposeMeetupStop: (stopLabel: string) => void;
}

function buildInitialOriginRows(
  members: readonly RoomMember[],
  guestName: string
): MemberOriginInput[] {
  if (members.length >= 2) {
    return members.slice(0, MAX_ORIGIN_ROWS).map((member, idx) => {
      const resolved = member.origin ? resolveHubByName(member.origin) : null;
      const fallbackHub =
        FALLBACK_HUB_SEQUENCE[idx % FALLBACK_HUB_SEQUENCE.length] ??
        "Siliguri Junction";
      return {
        id: `origin-${idx + 1}`,
        memberName: member.name.trim() || `Member ${idx + 1}`,
        originLabel: resolved?.name ?? fallbackHub,
      };
    });
  }

  const firstName =
    members[0]?.name.trim() || guestName.trim() || "Member 1";
  const firstResolved = members[0]?.origin
    ? resolveHubByName(members[0].origin)
    : null;
  return [
    {
      id: "origin-1",
      memberName: firstName,
      originLabel: firstResolved?.name ?? "Siliguri Junction",
    },
    {
      id: "origin-2",
      memberName: "Member 2",
      originLabel: "New Jalpaiguri (NJP)",
    },
  ];
}

export function FairMeetupPanel({
  roomCode,
  members,
  guestName,
  isOnline,
  onAdoptTripOrigin,
  onProposeMeetupStop,
}: FairMeetupPanelProps) {
  const shouldDisableMotion = useShouldDisableMotion();
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const reduceMotion = usePreferencesStore((state) => state.reduceMotion);
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const disableMotion =
    shouldDisableMotion || trailMode || reduceMotion || highContrast;

  const [rows, setRows] = useState<MemberOriginInput[]>(() =>
    buildInitialOriginRows(members, guestName)
  );
  const [nextRowSeq, setNextRowSeq] = useState<number>(() => rows.length + 1);
  const [mode, setMode] = useState<MeetupOptimizationMode>("balanced");
  const [solution, setSolution] = useState<FairMeetupSolution | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [proposedHubIds, setProposedHubIds] = useState<Set<string>>(
    () => new Set()
  );
  const [adoptedOriginHubId, setAdoptedOriginHubId] = useState<string | null>(
    null
  );

  const hubOptions = useMemo(() => REGIONAL_MEETUP_HUBS, []);

  const handleApplyPreset = (presetId: string): void => {
    const preset = MEETUP_QUICK_PRESETS.find((item) => item.id === presetId);
    if (!preset) {
      return;
    }
    void triggerLightTick();
    const mapped = preset.origins.map((origin, idx) => ({
      id: `preset-${presetId}-${idx + 1}`,
      memberName: origin.memberName,
      originLabel: origin.originLabel,
    }));
    setRows(mapped);
    setNextRowSeq(mapped.length + 1);
    setErrorMsg(null);
    setSolution(null);
    setAdoptedOriginHubId(null);
  };

  const handleAddRow = (): void => {
    if (rows.length >= MAX_ORIGIN_ROWS) {
      return;
    }
    void triggerLightTick();
    const fallbackHub =
      FALLBACK_HUB_SEQUENCE[rows.length % FALLBACK_HUB_SEQUENCE.length] ??
      "Siliguri Junction";
    setRows((prev) => [
      ...prev,
      {
        id: `origin-${nextRowSeq}`,
        memberName: `Member ${prev.length + 1}`,
        originLabel: fallbackHub,
      },
    ]);
    setNextRowSeq((seq) => seq + 1);
  };

  const handleRemoveRow = (rowId: string): void => {
    if (rows.length <= 2) {
      return;
    }
    void triggerLightTick();
    setRows((prev) => prev.filter((row) => row.id !== rowId));
  };

  const handleUpdateRow = (
    rowId: string,
    patch: Partial<Pick<MemberOriginInput, "memberName" | "originLabel">>
  ): void => {
    setRows((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, ...patch } : row))
    );
  };

  const handleCalculate = async (
    targetMode: MeetupOptimizationMode = mode
  ): Promise<void> => {
    setErrorMsg(null);
    setIsCalculating(true);
    setAdoptedOriginHubId(null);
    void triggerLightTick();

    try {
      if (isOnline) {
        try {
          const response = await pothikApi.solveFairMeetup({
            origins: rows.map((row) => {
              const hub = resolveHubByName(row.originLabel);
              return {
                name: row.memberName.trim() || "Traveler",
                location: hub?.name ?? row.originLabel,
                lat: hub?.lat ?? null,
                lng: hub?.lng ?? null,
              };
            }),
            mode: targetMode === "shortest_total" ? "hangout" : "rally",
          });
          const normalized = normalizeMeetupApiResponse(
            response,
            rows,
            targetMode
          );
          if (normalized) {
            setSolution(normalized);
            void triggerSuccessPulse();
            return;
          }
        } catch {
          // Gracefully fall back to deterministic offline regional solver.
        }
      }

      const offlineSolution = solveFairMeetupOffline(rows, targetMode);
      setSolution(offlineSolution);
      void triggerSuccessPulse();
    } catch (err: unknown) {
      setSolution(null);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Choose at least two valid regional starting hubs to calculate a fair meet-up."
      );
    } finally {
      setIsCalculating(false);
    }
  };

  const handleProposeHub = (hubId: string, hubName: string): void => {
    void triggerSuccessPulse();
    onProposeMeetupStop(`Meet-Up: ${hubName}`);
    setProposedHubIds((prev) => {
      const next = new Set(prev);
      next.add(hubId);
      return next;
    });
  };

  const handleAdoptOrigin = (hubId: string, hubName: string): void => {
    void triggerSuccessPulse();
    onAdoptTripOrigin(hubName);
    setAdoptedOriginHubId(hubId);
  };

  return (
    <div
      className="flex min-w-0 max-w-full flex-col gap-5"
      aria-label={`Fair Meet-Up solver for room ${roomCode}`}
    >
      <EditorialCard as="section" tone="canvas" padding="md" className="min-w-0">
        <SectionHeader
          eyebrow="Fair Meet-Up Solver"
          title="Find the Fairest Rendezvous Hub"
          subtitle="Balance travel times across crew members arriving from different stations, airports, or hill towns."
        />

        <div className="mt-4 flex flex-wrap gap-2" aria-label="Quick regional scenarios">
          {MEETUP_QUICK_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleApplyPreset(preset.id)}
              className="inline-flex min-h-[44px] items-center rounded-full border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] px-3.5 text-xs font-medium text-[#132625] transition-colors hover:border-[#1B5E3F]/45 hover:bg-[#1B5E3F]/[0.08] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <ul
          data-testid="meetup-origins-list"
          className="mt-4 flex flex-col gap-2.5"
          aria-label="Crew member starting hubs"
        >
          {rows.map((row, idx) => (
            <li
              key={row.id}
              className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] p-3.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto] sm:items-end"
            >
              <div className="min-w-0">
                <label
                  htmlFor={`meetup-member-name-${row.id}`}
                  className="mb-1.5 block text-xs font-medium text-[#3B5250]"
                >
                  {`Traveler ${idx + 1}`}
                </label>
                <input
                  id={`meetup-member-name-${row.id}`}
                  type="text"
                  value={row.memberName}
                  onChange={(event) =>
                    handleUpdateRow(row.id, { memberName: event.target.value })
                  }
                  placeholder={`Member ${idx + 1}`}
                  maxLength={60}
                  className="min-h-[44px] w-full rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] px-3.5 text-base text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor={`meetup-member-origin-${row.id}`}
                  className="mb-1.5 block text-xs font-medium text-[#3B5250]"
                >
                  Starting Hub
                </label>
                <select
                  id={`meetup-member-origin-${row.id}`}
                  value={row.originLabel}
                  onChange={(event) =>
                    handleUpdateRow(row.id, { originLabel: event.target.value })
                  }
                  className="min-h-[44px] w-full rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] px-2.5 text-base text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
                >
                  {hubOptions.map((hub) => (
                    <option key={hub.id} value={hub.name}>
                      {`${hub.name} (${hub.region})`}
                    </option>
                  ))}
                </select>
              </div>

              {rows.length > 2 ? (
                <button
                  type="button"
                  aria-label={`Remove ${row.memberName || `Traveler ${idx + 1}`}`}
                  onClick={() => handleRemoveRow(row.id)}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-transparent text-[#3B5250] transition-colors hover:border-[#B83227]/30 hover:bg-[#B83227]/[0.08] hover:text-[#B83227] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B83227]"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              ) : null}
            </li>
          ))}
        </ul>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <ActionButton
            variant="ghost"
            leftIcon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
            disabled={rows.length >= MAX_ORIGIN_ROWS}
            onClick={handleAddRow}
            className="rounded-xl"
          >
            Add Traveler Origin
          </ActionButton>
        </div>

        <div className="mt-4 flex flex-col gap-3 border-t border-[color:var(--pothik-hairline)] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="group"
            aria-label="Fairness optimization mode"
            className={cn(
              "flex flex-wrap gap-1 rounded-2xl border p-1",
              highContrast
                ? "border-[#132625] bg-[#FFFFFF]"
                : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]"
            )}
          >
            {(
              [
                { id: "balanced", label: "Balanced Travel Time" },
                { id: "shortest_total", label: "Shortest Combined Drive" },
              ] as const
            ).map((option) => {
              const active = mode === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    void triggerLightTick();
                    setMode(option.id);
                    if (solution) {
                      void handleCalculate(option.id);
                    }
                  }}
                  className={cn(
                    "relative inline-flex min-h-[44px] items-center justify-center rounded-xl px-3.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm",
                    active
                      ? highContrast
                        ? "text-[#FFFFFF]"
                        : "text-[#1B5E3F]"
                      : "text-[#3B5250] hover:text-[#132625]"
                  )}
                >
                  {active ? (
                    disableMotion ? (
                      <span
                        aria-hidden="true"
                        data-static="true"
                        className={cn(
                          "absolute inset-0 rounded-xl border",
                          highContrast
                            ? "border-2 border-[#132625] bg-[#132625]"
                            : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] shadow-[var(--pothik-shadow-editorial)]"
                        )}
                      />
                    ) : (
                      <m.span
                        layoutId="pothik-meetup-mode-pill"
                        aria-hidden="true"
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                        className="absolute inset-0 rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] shadow-[var(--pothik-shadow-editorial)]"
                      />
                    )
                  ) : null}
                  <span className="relative z-10">{option.label}</span>
                </button>
              );
            })}
          </div>

          <ActionButton
            variant="primary"
            data-testid="solve-meetup-btn"
            loading={isCalculating}
            loadingLabel="Calculating"
            leftIcon={<Compass className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => {
              void handleCalculate(mode);
            }}
            className="w-full rounded-xl sm:w-auto"
          >
            Calculate Fair Meet-Up
          </ActionButton>
        </div>

        {errorMsg ? (
          <p role="alert" className="mt-2.5 text-xs font-medium text-[#B83227]">
            {errorMsg}
          </p>
        ) : null}
      </EditorialCard>

      {solution ? (
        <div
          data-testid="meetup-results-section"
          className="flex min-w-0 flex-col gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs leading-relaxed text-[#3B5250]">
              {solution.summaryNote}
            </p>
            <StatusBadge
              tone={solution.source === "live" ? "verified" : "advisory"}
              size="sm"
            >
              {solution.source === "live"
                ? "Live Corridor Calculation"
                : "Offline Regional Estimate"}
            </StatusBadge>
          </div>

          <EditorialCard
            as="article"
            tone="canvas"
            padding="md"
            data-testid="meetup-recommended-card"
            className={cn(
              "min-w-0",
              highContrast ? "border-[#132625]" : "border-[#1B5E3F]/30"
            )}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge tone="verified" size="sm">
                    Recommended Hub
                  </StatusBadge>
                  <StatusBadge tone="neutral" size="sm">
                    {solution.recommended.region}
                  </StatusBadge>
                  <span className="font-mono-num text-xs text-[#3B5250]">
                    {`${solution.recommended.elevationM} m`}
                  </span>
                </div>
                <h3 className="font-display text-xl font-semibold text-[#132625]">
                  {solution.recommended.hubName}
                </h3>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 divide-y divide-[color:var(--pothik-hairline)] rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] px-4 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-0">
              <div className="py-3 sm:px-4">
                <MonoMetric
                  label="Fairness Score"
                  value={`${solution.recommended.fairnessScore}/100`}
                  tone="verified"
                  size="sm"
                />
              </div>
              <div className="py-3 sm:px-4">
                <MonoMetric
                  label="Longest Commute"
                  value={`~${solution.recommended.maxEtaMinutes} min`}
                  size="sm"
                />
              </div>
              <div className="py-3 sm:px-4">
                <MonoMetric
                  label="Time Gap"
                  value={`${solution.recommended.spreadMinutes} min`}
                  size="sm"
                />
              </div>
            </div>

            <div
              className="mt-3.5 h-2 w-full overflow-hidden rounded-full border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]"
              aria-hidden="true"
            >
              {disableMotion ? (
                <div
                  data-testid="meetup-fairness-bar"
                  data-static="true"
                  className="h-full w-full rounded-full bg-[#1B5E3F]"
                  style={{
                    transform: `scaleX(${solution.recommended.fairnessScore / 100})`,
                    transformOrigin: "left",
                  }}
                />
              ) : (
                <m.div
                  data-testid="meetup-fairness-bar"
                  data-static="false"
                  className="h-full w-full rounded-full bg-[#1B5E3F]"
                  initial={{ scaleX: 0 }}
                  animate={{
                    scaleX: solution.recommended.fairnessScore / 100,
                  }}
                  transition={{ duration: 0.3, ease: EDITORIAL_EASE }}
                  style={{ transformOrigin: "left" }}
                />
              )}
            </div>

            <ul
              className="mt-4 flex flex-col gap-1.5 border-t border-[color:var(--pothik-hairline)] pt-3.5"
              aria-label="Per-member commute estimates"
            >
              {solution.recommended.memberLegs.map((leg, idx) => (
                <li
                  key={`${leg.memberName}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm"
                >
                  <span className="text-[#132625]">
                    <span className="font-medium">{leg.memberName}</span>
                    <span className="text-[#3B5250]">
                      {` from ${leg.originLabel}`}
                    </span>
                  </span>
                  <span className="font-mono-num font-medium text-[#132625]">
                    {`${leg.distanceKm.toFixed(1)} km · ~${leg.etaMinutes} min`}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-3.5 space-y-1 border-t border-[color:var(--pothik-hairline)] pt-3.5 text-xs leading-relaxed text-[#3B5250]">
              <p>
                <span className="font-semibold text-[#132625]">Transit: </span>
                {solution.recommended.transitNote}
              </p>
              <p>
                <span className="font-semibold text-[#132625]">
                  Stand &amp; Parking:{" "}
                </span>
                {solution.recommended.parkingAndStandNote}
              </p>
            </div>

            <div className="mt-4 flex flex-wrap gap-2.5">
              <ActionButton
                variant="primary"
                data-testid="propose-meetup-vote-btn"
                leftIcon={
                  proposedHubIds.has(solution.recommended.hubId) ? (
                    <Check className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <ThumbsUp className="h-4 w-4" strokeWidth={1.75} />
                  )
                }
                onClick={() =>
                  handleProposeHub(
                    solution.recommended.hubId,
                    solution.recommended.hubName
                  )
                }
                className="rounded-xl"
              >
                {proposedHubIds.has(solution.recommended.hubId)
                  ? "Added to Crew Votes"
                  : "Propose in Crew Votes"}
              </ActionButton>

              <ActionButton
                variant="secondary"
                data-testid="adopt-meetup-origin-btn"
                leftIcon={
                  adoptedOriginHubId === solution.recommended.hubId ? (
                    <Check className="h-4 w-4 text-[#1B5E3F]" strokeWidth={1.75} />
                  ) : (
                    <MapPin className="h-4 w-4" strokeWidth={1.75} />
                  )
                }
                onClick={() =>
                  handleAdoptOrigin(
                    solution.recommended.hubId,
                    solution.recommended.hubName
                  )
                }
                className="rounded-xl border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]"
              >
                {adoptedOriginHubId === solution.recommended.hubId
                  ? "Trip origin updated"
                  : "Set as Trip Origin"}
              </ActionButton>
            </div>
          </EditorialCard>

          {solution.alternatives.length > 0 ? (
            <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2">
              {solution.alternatives.map((alt) => {
                const proposed = proposedHubIds.has(alt.hubId);
                return (
                  <EditorialCard
                    key={alt.hubId}
                    as="article"
                    tone="parchment"
                    padding="md"
                    className="min-w-0"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h4 className="font-display text-base font-semibold text-[#132625]">
                          {alt.hubName}
                        </h4>
                        <p className="text-xs text-[#3B5250]">{alt.region}</p>
                      </div>
                      <StatusBadge tone="neutral" mono size="sm">
                        {`${alt.fairnessScore}/100`}
                      </StatusBadge>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-4 font-mono-num text-xs text-[#3B5250]">
                      <span>{`Longest ~${alt.maxEtaMinutes} min`}</span>
                      <span>{`Combined ~${alt.totalEtaMinutes} min`}</span>
                    </div>

                    <div className="mt-3">
                      <ActionButton
                        variant="secondary"
                        leftIcon={
                          proposed ? (
                            <Check className="h-4 w-4 text-[#1B5E3F]" strokeWidth={1.75} />
                          ) : (
                            <ThumbsUp className="h-4 w-4" strokeWidth={1.75} />
                          )
                        }
                        onClick={() => handleProposeHub(alt.hubId, alt.hubName)}
                        className="rounded-xl border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)]"
                      >
                        {proposed
                          ? "Added to Crew Votes"
                          : "Propose in Crew Votes"}
                      </ActionButton>
                    </div>
                  </EditorialCard>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
