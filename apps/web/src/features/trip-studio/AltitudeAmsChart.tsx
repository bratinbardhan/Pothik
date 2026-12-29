import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  HeartPulse,
  Mountain,
  PlusCircle,
  Thermometer,
  Wind,
} from "lucide-react";
import * as m from "motion/react-m";
import type { AmsAssessmentResponse } from "@/api/types";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { triggerLightTick, triggerSuccessPulse } from "@/design-system/haptics";
import { MonoMetric } from "@/design-system/MonoMetric";
import {
  EDITORIAL_EASE,
  useShouldDisableMotion,
} from "@/design-system/motion";
import { SectionHeader } from "@/design-system/SectionHeader";
import { ShimmerSkeleton } from "@/design-system/ShimmerSkeleton";
import { StatusBadge } from "@/design-system/StatusBadge";
import { cn } from "@/utils/cn";
import {
  AMS_THRESHOLD_M,
  buildElevationChartGeometry,
  CHART_HEIGHT,
  CHART_PADDING,
  CHART_WIDTH,
  getAmsRiskColorHex,
} from "./elevationSvgMath";

export interface AltitudeAmsChartProps {
  data: AmsAssessmentResponse | null;
  loading: boolean;
  onAddAcclimatizationNight?: () => void;
}

function getPeakIndex(data: AmsAssessmentResponse | null): number {
  if (!data || data.elevation_profile.length === 0) {
    return 0;
  }
  let bestIdx = 0;
  let bestElev = -1;
  data.elevation_profile.forEach((point, idx) => {
    if (point.elevation_m > bestElev) {
      bestElev = point.elevation_m;
      bestIdx = idx;
    }
  });
  return bestIdx;
}

function getShortStopLabel(stopName: string): string {
  const cleaned = stopName.replace(/\s*\([^)]*\)\s*/g, "").trim();
  if (cleaned.length <= 16) {
    return cleaned;
  }
  return `${cleaned.slice(0, 14).trim()}..`;
}

export function AltitudeAmsChart({
  data,
  loading,
  onAddAcclimatizationNight,
}: AltitudeAmsChartProps) {
  const disableMotion = useShouldDisableMotion();
  const [selectedIndex, setSelectedIndex] = useState<number>(() =>
    getPeakIndex(data)
  );

  useEffect(() => {
    setSelectedIndex(getPeakIndex(data));
  }, [data?.origin, data?.destination, data?.elevation_profile.length]);

  const geometry = useMemo(
    () => buildElevationChartGeometry(data?.elevation_profile ?? []),
    [data?.elevation_profile]
  );

  if (loading && !data) {
    return (
      <ShimmerSkeleton
        label="Evaluating altitude and acclimatization profile"
        variant="card"
      />
    );
  }

  if (!data) {
    return (
      <EditorialCard
        tone="parchment"
        padding="md"
        data-testid="altitude-ams-fallback"
      >
        <div className="flex items-start gap-3">
          <Mountain
            className="mt-0.5 h-5 w-5 shrink-0 text-[#3B5250]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="space-y-1">
            <h3 className="font-serif text-base font-semibold text-[#132625]">
              Altitude & AMS Guard
            </h3>
            <p className="text-xs leading-relaxed text-[#3B5250]">
              Elevation and acclimatization checks load automatically for your
              selected hill corridor.
            </p>
          </div>
        </div>
      </EditorialCard>
    );
  }

  const riskBadgeTone =
    data.overall_risk === "high"
      ? "alert"
      : data.overall_risk === "moderate"
        ? "advisory"
        : "verified";
  const riskBadgeLabel =
    data.overall_risk === "high"
      ? "High AMS Risk"
      : data.overall_risk === "moderate"
        ? "Moderate Acclimatization"
        : "Low Altitude Risk";

  const curveColor = getAmsRiskColorHex(data.overall_risk);
  const safeSelectedIndex =
    data.elevation_profile.length > 0
      ? Math.max(0, Math.min(selectedIndex, data.elevation_profile.length - 1))
      : 0;
  const activePoint = data.elevation_profile[safeSelectedIndex];
  const highNightGain =
    data.max_single_night_gain_m > 800 && data.max_sleep_elevation_m >= AMS_THRESHOLD_M;
  const chartSummaryLabel = `Elevation curve from ${data.origin} to ${data.destination}, peaking at ${data.max_elevation_m.toLocaleString("en-IN")} meters with ${riskBadgeLabel}.`;

  return (
    <EditorialCard
      tone="canvas"
      padding="md"
      data-ams-risk={data.overall_risk}
      data-testid="altitude-ams-chart"
      className="space-y-4"
    >
      <SectionHeader
        as="h3"
        eyebrow="Altitude & AMS Guard"
        title="Elevation & Acclimatization Curve"
        subtitle={`Profile: ${data.traveler_profile} · Nearest Trauma/Medical Hub: ${data.nearest_medical_hub}`}
        action={
          <StatusBadge tone={riskBadgeTone} size="md">
            {riskBadgeLabel}
          </StatusBadge>
        }
      />

      <div className="grid grid-cols-2 rounded-xl bg-[#F1ECE1]/70 sm:grid-cols-3">
        <div className="p-3">
          <MonoMetric
            label="Peak Altitude"
            value={data.max_elevation_m.toLocaleString("en-IN")}
            unit="m"
            tone={
              data.max_elevation_m >= 3500
                ? "alert"
                : data.max_elevation_m >= AMS_THRESHOLD_M
                  ? "advisory"
                  : "default"
            }
            size="sm"
          />
        </div>
        <div className="border-l border-[#132625]/10 p-3">
          <MonoMetric
            label="Max Night Gain"
            value={`+${data.max_single_night_gain_m.toLocaleString("en-IN")}`}
            unit="m"
            tone={highNightGain ? "alert" : "default"}
            size="sm"
          />
        </div>
        <div className="col-span-2 border-t border-[#132625]/10 p-3 sm:col-span-1 sm:border-t-0 sm:border-l">
          <MonoMetric
            label="Highest Sleep"
            value={data.max_sleep_elevation_m.toLocaleString("en-IN")}
            unit="m"
            tone={data.max_sleep_elevation_m >= AMS_THRESHOLD_M ? "advisory" : "default"}
            size="sm"
          />
        </div>
      </div>

      <div className="overflow-x-clip rounded-xl border border-[#132625]/12 bg-[#FFFFFF] p-2 sm:p-3">
        <svg
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          role="img"
          aria-label={chartSummaryLabel}
          data-testid="altitude-ams-svg"
          data-static={disableMotion ? "true" : "false"}
          className="h-auto w-full"
        >
          {geometry.yTicksM.map((tickM) => {
            const plotHeight =
              CHART_HEIGHT - CHART_PADDING.top - CHART_PADDING.bottom;
            const y =
              geometry.baselineY - (tickM / geometry.maxScaleM) * plotHeight;
            const isThreshold = tickM === AMS_THRESHOLD_M;
            return (
              <g key={tickM}>
                <line
                  x1={CHART_PADDING.left}
                  x2={CHART_WIDTH - CHART_PADDING.right}
                  y1={y}
                  y2={y}
                  stroke={isThreshold ? "#C97A1B" : "#132625"}
                  strokeOpacity={isThreshold ? 0.85 : 0.1}
                  strokeWidth={isThreshold ? 1.5 : 1}
                  strokeDasharray={isThreshold ? "6 4" : undefined}
                />
                <text
                  x={CHART_PADDING.left - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fill={isThreshold ? "#9A5B10" : "#3B5250"}
                  fontSize={10}
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {`${tickM}m`}
                </text>
              </g>
            );
          })}

          <text
            x={CHART_WIDTH - CHART_PADDING.right}
            y={Math.max(14, geometry.threshold2500Y - 6)}
            textAnchor="end"
            fill="#9A5B10"
            fontSize={10}
            fontFamily="IBM Plex Mono, monospace"
          >
            2,500m AMS threshold
          </text>

          {geometry.areaPath ? (
            <path
              d={geometry.areaPath}
              fill={curveColor}
              fillOpacity={0.1}
            />
          ) : null}

          {geometry.linePath ? (
            disableMotion ? (
              <path
                data-testid="altitude-curve-path"
                data-static="true"
                d={geometry.linePath}
                fill="none"
                stroke={curveColor}
                strokeWidth={2.75}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <m.path
                data-testid="altitude-curve-path"
                data-static="false"
                d={geometry.linePath}
                fill="none"
                stroke={curveColor}
                strokeWidth={2.75}
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0, opacity: 0.25 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.85, ease: EDITORIAL_EASE }}
              />
            )
          ) : null}

          {geometry.coords.map((coord, index) => {
            const nodeColor = getAmsRiskColorHex(coord.point.risk_level);
            const isSelected = index === safeSelectedIndex;
            const nodeRadius = isSelected ? 6 : 4.5;

            return (
              <g key={`${coord.point.day_number}-${coord.point.stop_name}`}>
                {isSelected ? (
                  <circle
                    cx={coord.x}
                    cy={coord.y}
                    r={10}
                    fill={nodeColor}
                    fillOpacity={0.16}
                  />
                ) : null}
                {disableMotion ? (
                  <circle
                    cx={coord.x}
                    cy={coord.y}
                    r={nodeRadius}
                    fill={nodeColor}
                    stroke="#FBF9F4"
                    strokeWidth={2}
                  />
                ) : (
                  <m.circle
                    cx={coord.x}
                    cy={coord.y}
                    r={nodeRadius}
                    fill={nodeColor}
                    stroke="#FBF9F4"
                    strokeWidth={2}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{
                      duration: 0.28,
                      delay: Math.min(index * 0.08, 0.32),
                      ease: EDITORIAL_EASE,
                    }}
                    style={{ transformBox: "fill-box", transformOrigin: "center" }}
                  />
                )}
                <text
                  x={coord.x}
                  y={CHART_HEIGHT - 12}
                  textAnchor="middle"
                  fill={isSelected ? "#132625" : "#3B5250"}
                  fontSize={10}
                  fontWeight={isSelected ? 700 : 500}
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {`D${coord.point.day_number}`}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {data.elevation_profile.length > 0 ? (
        <div className="space-y-3">
          <div
            role="group"
            aria-label="Elevation stop selector"
            className="flex flex-wrap gap-2"
          >
            {data.elevation_profile.map((point, index) => {
              const isSelected = index === safeSelectedIndex;
              const pillColor =
                point.risk_level === "high"
                  ? "border-[#B83227]/45 bg-[#B83227]/[0.08] text-[#B83227]"
                  : point.risk_level === "moderate"
                    ? "border-[#C97A1B]/45 bg-[#C97A1B]/[0.10] text-[#9A5B10]"
                    : "border-[#1B5E3F]/40 bg-[#1B5E3F]/[0.09] text-[#1B5E3F]";

              return (
                <button
                  key={`${point.day_number}-${point.stop_name}`}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    void triggerLightTick();
                    setSelectedIndex(index);
                  }}
                  className={cn(
                    "min-h-[44px] rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                    isSelected
                      ? pillColor
                      : "border-[#132625]/15 bg-[#FBF9F4] text-[#132625] hover:bg-[#F1ECE1]"
                  )}
                >
                  {`Day ${point.day_number} · ${getShortStopLabel(point.stop_name)}`}
                </button>
              );
            })}
          </div>

          {activePoint ? (
            <div
              data-testid="active-stop-telemetry"
              className="rounded-xl border border-[#132625]/12 bg-[#F1ECE1] p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
                <p className="font-serif text-sm font-semibold text-[#132625]">
                  {`Day ${activePoint.day_number} · ${activePoint.stop_name}`}
                </p>
                {activePoint.is_day_excursion ? (
                  <StatusBadge tone="advisory" size="sm">
                    Day Excursion
                  </StatusBadge>
                ) : (
                  <StatusBadge tone="neutral" size="sm">
                    Overnight Sleep
                  </StatusBadge>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-[#132625]/10 pt-2.5 sm:grid-cols-4">
                <div>
                  <p className="text-[11px] text-[#3B5250]">Elevation</p>
                  <p className="font-mono-num text-sm font-semibold text-[#132625]">
                    {`${activePoint.elevation_m.toLocaleString("en-IN")} m`}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#3B5250]">Sleep Gain</p>
                  <p className="font-mono-num text-sm font-semibold text-[#132625]">
                    {activePoint.is_day_excursion
                      ? "Day Excursion"
                      : `+${activePoint.sleep_gain_m.toLocaleString("en-IN")} m`}
                  </p>
                </div>
                <div>
                  <p className="flex items-center gap-1 text-[11px] text-[#3B5250]">
                    <Wind
                      className="h-3 w-3"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    Effective Oxygen
                  </p>
                  <p className="font-mono-num text-sm font-semibold text-[#132625]">
                    {`${activePoint.oxygen_pct}% O2`}
                  </p>
                </div>
                <div>
                  <p className="flex items-center gap-1 text-[11px] text-[#3B5250]">
                    <Thermometer
                      className="h-3 w-3"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    Est. Night Temp
                  </p>
                  <p className="font-mono-num text-sm font-semibold text-[#132625]">
                    {`${activePoint.estimated_night_temp_c} C`}
                  </p>
                </div>
              </div>

              <p className="mt-2.5 border-t border-[#132625]/10 pt-2 text-xs leading-relaxed text-[#3B5250]">
                {activePoint.note}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      {data.flags.length > 0 ? (
        <div className="space-y-2.5" aria-label="Altitude safety flags">
          {data.flags.map((flag, idx) => {
            const isAlert = flag.severity === "alert";
            return (
              <div
                key={`${flag.code}-${flag.day_number}-${idx}`}
                className={cn(
                  "rounded-lg border p-3",
                  isAlert
                    ? "border-[#B83227]/35 bg-[#B83227]/[0.07]"
                    : "border-[#C97A1B]/35 bg-[#C97A1B]/[0.09]"
                )}
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    className={cn(
                      "mt-0.5 h-4 w-4 shrink-0",
                      isAlert ? "text-[#B83227]" : "text-[#9A5B10]"
                    )}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#132625]">
                        {flag.title}
                      </p>
                      <StatusBadge
                        tone={isAlert ? "alert" : "advisory"}
                        size="sm"
                        mono
                      >
                        {`Day ${flag.day_number}`}
                      </StatusBadge>
                    </div>
                    <p className="text-xs leading-relaxed text-[#3B5250]">
                      {flag.message}
                    </p>
                    <p className="text-xs font-medium leading-relaxed text-[#132625]">
                      {flag.recommended_action}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {data.requires_acclimatization_night && onAddAcclimatizationNight ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#1B5E3F]/25 bg-[#1B5E3F]/[0.06] p-3">
          <p className="min-w-0 flex-1 text-xs leading-relaxed text-[#132625]">
            Insert a staging night before high-altitude sleep to reduce acute
            mountain sickness risk.
          </p>
          <ActionButton
            variant="primary"
            leftIcon={<PlusCircle className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => {
              void triggerSuccessPulse();
              onAddAcclimatizationNight();
            }}
            className="shrink-0"
          >
            Add Acclimatization Night (+1 Day)
          </ActionButton>
        </div>
      ) : null}

      {data.acclimatization_tips.length > 0 ? (
        <div className="space-y-2 border-t border-[#132625]/12 pt-3">
          <p className="flex items-center gap-1.5 font-mono text-xs font-medium uppercase tracking-wider text-[#3B5250]">
            <HeartPulse
              className="h-3.5 w-3.5 text-[#1B5E3F]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            Field Acclimatization Checklist
          </p>
          <ul className="space-y-1.5">
            {data.acclimatization_tips.map((tip, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 text-xs leading-relaxed text-[#3B5250]"
              >
                <CheckCircle2
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1B5E3F]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </EditorialCard>
  );
}
