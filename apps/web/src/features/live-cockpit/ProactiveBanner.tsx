import { AlertTriangle, CheckCircle2, CloudRain, X } from "lucide-react";
import type { DisplayCurrency } from "@/api/types";
import { triggerLightTick } from "@/design-system/haptics";
import { useShouldDisableMotion } from "@/design-system/motion";
import { StatusBadge } from "@/design-system/StatusBadge";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";
import { formatDisplayMoney } from "@/utils/money";
import type { ProactiveMapOverlay } from "./proactiveOverlay";

export interface ProactiveBannerProps {
  overlay: ProactiveMapOverlay;
  bypassApplied: boolean;
  displayCurrency: DisplayCurrency;
  onReviewBypass: () => void;
  onDismiss: () => void;
}

export function ProactiveBanner({
  overlay,
  bypassApplied,
  displayCurrency,
  onReviewBypass,
  onDismiss,
}: ProactiveBannerProps) {
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const disableMotion = useShouldDisableMotion();
  const useFlatSurface = highContrast || trailMode;
  const hoverTransition = !disableMotion ? "transition-colors duration-150" : "";

  const handleReview = () => {
    void triggerLightTick();
    onReviewBypass();
  };

  const handleDismiss = () => {
    void triggerLightTick();
    onDismiss();
  };

  const frameBaseClass = cn(
    "pointer-events-auto w-full min-w-0 max-w-full rounded-xl border-y border-r border-l-[3px]",
    highContrast
      ? "bg-[#FFFFFF] border-y-[#132625] border-r-[#132625]"
      : "bg-[var(--pothik-surface)] border-y-[color:var(--pothik-hairline)] border-r-[color:var(--pothik-hairline)]",
    !useFlatSurface && "shadow-[var(--pothik-shadow-editorial)]"
  );

  const dismissBtnClass = cn(
    "inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[#3B5250] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
    hoverTransition,
    highContrast
      ? "hover:bg-[#FFFFFF] hover:text-[#0B1716]"
      : "hover:bg-[#F1ECE1] hover:text-[#132625]"
  );

  if (bypassApplied) {
    return (
      <div
        role="status"
        data-testid="proactive-banner"
        data-proactive-status="applied"
        className={cn(
          frameBaseClass,
          "border-l-[#1B5E3F] flex items-center gap-2.5 px-3.5 py-1.5 text-xs font-medium text-[#1B5E3F]"
        )}
      >
        <CheckCircle2
          className="h-4 w-4 shrink-0 text-[#1B5E3F]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span className="font-display min-w-0 flex-1 text-sm font-semibold leading-snug text-[#1B5E3F]">
          Confirmed bypass active
        </span>
        <button
          type="button"
          aria-label="Dismiss weather advisory"
          onClick={handleDismiss}
          className={dismissBtnClass}
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    );
  }

  if (overlay.status === "clear") {
    return (
      <div
        role="status"
        data-testid="proactive-banner"
        data-proactive-status="clear"
        className={cn(
          frameBaseClass,
          "border-l-[#1B5E3F] flex items-center gap-2.5 px-3.5 py-1.5 text-xs text-[#132625]"
        )}
      >
        <CheckCircle2
          className="h-4 w-4 shrink-0 text-[#1B5E3F]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 leading-snug">
          <span className="font-display text-sm font-semibold text-[#1B5E3F]">
            Corridor Clear
          </span>
          <span className="ml-2 text-xs text-[#3B5250]">
            {overlay.isFallbackWeather
              ? "No weather disruption flags active."
              : "Weather and dusk windows look clear."}
          </span>
        </div>
        <button
          type="button"
          aria-label="Dismiss weather advisory"
          onClick={handleDismiss}
          className={dismissBtnClass}
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    );
  }

  const isAlert = overlay.status === "alert";

  const metricPillClass = cn(
    "font-mono-num rounded-full border px-2 py-0.5 text-[11px] font-medium text-[#132625]",
    highContrast
      ? "border-[#132625] bg-[#FFFFFF]"
      : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]"
  );

  return (
    <div
      role={isAlert ? "alert" : "status"}
      data-testid="proactive-banner"
      data-proactive-status={overlay.status}
      className={cn(
        frameBaseClass,
        isAlert ? "border-l-[#B83227]" : "border-l-[#C97A1B]",
        "flex flex-col gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        {isAlert ? (
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-[#B83227]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        ) : (
          <CloudRain
            className="mt-0.5 h-4 w-4 shrink-0 text-[#9A5B10]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge tone={isAlert ? "alert" : "advisory"} size="sm">
              {isAlert ? "Disruption Alert" : "Weather Advisory"}
            </StatusBadge>
            {overlay.extraMinutes > 0 ? (
              <span className={metricPillClass}>
                +{overlay.extraMinutes} min
              </span>
            ) : null}
            {overlay.costDeltaInr > 0 ? (
              <span className={metricPillClass}>
                +{formatDisplayMoney(overlay.costDeltaInr, displayCurrency)}
              </span>
            ) : null}
          </div>
          <p className="font-display text-sm font-semibold leading-snug text-[#132625] sm:text-[15px]">
            {overlay.headline}
          </p>
        </div>
      </div>

      <div className="flex w-full min-w-0 shrink-0 items-center gap-1.5 sm:w-auto sm:justify-end">
        <button
          type="button"
          data-testid="review-bypass-btn"
          onClick={handleReview}
          className={cn(
            "inline-flex min-h-[44px] flex-1 items-center justify-center whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold text-[#FBF9F4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:flex-initial",
            hoverTransition,
            isAlert
              ? "bg-[#B83227] hover:bg-[#132625]"
              : "bg-[#1B5E3F] hover:bg-[#132625]"
          )}
        >
          {overlay.hasBypassProposal
            ? "Review Proposed Bypass"
            : "Review Advisory"}
        </button>

        <button
          type="button"
          aria-label="Dismiss weather advisory"
          onClick={handleDismiss}
          className={dismissBtnClass}
        >
          <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
