import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  CircleDashed,
  ShieldCheck,
} from "lucide-react";
import * as m from "motion/react-m";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { triggerSuccessPulse } from "@/design-system/haptics";
import {
  EDITORIAL_EASE,
  useShouldDisableMotion,
} from "@/design-system/motion";
import { SectionHeader } from "@/design-system/SectionHeader";
import { StatusBadge } from "@/design-system/StatusBadge";
import { cn } from "@/utils/cn";
import type { DeadZoneCapsuleState } from "./capsuleManager";

export interface DeadZoneCapsuleCardProps {
  state: DeadZoneCapsuleState;
  isPreparing: boolean;
  onPrepareCapsule: () => void | Promise<void>;
}

export function DeadZoneCapsuleCard({
  state,
  isPreparing,
  onPrepareCapsule,
}: DeadZoneCapsuleCardProps) {
  const disableMotion = useShouldDisableMotion();
  const isComplete = state.readyCount >= state.totalSteps;
  const progressRatio = Math.max(
    0,
    Math.min(1, state.readyCount / state.totalSteps)
  );
  const radialRadius = 26;
  const radialCircumference = 2 * Math.PI * radialRadius;
  const radialOffset = radialCircumference * (1 - progressRatio);

  const handlePrepareClick = () => {
    void triggerSuccessPulse();
    void onPrepareCapsule();
  };

  return (
    <EditorialCard
      tone={isComplete ? "emerald" : "canvas"}
      padding="md"
      data-testid="dead-zone-capsule-card"
      data-ready-steps={state.readyCount}
      className="space-y-4"
    >
      <SectionHeader
        as="h2"
        eyebrow="Pre-Departure Checklist"
        title="Dead-Zone Preparedness Capsule"
        subtitle="Lock trip plans, corridor maps, permit checks, and GPS coordinates before losing hill signal."
        action={
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
              <svg
                width="64"
                height="64"
                viewBox="0 0 64 64"
                className="-rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="32"
                  cy="32"
                  r={radialRadius}
                  fill="none"
                  stroke="#E5DEC9"
                  strokeWidth="5"
                />
                {disableMotion ? (
                  <circle
                    data-testid="capsule-radial-progress"
                    data-static="true"
                    cx="32"
                    cy="32"
                    r={radialRadius}
                    fill="none"
                    stroke={isComplete ? "#1B5E3F" : "#C97A1B"}
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={radialCircumference}
                    strokeDashoffset={radialOffset}
                  />
                ) : (
                  <m.circle
                    data-testid="capsule-radial-progress"
                    data-static="false"
                    cx="32"
                    cy="32"
                    r={radialRadius}
                    fill="none"
                    stroke={isComplete ? "#1B5E3F" : "#C97A1B"}
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={radialCircumference}
                    initial={{ strokeDashoffset: radialCircumference }}
                    animate={{ strokeDashoffset: radialOffset }}
                    transition={{ duration: 0.45, ease: EDITORIAL_EASE }}
                  />
                )}
              </svg>
              <span className="font-mono-num pointer-events-none absolute inset-0 flex items-center justify-center text-xs font-semibold text-[#132625]">
                {`${state.readyCount}/${state.totalSteps}`}
              </span>
            </div>

            <StatusBadge
              tone={isComplete ? "verified" : "advisory"}
              mono
              size="md"
              icon={
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
              }
            >
              {isComplete
                ? "Dead-Zone Ready 5/5"
                : `${state.readyCount}/${state.totalSteps} Ready`}
            </StatusBadge>
          </div>
        }
      />

      <div
        className="space-y-1.5"
        role="progressbar"
        aria-label="Dead-zone capsule readiness"
        aria-valuemin={0}
        aria-valuemax={state.totalSteps}
        aria-valuenow={state.readyCount}
      >
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#132625]/10">
          {disableMotion ? (
            <div
              data-testid="capsule-progress-bar"
              data-static="true"
              className="h-full w-full rounded-full bg-[#1B5E3F]"
              style={{
                transform: `scaleX(${progressRatio})`,
                transformOrigin: "left",
              }}
            />
          ) : (
            <m.div
              data-testid="capsule-progress-bar"
              data-static="false"
              className="h-full w-full rounded-full bg-[#1B5E3F]"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: progressRatio }}
              transition={{ duration: 0.35, ease: EDITORIAL_EASE }}
              style={{ transformOrigin: "left" }}
            />
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#3B5250]">
          <span className="font-mono-num">
            {`${state.readyCount} of ${state.totalSteps} checks complete`}
          </span>
          {state.savedPacksCount === 0 ? (
            <span className="text-[#9A5B10]">
              Download a corridor pack in Live Map to reach 5/5
            </span>
          ) : (
            <span className="font-mono-num text-[#1B5E3F]">
              {`${state.savedPacksCount} map ${state.savedPacksCount === 1 ? "pack" : "packs"} cached`}
            </span>
          )}
        </div>
      </div>

      <ul className="space-y-2">
        {state.steps.map((step) => (
          <li
            key={step.id}
            data-testid={`capsule-step-${step.id}`}
            data-step-ready={step.ready ? "true" : "false"}
            className={cn(
              "flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between",
              step.ready
                ? "border-[#1B5E3F]/25 bg-[#1B5E3F]/[0.06]"
                : "border-[#132625]/12 bg-[#FBF9F4]"
            )}
          >
            <div className="flex min-w-0 flex-1 items-start gap-2.5">
              {step.ready ? (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              ) : (
                <CircleDashed
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#3B5250]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-medium text-[#132625]">
                  <span className="font-mono-num mr-1.5 text-xs text-[#3B5250]">
                    {`0${step.stepNumber}`}
                  </span>
                  {step.title}
                </p>
                <p className="text-xs leading-relaxed text-[#3B5250]">
                  {step.detail}
                </p>
              </div>
            </div>

            {!step.ready && step.actionRoute && step.actionLabel ? (
              <Link
                to={step.actionRoute}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#132625]/15 bg-[#F1ECE1] px-3 py-2 text-xs font-medium text-[#132625] transition-colors hover:border-[#132625]/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
              >
                <span>{step.actionLabel}</span>
                <ArrowRight
                  className="h-3.5 w-3.5 shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Link>
            ) : null}
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-2 border-t border-[#132625]/10 pt-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-[#3B5250]">
          Saves your active itinerary, room snapshot, and starting coordinate
          anchor directly on this device.
        </p>
        <ActionButton
          variant="primary"
          data-testid="prepare-capsule-btn"
          loading={isPreparing}
          loadingLabel="Preparing..."
          onClick={handlePrepareClick}
          className="shrink-0"
        >
          Prepare Dead-Zone Capsule
        </ActionButton>
      </div>
    </EditorialCard>
  );
}
