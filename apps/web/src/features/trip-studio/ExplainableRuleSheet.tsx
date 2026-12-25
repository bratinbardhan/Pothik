import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";
import type { ConstraintReport } from "@/api/types";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { triggerLightTick, triggerSuccessPulse } from "@/design-system/haptics";
import { StatusBadge } from "@/design-system/StatusBadge";
import { TactileBottomSheet } from "@/design-system/TactileBottomSheet";
import {
  computeFeasibilityMetrics,
  resolveFixForConstraintItem,
  type NormalizedRuleItem,
  type SuggestedFixAction,
  type TripFixContext,
} from "./fixMapper";

export interface ExplainableRuleSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  report: ConstraintReport | null;
  tripContext: TripFixContext;
  onApplyFix: (fix: SuggestedFixAction) => void;
}

export default function ExplainableRuleSheet({
  open,
  onOpenChange,
  report,
  tripContext,
  onApplyFix,
}: ExplainableRuleSheetProps) {
  const navigate = useNavigate();
  const [appliedMessage, setAppliedMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setAppliedMessage(null);
    }
  }, [open]);

  useEffect(() => {
    setAppliedMessage(null);
  }, [report]);

  const metrics = computeFeasibilityMetrics(report);
  const violations = metrics.items.filter((item) => item.severity === "violation");
  const advisories = metrics.items.filter((item) => item.severity === "advisory");
  const verified = metrics.items.filter((item) => item.severity === "verified");

  const handleActionClick = (fix: SuggestedFixAction) => {
    if (fix.navigateTo) {
      void triggerLightTick();
      onOpenChange(false);
      navigate(fix.navigateTo);
      return;
    }

    onApplyFix(fix);
    void triggerSuccessPulse();
    setAppliedMessage(`Applied: ${fix.label}. Re-checking regional rules.`);
  };

  const renderFlaggedCard = (item: NormalizedRuleItem) => {
    const isViolation = item.severity === "violation";
    const fix = resolveFixForConstraintItem(
      {
        code: item.code,
        title: item.title,
        reason: item.reason,
      },
      tripContext
    );

    return (
      <EditorialCard
        key={item.id}
        as="article"
        tone={isViolation ? "vermilion" : "muga"}
        padding="sm"
      >
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              {isViolation ? (
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#B83227]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              ) : (
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#9A5B10]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              )}
              <h3 className="font-serif text-sm font-semibold text-[#132625]">
                {item.title}
              </h3>
            </div>
            {item.timeBufferMins > 0 ? (
              <StatusBadge tone={isViolation ? "alert" : "advisory"} mono size="sm">
                +{item.timeBufferMins}m
              </StatusBadge>
            ) : null}
          </div>

          <p className="text-xs leading-relaxed text-[#132625]">{item.reason}</p>

          {item.remediation ? (
            <p className="text-xs leading-relaxed text-[#3B5250]">
              {item.remediation}
            </p>
          ) : null}

          {fix ? (
            <div className="pt-1">
              <ActionButton
                variant={fix.navigateTo ? "secondary" : "primary"}
                onClick={() => handleActionClick(fix)}
                rightIcon={
                  fix.navigateTo ? (
                    <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                  ) : undefined
                }
              >
                {fix.label}
              </ActionButton>
            </div>
          ) : null}
        </div>
      </EditorialCard>
    );
  };

  return (
    <TactileBottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Regional Feasibility & Rule Check"
      description="Deterministic hill driving, permit, dusk, and border checks for your corridor."
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono-num text-xs text-[#3B5250]">
            Score: {metrics.score}%
          </span>
          <ActionButton variant="secondary" onClick={() => onOpenChange(false)}>
            Done
          </ActionButton>
        </div>
      }
    >
      <div className="space-y-5">
        {appliedMessage ? (
          <EditorialCard
            tone="emerald"
            padding="sm"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-center gap-2 text-xs font-medium text-[#1B5E3F]">
              <CheckCircle2
                className="h-4 w-4 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>{appliedMessage}</span>
            </div>
          </EditorialCard>
        ) : null}

        {!report ? (
          <EditorialCard tone="parchment" padding="sm">
            <p className="text-sm text-[#3B5250]">
              Safety checks run automatically as soon as your corridor details are ready.
            </p>
          </EditorialCard>
        ) : null}

        {violations.length > 0 ? (
          <section aria-label="Hard safety alerts" className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-[#B83227]">
                Hard Safety Alerts
              </h2>
              <StatusBadge tone="alert" mono size="sm">
                {violations.length}
              </StatusBadge>
            </div>
            <div className="space-y-2.5">{violations.map(renderFlaggedCard)}</div>
          </section>
        ) : null}

        {advisories.length > 0 ? (
          <section aria-label="Regional advisories" className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-[#9A5B10]">
                Regional Advisories
              </h2>
              <StatusBadge tone="advisory" mono size="sm">
                {advisories.length}
              </StatusBadge>
            </div>
            <div className="space-y-2.5">{advisories.map(renderFlaggedCard)}</div>
          </section>
        ) : null}

        {verified.length > 0 ? (
          <section aria-label="Verified checks" className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-[#1B5E3F]">
                Verified Checks
              </h2>
              <StatusBadge tone="verified" mono size="sm">
                {verified.length}
              </StatusBadge>
            </div>
            <ul className="space-y-2">
              {verified.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start gap-2 rounded-lg border border-[#1B5E3F]/20 bg-[#1B5E3F]/[0.06] px-3 py-2.5 text-xs text-[#132625]"
                >
                  <ShieldCheck
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>{item.title}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </TactileBottomSheet>
  );
}
