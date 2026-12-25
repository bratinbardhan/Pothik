import {
  AlertTriangle,
  Clock,
  CloudFog,
  CloudRain,
  ShieldCheck,
} from "lucide-react";
import type { DisplayCurrency } from "@/api/types";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { MonoMetric } from "@/design-system/MonoMetric";
import { StatusBadge } from "@/design-system/StatusBadge";
import { TactileBottomSheet } from "@/design-system/TactileBottomSheet";
import { formatDisplayMoney } from "@/utils/money";
import type {
  ProactiveMapOverlay,
  ProactiveTriggerItem,
} from "./proactiveOverlay";

export interface ProactiveBypassSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  overlay: ProactiveMapOverlay;
  displayCurrency: DisplayCurrency;
  isApplying: boolean;
  onConfirmBypass: () => void;
  onKeepPrimary: () => void;
}

function renderTriggerIcon(item: ProactiveTriggerItem) {
  if (item.category === "rain_landslide") {
    return (
      <CloudRain
        className="mt-0.5 h-4 w-4 shrink-0 text-[#B83227]"
        strokeWidth={1.75}
        aria-hidden="true"
      />
    );
  }
  if (item.category === "fog_visibility") {
    return (
      <CloudFog
        className="mt-0.5 h-4 w-4 shrink-0 text-[#9A5B10]"
        strokeWidth={1.75}
        aria-hidden="true"
      />
    );
  }
  if (item.category === "dusk_delay") {
    return (
      <Clock
        className="mt-0.5 h-4 w-4 shrink-0 text-[#9A5B10]"
        strokeWidth={1.75}
        aria-hidden="true"
      />
    );
  }
  return (
    <AlertTriangle
      className="mt-0.5 h-4 w-4 shrink-0 text-[#9A5B10]"
      strokeWidth={1.75}
      aria-hidden="true"
    />
  );
}

export default function ProactiveBypassSheet({
  open,
  onOpenChange,
  overlay,
  displayCurrency,
  isApplying,
  onConfirmBypass,
  onKeepPrimary,
}: ProactiveBypassSheetProps) {
  const isAlert = overlay.status === "alert";
  const primaryActionLabel =
    !overlay.hasBypassProposal && overlay.suggestedDepartureHour
      ? "Apply Suggested Departure"
      : "Confirm & Apply Bypass";

  const footer = (
    <div className="flex flex-wrap items-center gap-2.5">
      <ActionButton
        variant="primary"
        data-testid="confirm-apply-bypass-btn"
        loading={isApplying}
        loadingLabel="Applying..."
        onClick={onConfirmBypass}
        className="flex-1"
      >
        {primaryActionLabel}
      </ActionButton>
      <ActionButton
        variant="secondary"
        data-testid="keep-primary-route-btn"
        disabled={isApplying}
        onClick={onKeepPrimary}
        className="flex-1"
      >
        Keep Primary Route
      </ActionButton>
    </div>
  );

  return (
    <TactileBottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Weather Disruption & Proposed Bypass"
      description="Review corridor impact, buffer time, and fare delta before confirming any route change."
      initialSnapPoint={1}
      footer={footer}
    >
      <div className="flex flex-col gap-4">
        <p className="text-xs leading-relaxed text-[#3B5250]">
          {overlay.weatherSummary}
        </p>

        {/* Side-by-side comparison */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <EditorialCard as="article" tone="vermilion" padding="sm">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span
                  className="inline-block h-0.5 w-6 shrink-0 border-t-2 border-dashed border-[#B83227]"
                  aria-hidden="true"
                />
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#B83227]">
                  Current Primary Route
                </span>
              </div>
              <h3 className="font-serif text-base font-semibold leading-snug text-[#132625]">
                {overlay.primaryCorridorName}
              </h3>
              <StatusBadge tone={isAlert ? "alert" : "advisory"} size="sm">
                {isAlert ? "Disruption Risk" : "Weather Caution"}
              </StatusBadge>
            </div>
          </EditorialCard>

          <EditorialCard as="article" tone="emerald" padding="sm">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span
                  className="inline-block h-1 w-6 shrink-0 rounded-full bg-[#1B5E3F]"
                  aria-hidden="true"
                />
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#1B5E3F]">
                  Proposed Safer Bypass
                </span>
              </div>
              <h3 className="font-serif text-base font-semibold leading-snug text-[#132625]">
                {overlay.hasBypassProposal
                  ? overlay.bypassCorridorName
                  : overlay.suggestedDepartureHour
                    ? `Keep route, start ${overlay.suggestedDepartureHour} IST`
                    : "Schedule adjustment on current corridor"}
              </h3>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <MonoMetric
                  label="Buffer"
                  value={`+${overlay.extraMinutes}`}
                  unit="min"
                  tone="verified"
                  size="sm"
                />
                <MonoMetric
                  label="Est. Delta"
                  value={`+${formatDisplayMoney(
                    overlay.costDeltaInr,
                    displayCurrency
                  )}`}
                  tone={overlay.costDeltaInr > 0 ? "advisory" : "verified"}
                  size="sm"
                />
              </div>
              {overlay.suggestedDepartureHour ? (
                <p className="font-mono-num text-xs font-medium text-[#1B5E3F]">
                  Suggested start: {overlay.suggestedDepartureHour} IST
                </p>
              ) : null}
            </div>
          </EditorialCard>
        </div>

        {/* Weather & road triggers */}
        {overlay.triggers.length > 0 ? (
          <section className="space-y-2" aria-label="Detected corridor triggers">
            <h4 className="font-serif text-base font-semibold text-[#132625]">
              Weather &amp; Road Triggers
            </h4>
            <ul className="divide-y divide-[#132625]/12 overflow-hidden rounded-xl border border-[#132625]/12 bg-[#FBF9F4]">
              {overlay.triggers.map((item) => (
                <li key={item.id} className="flex items-start gap-2.5 p-3">
                  {renderTriggerIcon(item)}
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#132625]">
                        {item.title}
                      </span>
                      <StatusBadge
                        tone={item.severity === "alert" ? "alert" : "advisory"}
                        size="sm"
                      >
                        {item.severity === "alert" ? "Alert" : "Advisory"}
                      </StatusBadge>
                    </div>
                    <p className="text-xs leading-relaxed text-[#3B5250]">
                      {item.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* Propagated regional safety notes */}
        {overlay.propagatedConstraintNotes.length > 0 ? (
          <EditorialCard as="section" tone="parchment" padding="sm">
            <div className="flex items-start gap-2">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-1.5">
                <h4 className="font-serif text-sm font-semibold text-[#132625]">
                  Regional Safety Notes
                </h4>
                <ul className="space-y-1 text-xs leading-relaxed text-[#3B5250]">
                  {overlay.propagatedConstraintNotes.map((note, index) => (
                    <li key={`${index}-${note.slice(0, 16)}`}>{note}</li>
                  ))}
                </ul>
              </div>
            </div>
          </EditorialCard>
        ) : null}

        <p className="text-xs text-[#3B5250]">
          No route or departure time changes automatically. Your active trip updates only after you confirm below.
        </p>
      </div>
    </TactileBottomSheet>
  );
}
