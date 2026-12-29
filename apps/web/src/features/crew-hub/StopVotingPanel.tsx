import { useState, type FormEvent } from "react";
import { Plus, ThumbsDown, ThumbsUp } from "lucide-react";
import * as m from "motion/react-m";
import type { StopVoteEntry } from "@/api/types";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { triggerLightTick } from "@/design-system/haptics";
import { EDITORIAL_EASE, useShouldDisableMotion } from "@/design-system/motion";
import { StatusBadge } from "@/design-system/StatusBadge";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";

export interface CandidateStopItem {
  id: string;
  label: string;
  subtitle?: string;
}

export interface StopVotingPanelProps {
  roomCode: string;
  voterName: string;
  stops: readonly CandidateStopItem[];
  stopVotes: Record<string, StopVoteEntry>;
  onCastVote: (stopId: string, stopLabel: string, vote: "in" | "skip") => void;
  onProposeStop: (stopLabel: string) => void;
}

interface StopTallySummary {
  inVoters: string[];
  skipVoters: string[];
  inCount: number;
  skipCount: number;
  inRatio: number;
  myVote: "in" | "skip" | null;
  hasConsensus: boolean;
}

function computeStopTally(
  stopId: string,
  stopVotes: Record<string, StopVoteEntry>,
  activeVoterName: string
): StopTallySummary {
  const byVoter = new Map<string, { displayName: string; vote: "in" | "skip" }>();
  const targetStop = stopId.trim().toLowerCase();

  for (const entry of Object.values(stopVotes)) {
    if (entry.stop_id.trim().toLowerCase() !== targetStop) {
      continue;
    }
    const cleanVoter = entry.voter.trim();
    if (!cleanVoter) {
      continue;
    }
    byVoter.set(cleanVoter.toLowerCase(), {
      displayName: cleanVoter,
      vote: entry.vote,
    });
  }

  const inVoters: string[] = [];
  const skipVoters: string[] = [];
  for (const record of byVoter.values()) {
    if (record.vote === "in") {
      inVoters.push(record.displayName);
    } else {
      skipVoters.push(record.displayName);
    }
  }

  const inCount = inVoters.length;
  const skipCount = skipVoters.length;
  const total = inCount + skipCount;
  const inRatio = total > 0 ? inCount / total : 0;
  const normalizedSelf = activeVoterName.trim().toLowerCase();
  const selfRecord =
    normalizedSelf.length > 0 ? byVoter.get(normalizedSelf) : undefined;

  return {
    inVoters,
    skipVoters,
    inCount,
    skipCount,
    inRatio,
    myVote: selfRecord?.vote ?? null,
    hasConsensus: inCount > skipCount && inCount >= 2,
  };
}

export function StopVotingPanel({
  roomCode,
  voterName,
  stops,
  stopVotes,
  onCastVote,
  onProposeStop,
}: StopVotingPanelProps) {
  const shouldDisableMotion = useShouldDisableMotion();
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const reduceMotion = usePreferencesStore((state) => state.reduceMotion);
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const disableMotion =
    shouldDisableMotion || trailMode || reduceMotion || highContrast;
  const [stopDraft, setStopDraft] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);

  const handlePropose = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const trimmed = stopDraft.trim().replace(/\s+/g, " ");
    if (trimmed.length === 0) {
      setDraftError("Enter a viewpoint, cafe, or detour name to propose.");
      return;
    }
    setDraftError(null);
    void triggerLightTick();
    onProposeStop(trimmed.slice(0, 80));
    setStopDraft("");
  };

  return (
    <EditorialCard
      as="section"
      tone="canvas"
      padding="md"
      aria-label={`Stop voting for room ${roomCode}`}
      className="min-w-0"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[color:var(--pothik-hairline)] pb-3.5">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold text-[#132625]">
            Stop Voting
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed text-[#3B5250]">
            Vote In or Skip on viewpoints, cafes, and detours. Changes save offline and merge automatically.
          </p>
        </div>
        <StatusBadge tone="neutral" mono size="sm">
          {`${stops.length} stops`}
        </StatusBadge>
      </div>

      <form onSubmit={handlePropose} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
        <div className="min-w-0 flex-1">
          <label
            htmlFor="propose-stop-input"
            className="mb-1.5 block text-xs font-medium text-[#3B5250]"
          >
            Suggest a stop or detour
          </label>
          <input
            id="propose-stop-input"
            type="text"
            value={stopDraft}
            onChange={(event) => {
              setStopDraft(event.target.value);
              if (draftError) {
                setDraftError(null);
              }
            }}
            placeholder="e.g., Glenary's Breakfast"
            maxLength={80}
            className="min-h-[44px] w-full rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] px-3.5 text-base text-[#132625] placeholder:text-[#3B5250]/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
          />
        </div>
        <div className="sm:self-end">
          <ActionButton
            type="submit"
            variant="secondary"
            leftIcon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
            className="w-full rounded-xl border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] sm:w-auto"
          >
            Add Stop
          </ActionButton>
        </div>
      </form>

      {draftError ? (
        <p role="alert" className="mt-1.5 text-xs font-medium text-[#B83227]">
          {draftError}
        </p>
      ) : null}

      <ul className="mt-4 flex flex-col gap-3">
        {stops.map((stop) => {
          const tally = computeStopTally(stop.id, stopVotes, voterName);

          return (
            <li
              key={stop.id}
              data-testid={`stop-vote-card-${stop.id}`}
              className="min-w-0 rounded-2xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] p-4 shadow-[var(--pothik-shadow-editorial)]"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-base font-semibold text-[#132625]">
                    {stop.label}
                  </h3>
                  {stop.subtitle ? (
                    <p className="mt-0.5 text-xs text-[#3B5250]">
                      {stop.subtitle}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {tally.hasConsensus ? (
                    <StatusBadge tone="verified" size="sm">
                      Crew Consensus
                    </StatusBadge>
                  ) : null}
                  <span className="font-mono-num text-xs font-medium text-[#3B5250]">
                    {`${tally.inCount} In · ${tally.skipCount} Skip`}
                  </span>
                </div>
              </div>

              <div
                className="mt-3 h-2 w-full overflow-hidden rounded-full border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]"
                aria-hidden="true"
              >
                {disableMotion ? (
                  <div
                    data-testid={`stop-tally-bar-${stop.id}`}
                    data-static="true"
                    className="h-full w-full rounded-full bg-[#1B5E3F]"
                    style={{
                      transform: `scaleX(${tally.inRatio})`,
                      transformOrigin: "left",
                    }}
                  />
                ) : (
                  <m.div
                    data-testid={`stop-tally-bar-${stop.id}`}
                    data-static="false"
                    className="h-full w-full rounded-full bg-[#1B5E3F]"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: tally.inRatio }}
                    transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                    style={{ transformOrigin: "left" }}
                  />
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-pressed={tally.myVote === "in"}
                  onClick={() => {
                    void triggerLightTick();
                    onCastVote(stop.id, stop.label, "in");
                  }}
                  className={cn(
                    "inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                    tally.myVote === "in"
                      ? "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4]"
                      : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] text-[#132625] hover:border-[#1B5E3F]/45 hover:bg-[#1B5E3F]/[0.08]"
                  )}
                >
                  <ThumbsUp className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>In</span>
                </button>

                <button
                  type="button"
                  aria-pressed={tally.myVote === "skip"}
                  onClick={() => {
                    void triggerLightTick();
                    onCastVote(stop.id, stop.label, "skip");
                  }}
                  className={cn(
                    "inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B83227]",
                    tally.myVote === "skip"
                      ? "border-[#B83227] bg-[#B83227] text-[#FBF9F4]"
                      : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] text-[#132625] hover:border-[#B83227]/45 hover:bg-[#B83227]/[0.08]"
                  )}
                >
                  <ThumbsDown className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Skip</span>
                </button>

                {tally.inVoters.length > 0 ? (
                  <span className="text-xs font-medium text-[#1B5E3F]">
                    {`In: ${tally.inVoters.join(", ")}`}
                  </span>
                ) : null}
                {tally.skipVoters.length > 0 ? (
                  <span className="text-xs font-medium text-[#B83227]">
                    {`Skip: ${tally.skipVoters.join(", ")}`}
                  </span>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </EditorialCard>
  );
}
