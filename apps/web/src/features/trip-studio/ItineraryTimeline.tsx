import {
  BedDouble,
  Clock,
  Lock,
  RefreshCw,
  Sun,
  Sunrise,
  Sunset,
  Unlock,
  Wallet,
} from "lucide-react";
import type { DisplayCurrency } from "@/api/types";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { EmptyState } from "@/design-system/EmptyState";
import { triggerLightTick } from "@/design-system/haptics";
import { StaggerItem, StaggerList } from "@/design-system/motion";
import { SectionHeader } from "@/design-system/SectionHeader";
import { StatusBadge, type StatusBadgeTone } from "@/design-system/StatusBadge";
import { cn } from "@/utils/cn";
import { formatDisplayMoney } from "@/utils/money";
import {
  formatEtaLabel,
  type NormalizedItineraryDay,
  type RushLevel,
  type TimeBlockSlot,
} from "./itineraryNormalizer";

export interface ItineraryTimelineProps {
  days: readonly NormalizedItineraryDay[];
  lockedDays: readonly number[];
  onToggleLockDay: (dayNumber: number) => void;
  onTriggerReplan: (reason: "weather" | "pace" | "budget") => void;
  isReplanning: boolean;
  replanNotice?: string | null;
  totalInr: number;
  displayCurrency: DisplayCurrency;
  onOpenCostBreakdown: () => void;
}

const RUSH_TONES: Record<RushLevel, StatusBadgeTone> = {
  Low: "verified",
  Moderate: "advisory",
  Peak: "alert",
};

function renderSlotIcon(slot: TimeBlockSlot) {
  switch (slot) {
    case "Morning":
      return (
        <Sunrise
          className="h-3.5 w-3.5 shrink-0 text-[#9A5B10]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
    case "Afternoon":
      return (
        <Sun
          className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
    case "Evening":
      return (
        <Sunset
          className="h-3.5 w-3.5 shrink-0 text-[#3B5250]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
  }
}

export function ItineraryTimeline({
  days,
  lockedDays,
  onToggleLockDay,
  onTriggerReplan,
  isReplanning,
  replanNotice,
  totalInr,
  displayCurrency,
  onOpenCostBreakdown,
}: ItineraryTimelineProps) {
  const lockedSet = new Set(lockedDays);
  const lockedCount = days.filter((day) => lockedSet.has(day.dayNumber)).length;

  const handleToggleLock = (dayNumber: number) => {
    void triggerLightTick();
    onToggleLockDay(dayNumber);
  };

  const handleReplanClick = () => {
    void triggerLightTick();
    onTriggerReplan("weather");
  };

  const handleCostClick = () => {
    void triggerLightTick();
    onOpenCostBreakdown();
  };

  return (
    <section
      aria-label="Day-by-day itinerary timeline"
      className="space-y-4 border-t border-[color:var(--pothik-hairline)] pt-6"
    >
      <SectionHeader
        as="h2"
        eyebrow="Day-by-Day Schedule"
        title="Itinerary & Stop Locking"
        subtitle="Lock confirmed days so mid-trip weather or pace changes only adapt remaining legs."
        action={
          <ActionButton
            variant="secondary"
            onClick={handleCostClick}
            leftIcon={<Wallet className="h-4 w-4" strokeWidth={1.75} />}
          >
            Inspect Cost Breakdown
          </ActionButton>
        }
      />

      <EditorialCard tone="parchment" padding="sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              tone={lockedCount > 0 ? "verified" : "neutral"}
              mono
              size="sm"
            >
              {lockedCount === 0
                ? "No days locked"
                : lockedCount === 1
                  ? "1 day locked"
                  : `${lockedCount} days locked`}
            </StatusBadge>
            <span className="font-mono-num text-xs text-[#3B5250]">
              Est. total {formatDisplayMoney(totalInr, displayCurrency)}
            </span>
          </div>

          <ActionButton
            variant="secondary"
            loading={isReplanning}
            loadingLabel="Adapting..."
            disabled={days.length === 0}
            onClick={handleReplanClick}
            leftIcon={<RefreshCw className="h-4 w-4" strokeWidth={1.75} />}
          >
            Adapt Remaining Days
          </ActionButton>
        </div>

        {replanNotice ? (
          <p
            role="status"
            aria-live="polite"
            className="mt-2.5 border-t border-[color:var(--pothik-hairline)] pt-2.5 text-xs leading-relaxed text-[#132625]"
          >
            {replanNotice}
          </p>
        ) : null}
      </EditorialCard>

      {days.length === 0 ? (
        <EmptyState
          title="No schedule built yet"
          description="Choose a corridor above to build your day-by-day hill schedule."
        />
      ) : (
        <StaggerList as="div" className="relative space-y-4">
          {days.length > 1 ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-7 bottom-7 left-[11px] w-px bg-[#E2DACB]"
            />
          ) : null}

          {days.map((day, index) => {
            const isLocked = lockedSet.has(day.dayNumber);

            return (
              <StaggerItem
                key={day.dayNumber}
                index={index}
                className="relative pl-8"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute top-6 left-[6px] h-[11px] w-[11px] rounded-full border-2 border-[#1B5E3F]",
                    isLocked ? "bg-[#1B5E3F]" : "bg-[#FFFFFF]"
                  )}
                />

                <EditorialCard
                  as="article"
                  tone={isLocked ? "emerald" : "canvas"}
                  padding="md"
                  data-testid={`itinerary-day-${day.dayNumber}`}
                  data-locked={isLocked ? "true" : "false"}
                  className="min-w-0"
                >
                  <div className="space-y-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge
                            tone={isLocked ? "verified" : "neutral"}
                            mono
                            size="sm"
                          >
                            {`Day ${day.dayNumber}`}
                          </StatusBadge>
                          <StatusBadge tone={RUSH_TONES[day.rushLevel]} size="sm">
                            {`${day.rushLevel} Rush`}
                          </StatusBadge>
                        </div>
                        <h3 className="font-display text-base font-semibold leading-snug text-[#132625] sm:text-lg">
                          {day.title}
                        </h3>
                      </div>

                      <button
                        type="button"
                        aria-pressed={isLocked}
                        onClick={() => handleToggleLock(day.dayNumber)}
                        className={cn(
                          "inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                          isLocked
                            ? "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4] hover:bg-[#154B32]"
                            : "border-[color:var(--pothik-hairline)] bg-[#FBF9F4] text-[#132625] hover:border-[#1B5E3F]/40 hover:bg-[#F1ECE1]"
                        )}
                      >
                        {isLocked ? (
                          <Lock
                            className="h-3.5 w-3.5 shrink-0"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        ) : (
                          <Unlock
                            className="h-3.5 w-3.5 shrink-0 text-[#3B5250]"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        )}
                        <span>
                          {isLocked
                            ? `Day ${day.dayNumber} Locked`
                            : `Lock Day ${day.dayNumber}`}
                        </span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-y border-[color:var(--pothik-hairline)] py-2.5 text-xs text-[#3B5250]">
                      <span className="inline-flex items-center gap-1.5 font-mono-num">
                        <Clock
                          className="h-3.5 w-3.5 shrink-0"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        {formatEtaLabel(day.transitEtaMinutes)}
                      </span>
                      <span className="font-mono-num font-semibold text-[#132625]">
                        {formatDisplayMoney(day.estimatedInr, displayCurrency)}
                      </span>
                    </div>

                    <ol className="space-y-3.5 border-l border-[color:var(--pothik-hairline)] pl-4">
                      {day.blocks.map((block) => (
                        <li
                          key={`${day.dayNumber}-${block.slot}`}
                          className="relative space-y-0.5"
                        >
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute top-[7px] -left-[20px] h-[7px] w-[7px] rounded-full bg-[#1B5E3F]/60"
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            {renderSlotIcon(block.slot)}
                            <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#3B5250]">
                              {block.slot}
                            </span>
                            {block.etaText ? (
                              <span className="font-mono-num rounded-full border border-[color:var(--pothik-hairline)] bg-[#F1ECE1] px-2 py-0.5 text-[11px] text-[#3B5250]">
                                {block.etaText}
                              </span>
                            ) : null}
                          </div>
                          <p className="text-sm font-medium leading-snug text-[#132625]">
                            {block.title}
                          </p>
                          <p className="text-xs leading-relaxed text-[#3B5250]">
                            {block.detail}
                          </p>
                        </li>
                      ))}
                    </ol>

                    {day.stayHint ? (
                      <div className="flex items-center gap-2 border-t border-[color:var(--pothik-hairline)] pt-2.5 text-xs text-[#3B5250]">
                        <BedDouble
                          className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span className="truncate">Overnight: {day.stayHint}</span>
                      </div>
                    ) : null}
                  </div>
                </EditorialCard>
              </StaggerItem>
            );
          })}
        </StaggerList>
      )}
    </section>
  );
}
