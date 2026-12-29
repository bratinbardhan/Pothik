import { useState, type FormEvent } from "react";
import { Sparkles } from "lucide-react";
import { pothikApi } from "@/api/client";
import type { BudgetOptionsResponse } from "@/api/types";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { triggerSuccessPulse } from "@/design-system/haptics";
import { StatusBadge } from "@/design-system/StatusBadge";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { useTripStore } from "@/store/useTripStore";
import { cn } from "@/utils/cn";
import { normalizeTravelerProfile } from "@/utils/urlSync";
import {
  departureHourToFloat,
  fromBackendFoodPref,
  toBackendFoodPref,
} from "./fixMapper";
import { parseVibePromptLocally, type ParsedLocalVibe } from "./vibeFallback";

export interface VibePromptCardProps {
  onBudgetOptions?: (next: BudgetOptionsResponse) => void;
  embedded?: boolean;
}

function hasParsedFields(parsed: ParsedLocalVibe): boolean {
  return Object.keys(parsed).length > 0;
}

function buildOfflineSummary(parsed: ParsedLocalVibe): string {
  const parts: string[] = [];
  if (parsed.origin && parsed.destination) {
    parts.push(`${parsed.origin} to ${parsed.destination}`);
  } else if (parsed.destination) {
    parts.push(parsed.destination);
  } else if (parsed.origin) {
    parts.push(`from ${parsed.origin}`);
  }
  if (parsed.days !== undefined) {
    parts.push(`${parsed.days} ${parsed.days === 1 ? "day" : "days"}`);
  }
  if (parsed.travelers !== undefined) {
    parts.push(`${parsed.travelers} pax`);
  }
  if (parsed.budgetInr !== undefined) {
    parts.push(`INR ${parsed.budgetInr.toLocaleString("en-IN")}`);
  }
  if (parsed.profile) {
    parts.push(parsed.profile);
  }
  return parts.length > 0
    ? `Updated offline: ${parts.join(", ")}.`
    : "Include a hill town, days, travelers, or budget to autofill.";
}

export function VibePromptCard({
  onBudgetOptions,
  embedded = false,
}: VibePromptCardProps) {
  const origin = useTripStore((state) => state.origin);
  const destination = useTripStore((state) => state.destination);
  const days = useTripStore((state) => state.days);
  const travelers = useTripStore((state) => state.travelers);
  const budgetInr = useTripStore((state) => state.budgetInr);
  const profile = useTripStore((state) => state.profile);
  const diet = useTripStore((state) => state.diet);
  const travelMonth = useTripStore((state) => state.travelMonth);
  const departureHour = useTripStore((state) => state.departureHour);
  const setTripParams = useTripStore((state) => state.setTripParams);

  const isOnline = useConnectivityStore((state) => state.isOnline);

  const [prompt, setPrompt] = useState("");
  const [isParsing, setIsParsing] = useState(false);
  const [feedback, setFeedback] = useState<{
    badge: "Applied from Vibe" | "Applied Offline" | null;
    tone: "emerald" | "advisory";
    message: string;
  } | null>(null);

  const applyOfflineFallback = (text: string): void => {
    const localParsed = parseVibePromptLocally(text);
    if (!hasParsedFields(localParsed)) {
      setFeedback({
        badge: null,
        tone: "advisory",
        message:
          "Could not spot a regional destination, days, or budget. Adjust the controls below directly.",
      });
      return;
    }

    setTripParams({
      ...(localParsed.origin ? { origin: localParsed.origin } : {}),
      ...(localParsed.destination
        ? { destination: localParsed.destination }
        : {}),
      ...(localParsed.days !== undefined ? { days: localParsed.days } : {}),
      ...(localParsed.travelers !== undefined
        ? { travelers: localParsed.travelers }
        : {}),
      ...(localParsed.budgetInr !== undefined
        ? { budgetInr: localParsed.budgetInr }
        : {}),
      ...(localParsed.profile ? { profile: localParsed.profile } : {}),
      ...(localParsed.diet ? { diet: localParsed.diet } : {}),
      ...(localParsed.travelMonth !== undefined
        ? { travelMonth: localParsed.travelMonth }
        : {}),
    });

    void triggerSuccessPulse();
    setFeedback({
      badge: "Applied Offline",
      tone: "advisory",
      message: buildOfflineSummary(localParsed),
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = prompt.trim();
    if (trimmed.length === 0 || isParsing) {
      return;
    }

    setIsParsing(true);
    setFeedback(null);

    try {
      if (!isOnline) {
        applyOfflineFallback(trimmed);
        return;
      }

      const response = await pothikApi.parseVibePlan({
        prompt: trimmed,
        origin,
        days,
        travelers,
        budget_inr: budgetInr,
        age_group: profile,
        food_pref: toBackendFoodPref(diet),
        travel_month: travelMonth,
        departure_hour: departureHourToFloat(departureHour),
      });

      const parsed = response.parsed_intent ?? response.parsed;
      const localHints = parseVibePromptLocally(trimmed);
      const nextProfile = normalizeTravelerProfile(parsed.age_group);
      const nextBudget = parsed.total_budget_inr || parsed.budget_inr;

      setTripParams({
        origin: parsed.origin || localHints.origin || origin,
        destination:
          parsed.target_destination ?? localHints.destination ?? destination,
        days: parsed.days,
        travelers: parsed.travelers,
        budgetInr: nextBudget,
        profile: nextProfile ?? localHints.profile ?? profile,
        diet: fromBackendFoodPref(parsed.food_pref),
        ...(localHints.travelMonth !== undefined
          ? { travelMonth: localHints.travelMonth }
          : {}),
      });

      if (onBudgetOptions && response.options.length > 0) {
        onBudgetOptions({
          query: {
            origin: parsed.origin || origin,
            destination: parsed.target_destination ?? destination,
            days: parsed.days,
            travelers: parsed.travelers,
            budget_inr: nextBudget,
          },
          options: response.options,
          budget_fit: response.budget_fit,
          requested_destination_fit: response.requested_destination_fit,
          within_budget_alternatives: response.within_budget_alternatives,
        });
      }

      void triggerSuccessPulse();
      setFeedback({
        badge: "Applied from Vibe",
        tone: "emerald",
        message: `Updated trip to ${parsed.origin || origin} to ${parsed.target_destination ?? destination} for ${parsed.days} days and ${parsed.travelers} travelers.`,
      });
    } catch {
      applyOfflineFallback(trimmed);
    } finally {
      setIsParsing(false);
    }
  };

  const formContent = (
    <form
      onSubmit={(event) => {
        void handleSubmit(event);
      }}
      className={embedded ? "space-y-2.5" : "space-y-3"}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor="vibe-prompt-input"
          className="flex items-center gap-1.5 font-mono text-xs font-medium uppercase tracking-wider text-[#3B5250]"
        >
          <Sparkles
            className="h-3.5 w-3.5 text-[#9A5B10]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          Describe Your Trip
        </label>
        {feedback?.badge ? (
          <StatusBadge
            tone={feedback.tone === "emerald" ? "verified" : "advisory"}
            size="sm"
          >
            {feedback.badge}
          </StatusBadge>
        ) : null}
      </div>
      <p className="text-xs text-[#3B5250]">
        Describe your hill trip in plain words to autofill destination, days,
        travelers, budget, and month.
      </p>
      <div
        className={cn(
          "flex flex-col gap-2 sm:flex-row",
          embedded && "sm:items-center"
        )}
      >
        <input
          id="vibe-prompt-input"
          data-testid="vibe-prompt-input"
          type="text"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="e.g., 4 days in Gangtok for 4 friends under 32k in December"
          className={
            embedded
              ? "min-h-[44px] min-w-0 flex-1 rounded-xl border border-[color:var(--pothik-hairline)] bg-[#FBF9F4] px-3.5 py-2 text-base text-[#132625] placeholder:text-[#3B5250]/70 transition-colors focus:border-[#1B5E3F] focus:bg-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
              : "min-h-[44px] min-w-0 flex-1 rounded-lg border border-[#132625]/15 bg-[#FFFFFF] px-3 py-2 text-sm text-[#132625] placeholder:text-[#3B5250]/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
          }
        />
        <ActionButton
          type="submit"
          data-testid="apply-vibe-btn"
          variant="secondary"
          loading={isParsing}
          loadingLabel="Reading..."
          disabled={prompt.trim().length === 0}
          className={
            embedded ? "min-h-[44px] w-full shrink-0 sm:w-auto" : "shrink-0"
          }
        >
          Parse Vibe
        </ActionButton>
      </div>
      {feedback ? (
        <p
          role="status"
          className={cn(
            "text-xs leading-relaxed",
            feedback.tone === "emerald"
              ? "text-[#1B5E3F]"
              : "text-[#9A5B10]"
          )}
        >
          {feedback.message}
        </p>
      ) : null}
    </form>
  );

  if (embedded) {
    return (
      <section
        aria-label="Plain-language trip intake"
        data-testid="vibe-prompt-card"
        className="border-t border-[color:var(--pothik-hairline)] pt-4"
      >
        {formContent}
      </section>
    );
  }

  return (
    <EditorialCard
      tone="canvas"
      padding="md"
      aria-label="Plain-language trip intake"
      data-testid="vibe-prompt-card"
    >
      {formContent}
    </EditorialCard>
  );
}
