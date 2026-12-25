import type { AmsRiskLevel, ElevationProfilePoint } from "@/api/types";

export const CHART_WIDTH = 600;
export const CHART_HEIGHT = 220;
export const CHART_PADDING = {
  top: 24,
  right: 28,
  bottom: 34,
  left: 48,
} as const;
export const AMS_THRESHOLD_M = 2500;
export const MIN_SCALE_M = 3000;

export interface ChartCoordinate {
  x: number;
  y: number;
  point: ElevationProfilePoint;
}

export interface ElevationChartGeometry {
  coords: ChartCoordinate[];
  linePath: string;
  areaPath: string;
  maxScaleM: number;
  threshold2500Y: number;
  baselineY: number;
  yTicksM: number[];
}

function roundSvgCoord(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.round(value * 100) / 100;
}

function buildSmoothPath(coords: readonly ChartCoordinate[]): string {
  const first = coords[0];
  if (!first) {
    return "";
  }
  if (coords.length === 1) {
    return `M ${first.x} ${first.y} L ${first.x} ${first.y}`;
  }

  let path = `M ${first.x} ${first.y}`;
  for (let i = 1; i < coords.length; i += 1) {
    const prev = coords[i - 1];
    const curr = coords[i];
    if (!prev || !curr) {
      continue;
    }
    const midX = roundSvgCoord((prev.x + curr.x) / 2);
    path += ` C ${midX} ${prev.y}, ${midX} ${curr.y}, ${curr.x} ${curr.y}`;
  }
  return path;
}

/**
 * Pure deterministic SVG geometry calculator for AltitudeAmsChart (F30).
 * Horizontal-tangent cubic curves guarantee exact node alignment with zero overshoot.
 */
export function buildElevationChartGeometry(
  points: readonly ElevationProfilePoint[]
): ElevationChartGeometry {
  const plotWidth = CHART_WIDTH - CHART_PADDING.left - CHART_PADDING.right;
  const plotHeight = CHART_HEIGHT - CHART_PADDING.top - CHART_PADDING.bottom;
  const baselineY = CHART_PADDING.top + plotHeight;

  let peakM = 0;
  for (const point of points) {
    if (Number.isFinite(point.elevation_m) && point.elevation_m > peakM) {
      peakM = point.elevation_m;
    }
  }

  const maxScaleM = Math.max(MIN_SCALE_M, Math.ceil(peakM / 500) * 500);
  const toY = (elevationM: number): number => {
    const safeElev = Number.isFinite(elevationM) ? elevationM : 0;
    const clamped = Math.max(0, Math.min(maxScaleM, safeElev));
    return roundSvgCoord(baselineY - (clamped / maxScaleM) * plotHeight);
  };

  const threshold2500Y = toY(AMS_THRESHOLD_M);
  const yTickSet = new Set<number>([0, 1500, AMS_THRESHOLD_M, maxScaleM]);
  const yTicksM = Array.from(yTickSet)
    .filter((tick) => tick >= 0 && tick <= maxScaleM)
    .sort((a, b) => a - b);

  if (points.length === 0) {
    return {
      coords: [],
      linePath: "",
      areaPath: "",
      maxScaleM,
      threshold2500Y,
      baselineY,
      yTicksM,
    };
  }

  const coords: ChartCoordinate[] = points.map((point, index) => {
    const x =
      points.length === 1
        ? roundSvgCoord(CHART_PADDING.left + plotWidth / 2)
        : roundSvgCoord(
            CHART_PADDING.left + (index / (points.length - 1)) * plotWidth
          );
    const y = toY(point.elevation_m);
    return { x, y, point };
  });

  const linePath = buildSmoothPath(coords);
  const first = coords[0];
  const last = coords[coords.length - 1];
  const areaPath =
    coords.length >= 2 && first && last
      ? `${linePath} L ${last.x} ${baselineY} L ${first.x} ${baselineY} Z`
      : "";

  return {
    coords,
    linePath,
    areaPath,
    maxScaleM,
    threshold2500Y,
    baselineY,
    yTicksM,
  };
}

export function getAmsRiskColorHex(risk: AmsRiskLevel): string {
  switch (risk) {
    case "high":
      return "#B83227";
    case "moderate":
      return "#C97A1B";
    case "low":
    default:
      return "#1B5E3F";
  }
}
