import * as m from "motion/react-m";
import { BedDouble, Car, FileCheck2, Utensils } from "lucide-react";
import type { DisplayCurrency } from "@/api/types";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { MonoMetric } from "@/design-system/MonoMetric";
import {
  AnimatedNumber,
  EDITORIAL_EASE,
  useShouldDisableMotion,
} from "@/design-system/motion";
import { TactileBottomSheet } from "@/design-system/TactileBottomSheet";
import { formatDisplayMoney } from "@/utils/money";
import type {
  CostBreakdownCategory,
  NormalizedCostBreakdown,
} from "./itineraryNormalizer";

export interface CostBreakdownSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  breakdown: NormalizedCostBreakdown;
  displayCurrency: DisplayCurrency;
}

const BAR_COLORS: Record<CostBreakdownCategory["id"], string> = {
  stay: "#1B5E3F",
  transport: "#C97A1B",
  food: "#132625",
  permits: "#3B5250",
};

function renderCategoryIcon(id: CostBreakdownCategory["id"]) {
  switch (id) {
    case "stay":
      return (
        <BedDouble
          className="h-4 w-4 shrink-0 text-[#1B5E3F]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
    case "transport":
      return (
        <Car
          className="h-4 w-4 shrink-0 text-[#9A5B10]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
    case "food":
      return (
        <Utensils
          className="h-4 w-4 shrink-0 text-[#132625]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
    case "permits":
      return (
        <FileCheck2
          className="h-4 w-4 shrink-0 text-[#3B5250]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
  }
}

export default function CostBreakdownSheet({
  open,
  onOpenChange,
  breakdown,
  displayCurrency,
}: CostBreakdownSheetProps) {
  const disableMotion = useShouldDisableMotion();

  return (
    <TactileBottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="INR Cost Breakdown"
      description="Transparent shared and per-person estimate across Stay, Transport, Food, and Permits."
      footer={
        <div className="space-y-3">
          <p className="text-[11px] leading-relaxed text-[#3B5250]">
            All cost arithmetic is calculated in INR. Display currency conversion is approximate for viewing only.
          </p>
          <div className="flex justify-end">
            <ActionButton variant="secondary" onClick={() => onOpenChange(false)}>
              Done
            </ActionButton>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <EditorialCard tone="parchment" padding="md">
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-medium text-[#3B5250]">
                Trip Total
              </span>
              <AnimatedNumber
                value={breakdown.totalInr}
                format={(value) => formatDisplayMoney(value, displayCurrency)}
                className="text-xl font-semibold tracking-tight text-[#132625]"
                aria-label={`Trip total ${formatDisplayMoney(breakdown.totalInr, displayCurrency)}`}
              />
              <span className="text-xs text-[#3B5250]">
                {breakdown.days} {breakdown.days === 1 ? "day" : "days"}
              </span>
            </div>
            <MonoMetric
              label="Per Person"
              value={formatDisplayMoney(breakdown.perPersonInr, displayCurrency)}
              hint={`${breakdown.travelers} ${breakdown.travelers === 1 ? "traveler" : "travelers"}`}
              tone="verified"
              size="md"
            />
          </div>
        </EditorialCard>

        <div className="space-y-3">
          {breakdown.categories.map((category) => {
            const scaleRatio = Math.max(
              0,
              Math.min(1, category.sharePercent / 100)
            );
            const barColor = BAR_COLORS[category.id];

            return (
              <EditorialCard
                key={category.id}
                as="article"
                tone="canvas"
                padding="sm"
                data-testid={`cost-category-${category.id}`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {renderCategoryIcon(category.id)}
                      <div>
                        <h3 className="font-serif text-sm font-semibold text-[#132625]">
                          {category.label}
                        </h3>
                        <p className="font-mono-num text-[11px] text-[#3B5250]">
                          {category.sharePercent}% share
                        </p>
                      </div>
                    </div>

                    <div className="text-right">
                      <p className="font-mono-num text-sm font-semibold text-[#132625]">
                        {formatDisplayMoney(category.totalInr, displayCurrency)}
                      </p>
                      <p className="font-mono-num text-[11px] text-[#3B5250]">
                        {formatDisplayMoney(
                          category.perPersonInr,
                          displayCurrency
                        )}{" "}
                        / pax
                      </p>
                    </div>
                  </div>

                  <div
                    className="h-2 w-full overflow-hidden rounded-full bg-[#F1ECE1]"
                    aria-hidden="true"
                  >
                    {disableMotion ? (
                      <div
                        className="h-full w-full origin-left rounded-full"
                        style={{
                          backgroundColor: barColor,
                          transform: `scaleX(${scaleRatio})`,
                        }}
                      />
                    ) : (
                      <m.div
                        className="h-full w-full origin-left rounded-full"
                        style={{ backgroundColor: barColor }}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: scaleRatio }}
                        transition={{ duration: 0.4, ease: EDITORIAL_EASE }}
                      />
                    )}
                  </div>

                  <p className="text-xs leading-relaxed text-[#3B5250]">
                    {category.note}
                  </p>
                </div>
              </EditorialCard>
            );
          })}
        </div>
      </div>
    </TactileBottomSheet>
  );
}
