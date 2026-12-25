import { AlertTriangle, CheckCircle2, CloudRain, X } from "lucide-react";
import type { DisplayCurrency } from "@/api/types";
import { triggerLightTick } from "@/design-system/haptics";
import { StatusBadge } from "@/design-system/StatusBadge";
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
  const handleReview = () => {
    void triggerLightTick();
    onReviewBypass();
  };

  const handleDismiss = () => {
    void triggerLightTick();
    onDismiss();
  };

  if (bypassApplied) {
    return (
      <div
        role="status"
        data-testid="proactive-banner"
        data-proactive-status="applied"
        className="pointer-events-auto flex max-w-full items-center gap-2 rounded-xl border border-[#1B5E3F]/35 bg-[#FBF9F4]/95 px-3 py-1.5 text-xs font-medium text-[#1B5E3F] backdrop-blur-xs sm:max-w-lg"
      >
        <CheckCircle2
          className="h-4 w-4 shrink-0"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1 leading-snug">
          Confirmed bypass active
        </span>
        <button
          type="button"
          aria-label="Dismiss weather advisory"
          onClick={handleDismiss}
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[#3B5250] transition-colors hover:bg-[#F1ECE1] hover:text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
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
        className="pointer-events-auto flex max-w-full items-center gap-2 rounded-xl border border-[#1B5E3F]/30 bg-[#FBF9F4]/95 px-3 py-1.5 text-xs font-medium text-[#132625] backdrop-blur-xs sm:max-w-lg"
      >
        <CheckCircle2
          className="h-4 w-4 shrink-0 text-[#1B5E3F]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <span className="font-semibold text-[#1B5E3F]">Corridor Clear</span>
          <span className="ml-1.5 text-[#3B5250]">
            {overlay.isFallbackWeather
              ? "No weather disruption flags active."
              : "Weather and dusk windows look clear."}
          </span>
        </div>
        <button
          type="button"
          aria-label="Dismiss weather advisory"
          onClick={handleDismiss}
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[#3B5250] transition-colors hover:bg-[#F1ECE1] hover:text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    );
  }

  const isAlert = overlay.status === "alert";

  return (
    <div
      role={isAlert ? "alert" : "status"}
      data-testid="proactive-banner"
      data-proactive-status={overlay.status}
      className={cn(
        "pointer-events-auto flex max-w-2xl flex-wrap items-center gap-2 rounded-xl border bg-[#FBF9F4]/95 px-3 py-2 backdrop-blur-xs",
        isAlert ? "border-[#B83227]/40" : "border-[#C97A1B]/40"
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2">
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
              <span className="font-mono-num rounded-full border border-[#132625]/15 bg-[#F1ECE1] px-2 py-0.5 text-[11px] font-medium text-[#132625]">
                +{overlay.extraMinutes} min
              </span>
            ) : null}
            {overlay.costDeltaInr > 0 ? (
              <span className="font-mono-num rounded-full border border-[#132625]/15 bg-[#F1ECE1] px-2 py-0.5 text-[11px] font-medium text-[#132625]">
                +{formatDisplayMoney(overlay.costDeltaInr, displayCurrency)}
              </span>
            ) : null}
          </div>
          <p className="text-xs font-semibold leading-snug text-[#132625]">
            {overlay.headline}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          data-testid="review-bypass-btn"
          onClick={handleReview}
          className={cn(
            "inline-flex min-h-[44px] items-center rounded-lg px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
            isAlert
              ? "bg-[#B83227] text-[#FBF9F4] hover:bg-[#132625]"
              : "bg-[#1B5E3F] text-[#FBF9F4] hover:bg-[#132625]"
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
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[#3B5250] transition-colors hover:bg-[#F1ECE1] hover:text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
        >
          <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
