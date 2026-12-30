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
import { MonoMetric } from "@/design-system/MonoMetric";
import { useShouldDisableMotion } from "@/design-system/motion";
import { StatusBadge } from "@/design-system/StatusBadge";
import { TactileBottomSheet } from "@/design-system/TactileBottomSheet";
import { usePreferencesStore } from "@/store/usePreferencesStore";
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

function getWaypointNodeBorderClass(category: WaypointCategory): string {
  switch (category) {
    case "hospital":
      return "border-[#1B5E3F]";
    case "dead_zone":
      return "border-[#B83227]";
    case "checkpost":
    case "atm":
    case "fuel":
      return "border-[#C97A1B]";
  }
}

function getWaypointNodeFillClass(category: WaypointCategory): string {
  switch (category) {
    case "hospital":
      return "bg-[#1B5E3F]";
    case "dead_zone":
      return "bg-[#B83227]";
    case "checkpost":
    case "atm":
    case "fuel":
      return "bg-[#C97A1B]";
  }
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
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const disableMotion = useShouldDisableMotion();
  const useFlatSurface = highContrast || trailMode;
  const hoverTransition = !disableMotion ? "transition-colors duration-150" : "";

  const riskConfig = getRiskBadgeConfig(corridor?.riskLevel ?? "low");
  const maxElevationM =
    waypoints.length > 0
      ? Math.max(...waypoints.map((wp) => wp.elevationM))
      : null;

  const surfaceCardClass = cn(
    "rounded-2xl border p-4",
    highContrast
      ? "border-[#132625] bg-[#FFFFFF]"
      : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)]",
    !useFlatSurface && "shadow-[var(--pothik-shadow-editorial)]"
  );

  const paperPlateClass = cn(
    "rounded-xl border px-3 py-2.5",
    highContrast
      ? "border-[#132625] bg-[#FFFFFF]"
      : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]"
  );

  const footer = (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <Link
        to="/plan"
        onClick={() => onOpenChange(false)}
        className={cn(
          "inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#1B5E3F] px-3.5 py-2 text-xs font-semibold text-[#FBF9F4] hover:bg-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:flex-1 sm:text-sm",
          hoverTransition
        )}
      >
        <Compass className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>Adjust in Trip Studio</span>
      </Link>
      <Link
        to="/permits"
        onClick={() => onOpenChange(false)}
        className={cn(
          "inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:flex-1 sm:text-sm",
          hoverTransition,
          highContrast
            ? "border-[#132625] bg-[#FFFFFF] hover:bg-[#FFFFFF]"
            : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] hover:bg-[var(--pothik-paper)]"
        )}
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
      <div className="flex min-w-0 flex-col gap-4">
        {corridor ? (
          <section className={surfaceCardClass} aria-label="Corridor summary">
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
                  <h3 className="font-display text-lg font-semibold leading-snug text-[#132625]">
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

              <div className={paperPlateClass}>
                <div className="grid grid-cols-3 gap-2">
                  <MonoMetric
                    label="Distance"
                    value={corridor.distanceKm}
                    unit="km"
                    size="sm"
                  />
                  <MonoMetric
                    label="Drive Time"
                    value={formatDurationCompact(corridor.durationMinutes)}
                    size="sm"
                  />
                  <MonoMetric
                    label="Risk"
                    value={riskConfig.metricLabel}
                    tone={riskConfig.tone}
                    size="sm"
                  />
                </div>

                {maxElevationM !== null || corridor.borderHandoffHub ? (
                  <dl
                    className={cn(
                      "mt-2.5 grid grid-cols-1 gap-2 border-t pt-2.5 text-xs sm:grid-cols-2",
                      highContrast
                        ? "border-[#132625]"
                        : "border-[color:var(--pothik-hairline)]"
                    )}
                  >
                    {maxElevationM !== null ? (
                      <div className="flex items-baseline justify-between gap-2 sm:flex-col sm:gap-0.5">
                        <dt className="text-[11px] font-medium text-[#3B5250]">
                          Peak Waypoint Altitude
                        </dt>
                        <dd className="font-mono-num text-xs font-semibold text-[#132625]">
                          {maxElevationM.toLocaleString("en-IN")}m
                        </dd>
                      </div>
                    ) : null}
                    <div className="flex items-baseline justify-between gap-2 sm:flex-col sm:gap-0.5">
                      <dt className="text-[11px] font-medium text-[#3B5250]">
                        Handoff Checkpoint
                      </dt>
                      <dd className="min-w-0 truncate text-xs font-semibold text-[#132625]">
                        {corridor.borderHandoffHub ?? "Direct (No handoff)"}
                      </dd>
                    </div>
                  </dl>
                ) : null}
              </div>

              <p className="text-xs leading-relaxed text-[#3B5250]">
                {corridor.summary}
              </p>

              {corridor.isBlocked ? (
                <div
                  className={cn(
                    "flex items-start gap-2 rounded-xl border px-3 py-2 text-xs text-[#B83227]",
                    highContrast
                      ? "border-[#132625] bg-[#FFFFFF]"
                      : "border-[#B83227]/30 bg-[#B83227]/[0.06]"
                  )}
                >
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
          </section>
        ) : null}

        {corridor?.borderHandoffHub ? (
          <section
            className={cn(
              "rounded-2xl border p-4",
              highContrast
                ? "border-[#132625] bg-[#FFFFFF]"
                : "border-[#C97A1B]/35 bg-[var(--pothik-paper)]"
            )}
          >
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-[#9A5B10]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-1">
                <h4 className="font-display text-sm font-semibold text-[#132625]">
                  State Taxi Handoff at {corridor.borderHandoffHub}
                </h4>
                <p className="text-xs leading-relaxed text-[#3B5250]">
                  West Bengal and Sikkim commercial vehicles transfer passengers at{" "}
                  {corridor.borderHandoffHub}. Budget 30 to 45 minutes for checkpost formalities and keep printed photo ID and permits ready.
                </p>
              </div>
            </div>
          </section>
        ) : null}

        {selectedWaypoint ? (
          <section
            aria-label="Selected waypoint detail"
            className={cn(
              "rounded-2xl border p-4",
              highContrast
                ? "border-[#132625] bg-[#FFFFFF]"
                : selectedWaypoint.category === "dead_zone"
                  ? "border-[#B83227]/35 bg-[var(--pothik-surface)]"
                  : "border-[#1B5E3F]/35 bg-[var(--pothik-surface)]",
              !useFlatSurface && "shadow-[var(--pothik-shadow-editorial)]"
            )}
          >
            <div className="flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-2">
                  <span className="mt-0.5">
                    {renderCategoryIcon(selectedWaypoint.category)}
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[#3B5250]">
                      Selected · {WAYPOINT_CATEGORY_META[selectedWaypoint.category].shortLabel}
                    </span>
                    <h4 className="font-display text-base font-semibold leading-snug text-[#132625]">
                      {selectedWaypoint.name}
                    </h4>
                  </div>
                </div>
                <StatusBadge tone="neutral" mono size="sm">
                  {selectedWaypoint.elevationM}m
                </StatusBadge>
              </div>
              <p className="font-mono-num text-[11px] text-[#3B5250]">
                {selectedWaypoint.lat.toFixed(4)}°N, {selectedWaypoint.lng.toFixed(4)}°E
              </p>
              <p className="text-xs font-medium text-[#132625]">
                Signal: {selectedWaypoint.networkNote}
              </p>
              <p className="text-xs leading-relaxed text-[#3B5250]">
                {selectedWaypoint.fieldTip}
              </p>
            </div>
          </section>
        ) : null}

        <section className="space-y-3" aria-label="Nearby corridor waypoints">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-display text-base font-semibold text-[#132625]">
              Nearby Safety Waypoints
            </h4>
            <span className="font-mono-num text-xs text-[#3B5250]">
              {waypoints.length} shown
            </span>
          </div>

          {waypoints.length === 0 ? (
            <div className={cn(paperPlateClass, "flex items-center gap-2.5 text-xs text-[#3B5250]")}>
              <MapPin className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>
                Enable Checkposts, Hospitals, ATMs, Fuel, or Dead Zones on the map to inspect field landmarks.
              </span>
            </div>
          ) : (
            <ul className="relative space-y-2.5">
              {waypoints.length > 1 ? (
                <li
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute top-6 bottom-6 left-[11px] w-px",
                    highContrast
                      ? "bg-[#132625]"
                      : "bg-[color:var(--pothik-hairline)]"
                  )}
                />
              ) : null}

              {waypoints.map((wp) => {
                const isSelected = selectedWaypoint?.id === wp.id;
                return (
                  <li key={wp.id} className="relative pl-8">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none absolute top-5 left-[6px] h-[11px] w-[11px] rounded-full border-2",
                        getWaypointNodeBorderClass(wp.category),
                        isSelected
                          ? getWaypointNodeFillClass(wp.category)
                          : "bg-[#FFFFFF]"
                      )}
                    />

                    <button
                      type="button"
                      onClick={() => onSelectWaypoint?.(wp)}
                      className={cn(
                        "flex min-h-[44px] w-full min-w-0 flex-col gap-1.5 rounded-xl border p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                        hoverTransition,
                        highContrast
                          ? isSelected
                            ? "border-[#132625] bg-[#FFFFFF] ring-1 ring-[#132625]"
                            : "border-[#132625] bg-[#FFFFFF]"
                          : isSelected
                            ? "border-[#1B5E3F]/50 bg-[#1B5E3F]/[0.05]"
                            : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] hover:border-[color:var(--pothik-hairline-strong)] hover:bg-[var(--pothik-paper)]",
                        !useFlatSurface && !isSelected && "shadow-[var(--pothik-shadow-editorial)]"
                      )}
                    >
                      <span className="flex w-full min-w-0 items-baseline justify-between gap-2">
                        <span className="font-display min-w-0 text-[15px] font-semibold leading-snug text-[#132625]">
                          {wp.name}
                        </span>
                        <span className="font-mono-num shrink-0 text-xs font-medium text-[#3B5250]">
                          {wp.elevationM}m
                        </span>
                      </span>
                      <span className="inline-flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-[#3B5250]">
                        {renderCategoryIcon(wp.category, "h-3.5 w-3.5")}
                        <span className="min-w-0">
                          {WAYPOINT_CATEGORY_META[wp.category].shortLabel} ·{" "}
                          {wp.networkNote}
                        </span>
                      </span>
                      <span className="font-mono-num text-[11px] text-[#3B5250]">
                        {wp.lat.toFixed(4)}°N, {wp.lng.toFixed(4)}°E
                      </span>
                      <span className="text-xs leading-relaxed text-[#3B5250]">
                        {wp.fieldTip}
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
