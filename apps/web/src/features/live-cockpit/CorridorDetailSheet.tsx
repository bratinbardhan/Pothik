import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Compass,
  Fuel,
  HeartPulse,
  Landmark,
  MapPin,
  ShieldCheck,
  SignalZero,
} from "lucide-react";
import { EditorialCard } from "@/design-system/EditorialCard";
import { MonoMetric } from "@/design-system/MonoMetric";
import { StatusBadge } from "@/design-system/StatusBadge";
import { TactileBottomSheet } from "@/design-system/TactileBottomSheet";
import { cn } from "@/utils/cn";
import {
  formatDurationCompact,
  WAYPOINT_CATEGORY_META,
  type CockpitWaypoint,
  type NormalizedCorridor,
  type WaypointCategory,
} from "./corridorGeometry";

export interface CorridorDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  corridor: NormalizedCorridor | null;
  origin: string;
  destination: string;
  waypoints: readonly CockpitWaypoint[];
  selectedWaypoint: CockpitWaypoint | null;
  isFallbackActive: boolean;
  onSelectWaypoint?: (waypoint: CockpitWaypoint) => void;
}

function getRiskBadgeConfig(riskLevel: NormalizedCorridor["riskLevel"]): {
  tone: "verified" | "advisory" | "alert";
  label: string;
  metricLabel: string;
} {
  if (riskLevel === "high") {
    return { tone: "alert", label: "High Risk", metricLabel: "High" };
  }
  if (riskLevel === "moderate") {
    return { tone: "advisory", label: "Moderate", metricLabel: "Moderate" };
  }
  return { tone: "verified", label: "Verified Low", metricLabel: "Low" };
}

function renderCategoryIcon(category: WaypointCategory, className?: string) {
  switch (category) {
    case "checkpost":
      return (
        <ShieldCheck
          className={cn("h-4 w-4 shrink-0 text-[#9A5B10]", className)}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
    case "hospital":
      return (
        <HeartPulse
          className={cn("h-4 w-4 shrink-0 text-[#1B5E3F]", className)}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
    case "atm":
      return (
        <Landmark
          className={cn("h-4 w-4 shrink-0 text-[#9A5B10]", className)}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
    case "fuel":
      return (
        <Fuel
          className={cn("h-4 w-4 shrink-0 text-[#9A5B10]", className)}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
    case "dead_zone":
      return (
        <SignalZero
          className={cn("h-4 w-4 shrink-0 text-[#B83227]", className)}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
  }
}

export default function CorridorDetailSheet({
  open,
  onOpenChange,
  corridor,
  origin,
  destination,
  waypoints,
  selectedWaypoint,
  isFallbackActive,
  onSelectWaypoint,
}: CorridorDetailSheetProps) {
  const riskConfig = getRiskBadgeConfig(corridor?.riskLevel ?? "low");

  const footer = (
    <div className="flex flex-wrap items-center gap-2">
      <Link
        to="/plan"
        onClick={() => onOpenChange(false)}
        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#1B5E3F] px-3.5 py-2 text-xs font-semibold text-[#FBF9F4] transition-colors hover:bg-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
      >
        <Compass className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>Adjust in Trip Studio</span>
      </Link>
      <Link
        to="/permits"
        onClick={() => onOpenChange(false)}
        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#132625]/15 bg-[#FBF9F4] px-3.5 py-2 text-xs font-semibold text-[#132625] transition-colors hover:bg-[#F1ECE1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
      >
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#1B5E3F]" strokeWidth={1.75} aria-hidden="true" />
        <span>Open Permit Desk</span>
      </Link>
    </div>
  );

  return (
    <TactileBottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Corridor Brief & Field Waypoints"
      description="Route timing, border handoff notes, and nearby offline safety landmarks."
      footer={footer}
    >
      <div className="flex flex-col gap-4">
        {corridor ? (
          <EditorialCard as="section" tone="parchment" padding="md">
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="inline-flex max-w-full items-center gap-1.5 text-xs font-medium text-[#3B5250]">
                    <span className="truncate">{origin}</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 shrink-0"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span className="truncate">{destination}</span>
                  </div>
                  <h3 className="font-serif text-lg font-semibold leading-snug text-[#132625]">
                    {corridor.name}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge tone={riskConfig.tone} size="sm">
                    {riskConfig.label}
                  </StatusBadge>
                  {isFallbackActive ? (
                    <StatusBadge tone="advisory" size="sm">
                      Offline Corridor
                    </StatusBadge>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 border-y border-[#132625]/12 py-3">
                <MonoMetric
                  label="Distance"
                  value={corridor.distanceKm}
                  unit="km"
                  size="sm"
                />
                <MonoMetric
                  label="Typical Drive"
                  value={formatDurationCompact(corridor.durationMinutes)}
                  size="sm"
                />
                <MonoMetric
                  label="Risk Status"
                  value={riskConfig.metricLabel}
                  tone={riskConfig.tone}
                  size="sm"
                />
              </div>

              <p className="text-xs leading-relaxed text-[#3B5250]">
                {corridor.summary}
              </p>

              {corridor.isBlocked ? (
                <div className="flex items-start gap-2 rounded-lg border border-[#B83227]/30 bg-[#B83227]/10 px-3 py-2 text-xs text-[#B83227]">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>
                    Active disruption reported on this stretch. Select an open alternate corridor before departing.
                  </span>
                </div>
              ) : null}
            </div>
          </EditorialCard>
        ) : null}

        {corridor?.borderHandoffHub ? (
          <EditorialCard as="section" tone="muga" padding="md">
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-[#9A5B10]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-1">
                <h4 className="font-serif text-sm font-semibold text-[#132625]">
                  State Taxi Handoff at {corridor.borderHandoffHub}
                </h4>
                <p className="text-xs leading-relaxed text-[#3B5250]">
                  West Bengal and Sikkim commercial vehicles transfer passengers at{" "}
                  {corridor.borderHandoffHub}. Budget 30 to 45 minutes for checkpost formalities and keep printed photo ID and permits ready.
                </p>
              </div>
            </div>
          </EditorialCard>
        ) : null}

        {selectedWaypoint ? (
          <EditorialCard
            as="section"
            tone={selectedWaypoint.category === "dead_zone" ? "vermilion" : "emerald"}
            padding="md"
            aria-label="Selected waypoint detail"
          >
            <div className="flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <span className="mt-0.5">
                    {renderCategoryIcon(selectedWaypoint.category)}
                  </span>
                  <div className="space-y-0.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[#3B5250]">
                      Selected · {WAYPOINT_CATEGORY_META[selectedWaypoint.category].shortLabel}
                    </span>
                    <h4 className="font-serif text-base font-semibold leading-snug text-[#132625]">
                      {selectedWaypoint.name}
                    </h4>
                  </div>
                </div>
                <StatusBadge tone="neutral" mono size="sm">
                  {selectedWaypoint.elevationM}m
                </StatusBadge>
              </div>
              <p className="text-xs font-medium text-[#132625]">
                Signal: {selectedWaypoint.networkNote}
              </p>
              <p className="text-xs leading-relaxed text-[#3B5250]">
                {selectedWaypoint.fieldTip}
              </p>
            </div>
          </EditorialCard>
        ) : null}

        <section className="space-y-2.5" aria-label="Nearby corridor waypoints">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-serif text-base font-semibold text-[#132625]">
              Nearby Safety Waypoints
            </h4>
            <span className="font-mono-num text-xs text-[#3B5250]">
              {waypoints.length} shown
            </span>
          </div>

          {waypoints.length === 0 ? (
            <div className="flex items-center gap-2 rounded-lg border border-[#132625]/12 bg-[#F1ECE1] px-3.5 py-3 text-xs text-[#3B5250]">
              <MapPin className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>
                Enable Checkposts, Hospitals, ATMs, Fuel, or Dead Zones on the map to inspect field landmarks.
              </span>
            </div>
          ) : (
            <ul className="divide-y divide-[#132625]/12 overflow-hidden rounded-xl border border-[#132625]/12 bg-[#FBF9F4]">
              {waypoints.map((wp) => {
                const isSelected = selectedWaypoint?.id === wp.id;
                return (
                  <li key={wp.id}>
                    <button
                      type="button"
                      onClick={() => onSelectWaypoint?.(wp)}
                      className={cn(
                        "flex min-h-[44px] w-full items-start gap-3 px-3.5 py-3 text-left transition-colors hover:bg-[#F1ECE1] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#1B5E3F]",
                        isSelected && "bg-[#1B5E3F]/10"
                      )}
                    >
                      <span className="mt-0.5">
                        {renderCategoryIcon(wp.category)}
                      </span>
                      <span className="min-w-0 flex-1 space-y-1">
                        <span className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="text-sm font-semibold text-[#132625]">
                            {wp.name}
                          </span>
                          <span className="font-mono-num text-xs font-medium text-[#3B5250]">
                            {wp.elevationM}m
                          </span>
                        </span>
                        <span className="block text-xs text-[#3B5250]">
                          {WAYPOINT_CATEGORY_META[wp.category].shortLabel} ·{" "}
                          {wp.networkNote}
                        </span>
                        <span className="block text-xs leading-relaxed text-[#3B5250]">
                          {wp.fieldTip}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </TactileBottomSheet>
  );
}
