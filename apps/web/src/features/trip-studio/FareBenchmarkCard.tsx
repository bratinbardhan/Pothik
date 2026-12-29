import { Car, Info, ShieldCheck, Users } from "lucide-react";
import type {
  DisplayCurrency,
  FareBenchmarkResponse,
  FareTierEstimate,
} from "@/api/types";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { MonoMetric } from "@/design-system/MonoMetric";
import { SectionHeader } from "@/design-system/SectionHeader";
import { ShimmerSkeleton } from "@/design-system/ShimmerSkeleton";
import { StatusBadge } from "@/design-system/StatusBadge";
import { cn } from "@/utils/cn";
import { formatDisplayMoney } from "@/utils/money";

export interface FareBenchmarkCardProps {
  data: FareBenchmarkResponse | null;
  loading: boolean;
  displayCurrency: DisplayCurrency;
  onSelectFareBudget?: (suggestedInr: number) => void;
}

function formatTierCount(tier: FareTierEstimate, travelers: number): string {
  if (tier.unit_basis === "per_seat") {
    const seatLabel = `${travelers} ${travelers === 1 ? "seat" : "seats"}`;
    return tier.stand_name ? `${seatLabel} · ${tier.stand_name}` : seatLabel;
  }
  const vehicleLabel = `${tier.vehicles_needed} ${tier.vehicles_needed === 1 ? "vehicle" : "vehicles"}`;
  return `${vehicleLabel} (${travelers} pax)`;
}

export function FareBenchmarkCard({
  data,
  loading,
  displayCurrency,
  onSelectFareBudget,
}: FareBenchmarkCardProps) {
  if (loading && !data) {
    return (
      <ShimmerSkeleton
        label="Loading regional syndicate fares"
        variant="card"
      />
    );
  }

  if (!data) {
    return (
      <EditorialCard
        tone="parchment"
        padding="md"
        data-testid="fare-benchmark-fallback"
      >
        <div className="flex items-start gap-3">
          <Car
            className="mt-0.5 h-5 w-5 shrink-0 text-[#3B5250]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="space-y-1">
            <h3 className="font-serif text-base font-semibold text-[#132625]">
              Syndicate Fare Benchmark
            </h3>
            <p className="text-xs leading-relaxed text-[#3B5250]">
              Fare comparisons load automatically when regional benchmarks are
              reachable.
            </p>
          </div>
        </div>
      </EditorialCard>
    );
  }

  const recommendedTier = data.tiers.find(
    (tier) => tier.tier_id === data.recommended_tier
  );
  const recommendedMaxInr =
    recommendedTier &&
    recommendedTier.available &&
    typeof recommendedTier.total_max_inr === "number" &&
    recommendedTier.total_max_inr > 0
      ? recommendedTier.total_max_inr
      : null;

  return (
    <EditorialCard
      tone="canvas"
      padding="md"
      data-testid="fare-benchmark-card"
      className="space-y-4"
    >
      <SectionHeader
        as="h3"
        eyebrow="Syndicate Fare Benchmark"
        title={`${data.origin} to ${data.destination}`}
        subtitle={`${data.distance_km} km · ~${data.typical_duration_min} mins typical hill transit`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              tone={data.season_multiplier > 1 ? "advisory" : "neutral"}
              mono
            >
              {`${data.season_label} (${data.season_multiplier}x)`}
            </StatusBadge>
            {data.is_estimated_fallback ? (
              <StatusBadge tone="advisory">Estimated Band</StatusBadge>
            ) : null}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3 lg:grid-cols-1">
        {data.tiers.map((tier) => {
          const isRecommended = tier.tier_id === data.recommended_tier;
          const totalMin = tier.total_min_inr ?? 0;
          const totalMax = tier.total_max_inr ?? 0;
          const personMin = tier.per_person_min_inr ?? 0;
          const personMax = tier.per_person_max_inr ?? 0;

          return (
            <article
              key={tier.tier_id}
              data-tier-id={tier.tier_id}
              data-recommended={isRecommended ? "true" : "false"}
              className={cn(
                "flex min-w-0 flex-col justify-between gap-3 rounded-xl border p-3.5",
                !tier.available
                  ? "border-[#132625]/12 bg-[#F1ECE1]/70 text-[#3B5250]"
                  : isRecommended
                    ? "border-[#1B5E3F]/40 bg-[#1B5E3F]/[0.06]"
                    : "border-[#132625]/12 bg-[#FFFFFF]"
              )}
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h4 className="font-serif text-sm font-semibold text-[#132625]">
                    {tier.label}
                  </h4>
                  {!tier.available ? (
                    <StatusBadge tone="neutral" size="sm">
                      Not Permitted / Unavailable
                    </StatusBadge>
                  ) : isRecommended ? (
                    <StatusBadge tone="verified" size="sm">
                      Recommended
                    </StatusBadge>
                  ) : null}
                </div>

                {tier.available ? (
                  <div className="space-y-1">
                    <p className="font-mono-num text-base font-semibold tracking-tight text-[#132625]">
                      {`${formatDisplayMoney(totalMin, displayCurrency)} - ${formatDisplayMoney(totalMax, displayCurrency)}`}
                    </p>
                    <p className="font-mono-num text-xs text-[#3B5250]">
                      {`${formatDisplayMoney(personMin, displayCurrency)} - ${formatDisplayMoney(personMax, displayCurrency)} / person`}
                    </p>
                  </div>
                ) : (
                  <p className="font-mono-num text-xs font-medium text-[#3B5250]">
                    Authorized local fleet only
                  </p>
                )}
              </div>

              <div className="space-y-1.5 border-t border-[#132625]/10 pt-2.5">
                {tier.available ? (
                  <p className="flex items-center gap-1.5 text-xs font-medium text-[#132625]">
                    <Users
                      className="h-3.5 w-3.5 shrink-0 text-[#3B5250]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 truncate">
                      {formatTierCount(tier, data.travelers)}
                    </span>
                  </p>
                ) : null}
                <p className="text-xs leading-relaxed text-[#3B5250]">
                  {tier.notes}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      {data.cross_border_wb_sk && data.rangpo_split_inr ? (
        <EditorialCard
          tone="muga"
          padding="sm"
          data-testid="rangpo-handoff-split"
        >
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-serif text-sm font-semibold text-[#132625]">
                {`${data.rangpo_split_inr.handoff_hub} WB-SK Syndicate Handoff Split`}
              </p>
              <StatusBadge tone="advisory" size="sm">
                Cross-Border Transfer
              </StatusBadge>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <MonoMetric
                label="WB Leg SUV"
                value={formatDisplayMoney(
                  data.rangpo_split_inr.wb_leg_suv_inr,
                  displayCurrency
                )}
                size="sm"
              />
              <MonoMetric
                label="SK Leg SUV"
                value={formatDisplayMoney(
                  data.rangpo_split_inr.sk_leg_suv_inr,
                  displayCurrency
                )}
                size="sm"
              />
              <MonoMetric
                label="Combined SUV"
                value={formatDisplayMoney(
                  data.rangpo_split_inr.total_suv_inr,
                  displayCurrency
                )}
                tone="advisory"
                size="sm"
              />
            </div>
            <p className="text-xs leading-relaxed text-[#3B5250]">
              {data.rangpo_split_inr.handoff_wait_note}
            </p>
          </div>
        </EditorialCard>
      ) : null}

      <div className="flex flex-col gap-3 rounded-lg border border-[#132625]/12 bg-[#F1ECE1] p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="space-y-1 text-xs leading-relaxed text-[#3B5250]">
            <p className="font-medium text-[#132625]">
              {data.anti_overcharge_tip}
            </p>
            <p className="flex items-start gap-1.5">
              <Info
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3B5250]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>{data.recommended_reason}</span>
            </p>
          </div>
        </div>

        {onSelectFareBudget && recommendedMaxInr !== null ? (
          <ActionButton
            variant="secondary"
            onClick={() => onSelectFareBudget(recommendedMaxInr)}
            className="shrink-0"
          >
            Apply Fare to Budget
          </ActionButton>
        ) : null}
      </div>
    </EditorialCard>
  );
}
