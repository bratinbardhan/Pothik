import * as m from "motion/react-m";
import {
  AlertCircle,
  AlertTriangle,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import type { ConstraintReport } from "@/api/types";
import { ActionButton } from "@/design-system/ActionButton";
import {
  EditorialSpotlightCard,
  type EditorialSpotlightTone,
} from "@/components/crafted/EditorialSpotlightCard";
import { triggerLightTick } from "@/design-system/haptics";
import { MonoMetric } from "@/design-system/MonoMetric";
import {
  AnimatedNumber,
  EDITORIAL_EASE,
  useShouldDisableMotion,
} from "@/design-system/motion";
import { ShimmerSkeleton } from "@/design-system/ShimmerSkeleton";
import { StatusBadge, type StatusBadgeTone } from "@/design-system/StatusBadge";
import {
  computeFeasibilityMetrics,
  resolveFixForConstraintItem,
  type FeasibilityStatus,
  type SuggestedFixAction,
  type TripFixContext,
} from "./fixMapper";

export interface LiveFeasibilityGaugeProps {
  report: ConstraintReport | null;
  isPlanning: boolean;
  tripContext: TripFixContext;
  onInspectRules: () => void;
  onApplyFix: (fix: SuggestedFixAction) => void;
}

const GAUGE_SIZE = 112;
const GAUGE_STROKE = 9;
const GAUGE_RADIUS = (GAUGE_SIZE - GAUGE_STROKE) / 2;
const GAUGE_CIRCUMFERENCE = 2 * Math.PI * GAUGE_RADIUS;

const STATUS_META: Record<
  FeasibilityStatus,
  {
    badgeTone: StatusBadgeTone;
    cardTone: EditorialSpotlightTone;
    strokeColor: string;
    label: string;
  }
> = {
  unverified: {
    badgeTone: "neutral",
    cardTone: "surface",
    strokeColor: "#3B5250",
    label: "Checking...",
  },
  verified: {
    badgeTone: "verified",
    cardTone: "emerald",
    strokeColor: "#1B5E3F",
    label: "Field Verified",
  },
  advisory: {
    badgeTone: "advisory",
    cardTone: "muga",
    strokeColor: "#C97A1B",
    label: "Advisory Notice",
  },
  alert: {
    badgeTone: "alert",
    cardTone: "vermilion",
    strokeColor: "#B83227",
    label: "Safety Alert",
  },
};

function formatScorePercent(value: number): string {
  return `${Math.round(value)}%`;
}

function renderStatusIcon(status: FeasibilityStatus) {
  switch (status) {
    case "verified":
      return <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />;
    case "advisory":
      return <AlertCircle className="h-3.5 w-3.5" strokeWidth={1.75} />;
    case "alert":
      return <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} />;
    default:
      return <Shield className="h-3.5 w-3.5" strokeWidth={1.75} />;
  }
}

export function LiveFeasibilityGauge({
  report,
  isPlanning,
  tripContext,
  onInspectRules,
  onApplyFix,
}: LiveFeasibilityGaugeProps) {
  const disableMotion = useShouldDisableMotion();

  if (isPlanning && !report) {
    return (
      <ShimmerSkeleton
        label="Checking regional corridor feasibility"
        variant="card"
      />
    );
  }

  const metrics = computeFeasibilityMetrics(report);
  const meta = STATUS_META[metrics.status];
  const progress = Math.max(0, Math.min(1, metrics.score / 100));
  const topHighlights = metrics.items
    .filter((item) => item.severity !== "verified")
    .slice(0, 2);

  const handleInspectClick = () => {
    void triggerLightTick();
    onInspectRules();
  };

  return (
    <EditorialSpotlightCard
      tone={meta.cardTone}
      paddingClassName="p-4 sm:p-5"
      ariaLabel="Live feasibility gauge"
      dataTestId="live-feasibility-gauge"
      data-feasibility-status={metrics.status}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-[#3B5250]">
            Regional Feasibility
          </p>
          <StatusBadge
            tone={meta.badgeTone}
            size="sm"
            icon={renderStatusIcon(metrics.status)}
          >
            {isPlanning ? "Updating..." : meta.label}
          </StatusBadge>
        </div>

        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
          <div
            className="relative flex h-[112px] w-[112px] shrink-0 items-center justify-center"
            role="img"
            aria-label={`Feasibility score ${metrics.score} percent, ${meta.label}`}
          >
            <svg
              width={GAUGE_SIZE}
              height={GAUGE_SIZE}
              viewBox={`0 0 ${GAUGE_SIZE} ${GAUGE_SIZE}`}
              className="-rotate-90"
              aria-hidden="true"
            >
              <circle
                cx={GAUGE_SIZE / 2}
                cy={GAUGE_SIZE / 2}
                r={GAUGE_RADIUS}
                fill="none"
                stroke="#132625"
                strokeOpacity={0.1}
                strokeWidth={GAUGE_STROKE}
              />
              {disableMotion ? (
                <circle
                  cx={GAUGE_SIZE / 2}
                  cy={GAUGE_SIZE / 2}
                  r={GAUGE_RADIUS}
                  fill="none"
                  stroke={meta.strokeColor}
                  strokeWidth={GAUGE_STROKE}
                  strokeLinecap="round"
                  strokeDasharray={GAUGE_CIRCUMFERENCE}
                  strokeDashoffset={GAUGE_CIRCUMFERENCE * (1 - progress)}
                />
              ) : (
                <m.circle
                  cx={GAUGE_SIZE / 2}
                  cy={GAUGE_SIZE / 2}
                  r={GAUGE_RADIUS}
                  fill="none"
                  stroke={meta.strokeColor}
                  strokeWidth={GAUGE_STROKE}
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: progress }}
                  transition={{ duration: 0.55, ease: EDITORIAL_EASE }}
                />
              )}
            </svg>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <AnimatedNumber
                value={metrics.score}
                format={formatScorePercent}
                className="text-xl font-semibold leading-none text-[#132625]"
                aria-label={`Feasibility score ${metrics.score} percent`}
              />
              <span className="mt-1 text-[11px] font-medium text-[#3B5250]">
                Feasibility
              </span>
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-3">
            <p className="text-sm leading-relaxed text-[#132625]">
              {metrics.headline}
            </p>
            <div className="grid grid-cols-3 gap-2">
              <MonoMetric
                label="Alerts"
                value={metrics.violationCount}
                tone={metrics.violationCount > 0 ? "alert" : "default"}
                size="sm"
              />
              <MonoMetric
                label="Advisories"
                value={metrics.advisoryCount}
                tone={metrics.advisoryCount > 0 ? "advisory" : "default"}
                size="sm"
              />
              <MonoMetric
                label="Passed"
                value={metrics.verifiedCount}
                tone={metrics.verifiedCount > 0 ? "verified" : "default"}
                size="sm"
              />
            </div>
          </div>
        </div>

        {topHighlights.length > 0 ? (
          <div className="space-y-2 border-t border-[color:var(--pothik-hairline)] pt-3">
            {topHighlights.map((item) => {
              const fix = resolveFixForConstraintItem(
                {
                  code: item.code,
                  title: item.title,
                  reason: item.reason,
                },
                tripContext
              );

              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 rounded-xl border border-[color:var(--pothik-hairline)] bg-[#FBF9F4] p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="font-serif text-sm font-semibold text-[#132625]">
                        {item.title}
                      </p>
                      <p className="text-xs leading-relaxed text-[#3B5250]">
                        {item.reason}
                      </p>
                    </div>
                    <StatusBadge
                      tone={item.severity === "violation" ? "alert" : "advisory"}
                      size="sm"
                    >
                      {item.severity === "violation" ? "Alert" : "Advisory"}
                    </StatusBadge>
                  </div>

                  {fix ? (
                    <div>
                      <ActionButton
                        variant="secondary"
                        onClick={() => onApplyFix(fix)}
                        className="w-full sm:w-auto"
                      >
                        {fix.label}
                      </ActionButton>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}

        <div className="pt-1">
          <ActionButton
            variant="primary"
            fullWidth
            onClick={handleInspectClick}
            leftIcon={<SlidersHorizontal className="h-4 w-4" strokeWidth={1.75} />}
          >
            Inspect Rules &amp; Fixes
          </ActionButton>
        </div>
      </div>
    </EditorialSpotlightCard>
  );
}
