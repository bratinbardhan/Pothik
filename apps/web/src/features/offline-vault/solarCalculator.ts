export interface SolarViewpoint {
  id: string;
  name: string;
  region: string;
  lat: number;
  lng: number;
  elevationM: number;
  bestViewingNote: string;
}

export interface SolarWindowResult {
  viewpoint: SolarViewpoint;
  month: number;
  day: number;
  dayOfYear: number;
  dawnIst: string;
  sunriseIst: string;
  morningGoldenEndIst: string;
  solarNoonIst: string;
  eveningGoldenStartIst: string;
  sunsetIst: string;
  duskIst: string;
  daylightMinutes: number;
  sunriseMinutesIst: number;
  sunsetMinutesIst: number;
  isWinterEarlyDusk: boolean;
  recommendedLeaveTimeIst: string;
}

const TIGER_HILL_VIEWPOINT: SolarViewpoint = {
  id: "tiger_hill",
  name: "Tiger Hill",
  region: "Darjeeling",
  lat: 26.9949,
  lng: 88.2847,
  elevationM: 2590,
  bestViewingNote:
    "Leave Darjeeling Chowrasta 45 minutes before first light to beat Jorebungalow cab queues.",
};

const TASHI_VIEWPOINT: SolarViewpoint = {
  id: "tashi_viewpoint",
  name: "Tashi Viewpoint",
  region: "Gangtok",
  lat: 27.3672,
  lng: 88.6139,
  elevationM: 1850,
  bestViewingNote:
    "Clear Kanchenjunga ridges appear best in the 30 minutes around first light before valley clouds rise.",
};

const SANDAKPHU_VIEWPOINT: SolarViewpoint = {
  id: "sandakphu",
  name: "Sandakphu Ridge",
  region: "Singalila",
  lat: 27.1058,
  lng: 88.0017,
  elevationM: 3636,
  bestViewingNote:
    "Expect freezing pre-dawn windchill; step out 20 minutes before dawn for the Sleeping Buddha panorama.",
};

const PELLING_VIEWPOINT: SolarViewpoint = {
  id: "pelling",
  name: "Pelling Skywalk & Helipad",
  region: "West Sikkim",
  lat: 27.3198,
  lng: 88.24,
  elevationM: 2150,
  bestViewingNote:
    "Upper Pelling terraces face the massif directly; aim for the first golden window before 08:00 IST.",
};

export const REGIONAL_SOLAR_VIEWPOINTS: readonly SolarViewpoint[] = [
  TIGER_HILL_VIEWPOINT,
  TASHI_VIEWPOINT,
  SANDAKPHU_VIEWPOINT,
  PELLING_VIEWPOINT,
] as const;

const IST_OFFSET_MINUTES = 330;
const MONTH_START_DOY = [
  0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334,
] as const;
const DAYS_IN_MONTH = [
  31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
] as const;

export function clampMonthDay(
  month: number,
  day: number
): { month: number; day: number } {
  const safeMonth = Math.min(
    12,
    Math.max(1, Math.round(Number.isFinite(month) ? month : 11))
  );
  const maxDay = DAYS_IN_MONTH[safeMonth - 1] ?? 30;
  const safeDay = Math.min(
    maxDay,
    Math.max(1, Math.round(Number.isFinite(day) ? day : 15))
  );
  return { month: safeMonth, day: safeDay };
}

export function getDayOfYear(month: number, day: number): number {
  const safe = clampMonthDay(month, day);
  const offset = MONTH_START_DOY[safe.month - 1] ?? 0;
  return offset + safe.day;
}

export function formatIstMinutes(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const hours = Math.floor(wrapped / 60);
  const mins = wrapped % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

function computeHourAngleDegrees(
  latRad: number,
  declRad: number,
  zenithDeg: number
): number {
  const zenithRad = (zenithDeg * Math.PI) / 180;
  const cosHa =
    Math.cos(zenithRad) / (Math.cos(latRad) * Math.cos(declRad)) -
    Math.tan(latRad) * Math.tan(declRad);
  const clamped = Math.min(1, Math.max(-1, cosHa));
  return (Math.acos(clamped) * 180) / Math.PI;
}

export function calculateSolarWindow(
  viewpoint: SolarViewpoint,
  month: number,
  day = 15
): SolarWindowResult {
  const safe = clampMonthDay(month, day);
  const doy = getDayOfYear(safe.month, safe.day);
  const gamma = ((2 * Math.PI) / 365) * (doy - 1);

  const eqTimeMinutes =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  const declRad =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const latRad = (viewpoint.lat * Math.PI) / 180;
  const haSunriseDeg = computeHourAngleDegrees(latRad, declRad, 90.833);
  const haTwilightDeg = computeHourAngleDegrees(latRad, declRad, 96.0);

  const solarNoonIst =
    720 - 4 * viewpoint.lng - eqTimeMinutes + IST_OFFSET_MINUTES;
  const sunriseMinutesIst = solarNoonIst - 4 * haSunriseDeg;
  const sunsetMinutesIst = solarNoonIst + 4 * haSunriseDeg;
  const dawnMinutesIst = solarNoonIst - 4 * haTwilightDeg;
  const duskMinutesIst = solarNoonIst + 4 * haTwilightDeg;

  const daylightMinutes = Math.max(
    0,
    Math.round(sunsetMinutesIst - sunriseMinutesIst)
  );
  const recommendedLeaveMinutes = dawnMinutesIst - 35;

  return {
    viewpoint,
    month: safe.month,
    day: safe.day,
    dayOfYear: doy,
    dawnIst: formatIstMinutes(dawnMinutesIst),
    sunriseIst: formatIstMinutes(sunriseMinutesIst),
    morningGoldenEndIst: formatIstMinutes(sunriseMinutesIst + 45),
    solarNoonIst: formatIstMinutes(solarNoonIst),
    eveningGoldenStartIst: formatIstMinutes(sunsetMinutesIst - 45),
    sunsetIst: formatIstMinutes(sunsetMinutesIst),
    duskIst: formatIstMinutes(duskMinutesIst),
    daylightMinutes,
    sunriseMinutesIst: Math.round(sunriseMinutesIst),
    sunsetMinutesIst: Math.round(sunsetMinutesIst),
    isWinterEarlyDusk: sunsetMinutesIst <= 17 * 60 + 15,
    recommendedLeaveTimeIst: formatIstMinutes(recommendedLeaveMinutes),
  };
}

export function resolveDefaultViewpoint(destination: string): SolarViewpoint {
  const normalized = destination.trim().toLowerCase();
  if (normalized.includes("sandakphu") || normalized.includes("tumling")) {
    return SANDAKPHU_VIEWPOINT;
  }
  if (normalized.includes("pelling") || normalized.includes("ravangla")) {
    return PELLING_VIEWPOINT;
  }
  if (
    normalized.includes("gangtok") ||
    normalized.includes("lachung") ||
    normalized.includes("lachen") ||
    normalized.includes("nathula") ||
    normalized.includes("gurudongmar")
  ) {
    return TASHI_VIEWPOINT;
  }
  return TIGER_HILL_VIEWPOINT;
}
