import type { ProactiveCheckResponse, ProactiveTrigger } from "@/api/types";
import type { NormalizedCorridor } from "./corridorGeometry";
import {
  toLngLat,
  type GeoJsonFeatureCollection,
  type LineStringGeometry,
} from "./maplibreAdapters";

export type ProactiveSeverity = "clear" | "advisory" | "alert";

export interface ProactiveTriggerItem {
  id: string;
  category: string;
  severity: ProactiveSeverity;
  title: string;
  detail: string;
}

export interface ProactiveMapOverlay {
  status: ProactiveSeverity;
  headline: string;
  weatherSummary: string;
  hasBypassProposal: boolean;
  primaryCorridorId: string | null;
  primaryCorridorName: string;
  primaryPoints: [number, number][];
  bypassCorridorId: string | null;
  bypassCorridorName: string;
  bypassPoints: [number, number][];
  hazardMidpoint: [number, number] | null;
  extraMinutes: number;
  costDeltaInr: number;
  suggestedDepartureHour: string | null;
  triggers: ProactiveTriggerItem[];
  propagatedConstraintNotes: string[];
  isFallbackWeather: boolean;
}

export interface ProactiveLineProperties {
  role: "primary_disrupted" | "proposed_bypass";
  label: string;
  extraMinutes: number;
}

export type ProactiveOverlayGeoJson = GeoJsonFeatureCollection<
  LineStringGeometry,
  ProactiveLineProperties
>;

const DISTINCTIVE_CORRIDOR_TOKENS = [
  "kalimpong",
  "pedong",
  "reshi",
  "lava",
  "gorubathan",
  "mirik",
  "peshok",
  "rohini",
  "tindharia",
  "pankhabari",
  "melli",
  "namchi",
  "sukhiapokhri",
  "rangpo",
  "algarah",
] as const;

function normalizeTextForMatch(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function extractDepartureHourHHMM(raw: string | null | undefined): string | null {
  if (!raw) {
    return null;
  }
  const match = /(\d{1,2}):(\d{2})/.exec(raw);
  if (!match || !match[1] || !match[2]) {
    return null;
  }
  const hour = Number.parseInt(match[1], 10);
  const minute = Number.parseInt(match[2], 10);
  if (
    !Number.isFinite(hour) ||
    !Number.isFinite(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function resolvePrimaryCorridor(
  corridors: readonly NormalizedCorridor[],
  activeCorridorId: string | null
): NormalizedCorridor | null {
  if (corridors.length === 0) {
    return null;
  }
  if (activeCorridorId) {
    const matched = corridors.find((item) => item.id === activeCorridorId);
    if (matched) {
      return matched;
    }
  }
  return (
    corridors.find((item) => item.isPrimary && !item.isBlocked) ??
    corridors.find((item) => !item.isBlocked) ??
    corridors[0] ??
    null
  );
}

function matchBypassCorridor(
  bypassName: string | null,
  corridors: readonly NormalizedCorridor[],
  primaryId: string | null
): NormalizedCorridor | null {
  const candidates = corridors.filter((item) => item.id !== primaryId);
  if (candidates.length === 0) {
    return null;
  }

  if (bypassName && bypassName.trim().length > 0) {
    const targetNorm = normalizeTextForMatch(bypassName);
    const exact = candidates.find(
      (item) =>
        item.id.toLowerCase() === bypassName.trim().toLowerCase() ||
        normalizeTextForMatch(item.name) === targetNorm
    );
    if (exact) {
      return exact;
    }

    const partial = candidates.find((item) => {
      const candNorm = normalizeTextForMatch(item.name);
      return (
        (candNorm.length >= 6 && targetNorm.includes(candNorm)) ||
        (targetNorm.length >= 6 && candNorm.includes(targetNorm))
      );
    });
    if (partial) {
      return partial;
    }

    const targetTokens = DISTINCTIVE_CORRIDOR_TOKENS.filter((token) =>
      targetNorm.includes(token)
    );
    let bestCandidate: NormalizedCorridor | null = null;
    let bestScore = 0;

    for (const candidate of candidates) {
      const candText = normalizeTextForMatch(`${candidate.id} ${candidate.name}`);
      const score = targetTokens.reduce(
        (acc, token) => (candText.includes(token) ? acc + 1 : acc),
        0
      );
      if (score > bestScore) {
        bestScore = score;
        bestCandidate = candidate;
      }
    }

    if (bestCandidate && bestScore > 0) {
      return bestCandidate;
    }
  }

  return candidates.find((item) => !item.isBlocked) ?? candidates[0] ?? null;
}

function synthesizeBypassArc(
  primaryPoints: readonly [number, number][]
): [number, number][] {
  const start = primaryPoints[0];
  const end = primaryPoints[primaryPoints.length - 1];
  if (!start || !end) {
    return [];
  }
  const midLat = (start[0] + end[0]) / 2;
  const midLng = (start[1] + end[1]) / 2;
  return [
    [start[0], start[1]],
    [Number((midLat + 0.045).toFixed(4)), Number((midLng + 0.095).toFixed(4))],
    [end[0], end[1]],
  ];
}

function mapTriggerCategory(trigger: ProactiveTrigger): string {
  const code = trigger.code.toUpperCase();
  if (code.includes("LANDSLIDE") || code.includes("RAIN")) {
    return "rain_landslide";
  }
  if (code.includes("GOLDEN") || code.includes("FOG") || code.includes("CLOUD")) {
    return "fog_visibility";
  }
  if (code.includes("DUSK") || code.includes("DELAY")) {
    return "dusk_delay";
  }
  return "weather_advisory";
}

function collectConstraintNotes(report: ProactiveCheckResponse): string[] {
  const notes: string[] = [];
  const warnings = report.constraint_report?.warnings ?? [];
  for (const warning of warnings) {
    const line = warning.title.trim()
      ? `${warning.title.trim()}: ${warning.reason.trim()}`
      : warning.reason.trim();
    if (line.length > 0 && !notes.includes(line)) {
      notes.push(line);
    }
  }
  const autoNotes = report.constraint_report?.auto_adjustments?.notes ?? [];
  for (const note of autoNotes) {
    const trimmed = note.trim();
    if (trimmed.length > 0 && !notes.includes(trimmed)) {
      notes.push(trimmed);
    }
  }
  return notes.slice(0, 4);
}

function resolveHeadline(
  status: ProactiveSeverity,
  triggers: readonly ProactiveTrigger[],
  summary: string
): string {
  if (status === "clear") {
    return "Corridor Clear";
  }
  const bypassTrigger = triggers.find((item) => item.action_type === "SWITCH_BYPASS");
  if (bypassTrigger?.title) {
    return bypassTrigger.title;
  }
  const alertTrigger = triggers.find((item) => item.severity === "alert");
  if (alertTrigger?.title) {
    return alertTrigger.title;
  }
  const firstTrigger = triggers[0];
  if (firstTrigger?.title) {
    return firstTrigger.title;
  }
  return summary.trim() || "Weather advisory on active corridor";
}

export function buildProactiveOverlay(
  report: ProactiveCheckResponse | null,
  corridors: readonly NormalizedCorridor[],
  activeCorridorId: string | null
): ProactiveMapOverlay | null {
  if (!report) {
    return null;
  }

  const primaryCorridor = resolvePrimaryCorridor(corridors, activeCorridorId);
  const primaryPoints: [number, number][] = primaryCorridor
    ? primaryCorridor.points.map(([lat, lng]) => [lat, lng])
    : [];

  const rawTriggers = Array.isArray(report.triggers) ? report.triggers : [];
  const bypassTrigger =
    rawTriggers.find(
      (item) =>
        item.action_type === "SWITCH_BYPASS" ||
        (typeof item.bypass_corridor === "string" &&
          item.bypass_corridor.trim().length > 0)
    ) ?? null;
  const shiftTrigger =
    rawTriggers.find(
      (item) =>
        item.action_type === "SHIFT_DEPARTURE" ||
        (typeof item.recommended_departure_shift === "string" &&
          item.recommended_departure_shift.trim().length > 0)
    ) ?? null;

  const matchedBypass =
    report.status !== "clear" && bypassTrigger
      ? matchBypassCorridor(
          bypassTrigger.bypass_corridor,
          corridors,
          primaryCorridor?.id ?? null
        )
      : null;

  const bypassPoints: [number, number][] =
    report.status !== "clear" && bypassTrigger
      ? matchedBypass && matchedBypass.points.length >= 2
        ? matchedBypass.points.map(([lat, lng]) => [lat, lng])
        : synthesizeBypassArc(primaryPoints)
      : [];

  const hasBypassProposal =
    report.status !== "clear" &&
    bypassTrigger !== null &&
    primaryPoints.length >= 2 &&
    bypassPoints.length >= 2;

  const hazardMidpoint: [number, number] | null = hasBypassProposal
    ? (() => {
        const mid = primaryPoints[Math.floor(primaryPoints.length / 2)];
        return mid ? [mid[0], mid[1]] : null;
      })()
    : null;

  const extraMinutes =
    bypassTrigger && Number.isFinite(bypassTrigger.time_buffer_mins)
      ? Math.max(0, Math.round(bypassTrigger.time_buffer_mins))
      : rawTriggers.reduce(
          (maxMins, item) =>
            Number.isFinite(item.time_buffer_mins)
              ? Math.max(maxMins, Math.round(item.time_buffer_mins))
              : maxMins,
          0
        );

  const costDeltaInr =
    Number.isFinite(report.total_inr_delta_estimate) &&
    report.total_inr_delta_estimate > 0
      ? Math.round(report.total_inr_delta_estimate)
      : rawTriggers.reduce(
          (sum, item) =>
            Number.isFinite(item.inr_delta_estimate) &&
            item.inr_delta_estimate > 0
              ? sum + Math.round(item.inr_delta_estimate)
              : sum,
          0
        );

  const suggestedDepartureHour =
    extractDepartureHourHHMM(shiftTrigger?.recommended_departure_shift) ??
    extractDepartureHourHHMM(
      report.constraint_report?.auto_adjustments?.recommended_departure_hour
    );

  const triggers: ProactiveTriggerItem[] = rawTriggers.map((trigger, idx) => ({
    id: `${trigger.code}-${idx}`,
    category: mapTriggerCategory(trigger),
    severity: trigger.severity,
    title: trigger.title,
    detail: trigger.reason,
  }));

  const fallbackBypassName =
    bypassTrigger?.bypass_corridor?.trim() ||
    matchedBypass?.name ||
    "Alternate Ridge Bypass";

  return {
    status: report.status,
    headline: resolveHeadline(report.status, rawTriggers, report.summary),
    weatherSummary: report.summary,
    hasBypassProposal,
    primaryCorridorId: primaryCorridor?.id ?? null,
    primaryCorridorName: primaryCorridor?.name ?? "Active Primary Corridor",
    primaryPoints,
    bypassCorridorId: matchedBypass?.id ?? null,
    bypassCorridorName: matchedBypass?.name ?? fallbackBypassName,
    bypassPoints,
    hazardMidpoint,
    extraMinutes,
    costDeltaInr,
    suggestedDepartureHour,
    triggers,
    propagatedConstraintNotes: collectConstraintNotes(report),
    isFallbackWeather: report.source === "fallback",
  };
}

export function proactiveOverlayToGeoJson(
  overlay: ProactiveMapOverlay | null
): ProactiveOverlayGeoJson {
  if (!overlay || !overlay.hasBypassProposal) {
    return {
      type: "FeatureCollection",
      features: [],
    };
  }

  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: {
          type: "LineString",
          coordinates: overlay.primaryPoints.map((pt) => toLngLat(pt)),
        },
        properties: {
          role: "primary_disrupted",
          label: overlay.primaryCorridorName,
          extraMinutes: 0,
        },
      },
      {
        type: "Feature",
        geometry: {
          type: "LineString",
          coordinates: overlay.bypassPoints.map((pt) => toLngLat(pt)),
        },
        properties: {
          role: "proposed_bypass",
          label: overlay.bypassCorridorName,
          extraMinutes: overlay.extraMinutes,
        },
      },
    ],
  };
}
