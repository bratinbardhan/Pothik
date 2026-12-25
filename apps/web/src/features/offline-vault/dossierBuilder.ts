import type {
  ConstraintReport,
  DossierExportRequest,
  ItineraryDetailsResponse,
  ProactiveCheckResponse,
  RoutePlanResponse,
  TravelerProfile,
} from "@/api/types";
import { formatDisplayMoney } from "@/utils/money";
import {
  EMERGENCY_HELPLINES,
  type EmergencyHelpline,
} from "./emergencyDirectory";

export interface DossierSectionOptions {
  includeSafetyReport: boolean;
  includeWeatherAdvisory: boolean;
  includeCrewRoom: boolean;
  includeEmergencyDirectory: boolean;
  includePermitReminder: boolean;
}

export const DEFAULT_DOSSIER_OPTIONS: DossierSectionOptions = {
  includeSafetyReport: true,
  includeWeatherAdvisory: true,
  includeCrewRoom: true,
  includeEmergencyDirectory: true,
  includePermitReminder: true,
};

export interface DossierBuildInput {
  origin: string;
  destination: string;
  corridorId?: string | null;
  days: number;
  travelers: number;
  budgetInr: number;
  profile: TravelerProfile;
  travelMonth: number;
  departureHour: string;
  roomCode: string | null;
  constraintReport: ConstraintReport | null;
  proactiveReport: ProactiveCheckResponse | null;
  routePlan: RoutePlanResponse | null;
  itineraryDetails?: ItineraryDetailsResponse | null;
  options: DossierSectionOptions;
}

export interface PrintableDossierModel {
  title: string;
  corridorLine: string;
  metadataLine: string;
  roomCode: string | null;
  safetyBullets: string[];
  permitBullets: string[];
  helplines: readonly EmergencyHelpline[];
  generatedAtIso: string;
}

export interface BlobDownloadResult {
  downloaded: boolean;
  filename: string;
}

const FORBIDDEN_PAYMENT_KEYS: ReadonlySet<string> = new Set([
  "vpa",
  "upi",
  "upi_id",
  "upi_vpa",
  "payee_vpa",
  "payer_vpa",
  "receiver_vpa",
  "upi_uri",
  "qr_payload",
]);

const PERMIT_REMINDER_BULLETS: readonly string[] = [
  "Carry original Voter ID, Passport, or Driving Licence (Aadhaar alone is not accepted for Sikkim Protected Area Permits).",
  "Keep 2 photocopies and 2 passport-size photographs per traveler for checkpost verification.",
  "West Bengal to Sikkim checkpost handoff applies at Rangpo or Melli; allow 45 minutes for vehicle transfer.",
] as const;

const DEPARTURE_TIME_RE = /^([01]?\d|2[0-3]):([0-5]\d)$/;

function clampNumber(value: number, min: number, max: number): number {
  const rounded = Math.round(value);
  if (rounded < min) {
    return min;
  }
  if (rounded > max) {
    return max;
  }
  return rounded;
}

function stripControlChars(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      out += raw.charAt(i);
    }
  }
  return out;
}

function parseDepartureHourFloat(raw: string): number | null {
  const match = DEPARTURE_TIME_RE.exec(raw.trim());
  if (!match) {
    return null;
  }
  const hours = Number.parseInt(match[1] ?? "", 10);
  const minutes = Number.parseInt(match[2] ?? "", 10);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return null;
  }
  const decimal = Math.round((hours + minutes / 60) * 100) / 100;
  return Math.min(23.99, Math.max(0, decimal));
}

function sanitizePayloadValue<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizePayloadValue(item)) as unknown as T;
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(
      value as Record<string, unknown>
    )) {
      if (FORBIDDEN_PAYMENT_KEYS.has(key.trim().toLowerCase())) {
        continue;
      }
      if (entry === undefined) {
        continue;
      }
      out[key] = sanitizePayloadValue(entry);
    }
    return out as T;
  }
  return value;
}

function buildRouteSummary(
  routePlan: RoutePlanResponse | null
): Record<string, unknown> | null {
  if (!routePlan || !Array.isArray(routePlan.routes) || routePlan.routes.length === 0) {
    return null;
  }
  const activeRoute =
    routePlan.routes.find((route) => route.id === routePlan.active_route_id) ??
    routePlan.routes[0];
  if (!activeRoute) {
    return null;
  }
  const alternates = routePlan.routes
    .filter((route) => route.id !== activeRoute.id)
    .slice(0, 4)
    .map((route) => ({
      id: route.id,
      name: route.name,
      distance_km: route.distance_km,
      duration_min: route.duration_min,
      landslide_risk: route.landslide_risk,
      vehicle_note: route.vehicle_note,
    }));

  return {
    id: activeRoute.id,
    name: activeRoute.name,
    distance_km: activeRoute.distance_km,
    duration_min: activeRoute.duration_min,
    landslide_risk: activeRoute.landslide_risk,
    vehicle_note: activeRoute.vehicle_note,
    highlights: activeRoute.highlights.slice(0, 4),
    alternates,
  };
}

function buildItineraryPayload(
  details: ItineraryDetailsResponse | null | undefined
): Record<string, unknown>[] {
  if (!details || !Array.isArray(details.day_plans)) {
    return [];
  }
  return details.day_plans.slice(0, 45).map((dayPlan) => {
    const entry: Record<string, unknown> = {
      day: dayPlan.day,
      title: dayPlan.title,
      stops: Array.isArray(dayPlan.stops) ? [...dayPlan.stops] : [],
    };
    if (typeof dayPlan.advisory === "string" && dayPlan.advisory.trim().length > 0) {
      entry.advisory = dayPlan.advisory.trim();
    }
    return entry;
  });
}

export function sanitizeDossierFilename(
  destination: string,
  fallbackFilename?: string | null
): string {
  if (typeof fallbackFilename === "string" && fallbackFilename.trim().length > 0) {
    const cleaned = stripControlChars(fallbackFilename)
      .trim()
      .replace(/^["']|["']$/g, "")
      .replace(/[/\\]/g, "");
    if (/\.pdf$/i.test(cleaned)) {
      const rawStem = cleaned.slice(0, -4);
      const safeStem = rawStem
        .replace(/[^A-Za-z0-9._-]+/g, "-")
        .replace(/-{2,}/g, "-")
        .replace(/^[._-]+|[._-]+$/g, "")
        .slice(0, 72);
      if (safeStem.length > 0) {
        return `${safeStem}.pdf`;
      }
    }
  }

  const slug = stripControlChars(destination || "trip")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);

  return `pothik-field-dossier-${slug.length > 0 ? slug : "trip"}.pdf`;
}

export function buildFieldDossierPayload(
  input: DossierBuildInput
): DossierExportRequest {
  const origin = stripControlChars(input.origin).trim() || "Siliguri";
  const destination = stripControlChars(input.destination).trim() || "Darjeeling";
  const days = Number.isFinite(input.days)
    ? clampNumber(input.days, 1, 21)
    : 3;
  const travelers = Number.isFinite(input.travelers)
    ? clampNumber(input.travelers, 1, 25)
    : 2;
  const travelMonth = Number.isFinite(input.travelMonth)
    ? clampNumber(input.travelMonth, 1, 12)
    : null;
  const budgetInr =
    Number.isFinite(input.budgetInr) && input.budgetInr > 0
      ? Math.round(input.budgetInr)
      : null;
  const departureHour = parseDepartureHourFloat(input.departureHour);

  const normalizedRoomCode =
    input.options.includeCrewRoom &&
    typeof input.roomCode === "string" &&
    input.roomCode.trim().length > 0
      ? stripControlChars(input.roomCode).trim().toUpperCase()
      : null;

  const corridorIdCandidate =
    (typeof input.corridorId === "string" && input.corridorId.trim().length > 0
      ? input.corridorId.trim()
      : null) ??
    (input.routePlan && input.routePlan.active_route_id.trim().length > 0
      ? input.routePlan.active_route_id.trim()
      : null);

  const rawPayload: DossierExportRequest = {
    origin,
    destination,
    corridor_id: corridorIdCandidate,
    days,
    travelers,
    age_group: input.profile,
    budget_inr: budgetInr,
    departure_hour: departureHour,
    travel_month: travelMonth,
    room_code: normalizedRoomCode,
    itinerary: buildItineraryPayload(input.itineraryDetails),
    route_summary: buildRouteSummary(input.routePlan),
    constraint_report: input.options.includeSafetyReport
      ? input.constraintReport
      : null,
    proactive_report: input.options.includeWeatherAdvisory
      ? input.proactiveReport
      : null,
  };

  return sanitizePayloadValue(rawPayload);
}

export async function blobToBase64(blob: Blob): Promise<string> {
  if (typeof blob.arrayBuffer === "function") {
    const buffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 1) {
      const byte = bytes[i];
      if (byte !== undefined) {
        binary += String.fromCharCode(byte);
      }
    }
    return btoa(binary);
  }

  if (typeof FileReader !== "undefined") {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === "string" ? reader.result : "";
        const commaIdx = result.indexOf(",");
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      };
      reader.onerror = () => {
        reject(reader.error ?? new Error("Unable to read PDF data."));
      };
      reader.readAsDataURL(blob);
    });
  }

  throw new Error("Base64 encoding is unavailable in this environment.");
}

export function triggerBlobDownload(
  blob: Blob,
  filename: string
): BlobDownloadResult {
  const safeFilename = sanitizeDossierFilename("trip", filename);
  if (
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function" ||
    typeof document === "undefined"
  ) {
    return { downloaded: false, filename: safeFilename };
  }

  let objectUrl: string | null = null;
  try {
    objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = safeFilename;
    anchor.rel = "noopener";
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    return { downloaded: true, filename: safeFilename };
  } catch {
    return { downloaded: false, filename: safeFilename };
  } finally {
    if (objectUrl !== null && typeof URL.revokeObjectURL === "function") {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

export function buildPrintableDossierModel(
  input: DossierBuildInput
): PrintableDossierModel {
  const origin = stripControlChars(input.origin).trim() || "Siliguri";
  const destination = stripControlChars(input.destination).trim() || "Darjeeling";
  const activeRoute = input.routePlan?.routes.find(
    (route) => route.id === input.routePlan?.active_route_id
  );
  const corridorLine = activeRoute
    ? `${origin} to ${destination} via ${activeRoute.name}`
    : `${origin} to ${destination}`;

  const metadataLine = [
    `${input.days}d`,
    `${input.travelers} pax`,
    formatDisplayMoney(input.budgetInr, "INR"),
    input.profile,
    `Depart ${input.departureHour} IST`,
  ].join(" · ");

  const roomCode =
    input.options.includeCrewRoom &&
    typeof input.roomCode === "string" &&
    input.roomCode.trim().length > 0
      ? stripControlChars(input.roomCode).trim().toUpperCase()
      : null;

  const safetyBullets: string[] = [];

  if (input.options.includeSafetyReport) {
    if (input.constraintReport) {
      if (input.constraintReport.summary.trim().length > 0) {
        safetyBullets.push(input.constraintReport.summary.trim());
      }
      for (const warning of input.constraintReport.warnings.slice(0, 6)) {
        const remediation = warning.remediation.trim();
        safetyBullets.push(
          remediation.length > 0
            ? `${warning.title}: ${remediation}`
            : warning.title
        );
      }
      const recommendedHour =
        input.constraintReport.auto_adjustments.recommended_departure_hour;
      if (recommendedHour && recommendedHour.trim().length > 0) {
        safetyBullets.push(
          `Recommended hill departure window: ${recommendedHour.trim()}.`
        );
      }
    } else {
      safetyBullets.push(
        "Confirm daylight hill departure before leaving Siliguri, NJP, or Bagdogra."
      );
    }
  }

  if (input.options.includeWeatherAdvisory && input.proactiveReport) {
    if (input.proactiveReport.triggers.length > 0) {
      for (const trigger of input.proactiveReport.triggers.slice(0, 4)) {
        const remediation = trigger.remediation.trim();
        safetyBullets.push(
          remediation.length > 0
            ? `${trigger.title}: ${remediation}`
            : trigger.title
        );
      }
    } else if (input.proactiveReport.summary.trim().length > 0) {
      safetyBullets.push(input.proactiveReport.summary.trim());
    }
  }

  const permitBullets = input.options.includePermitReminder
    ? [...PERMIT_REMINDER_BULLETS]
    : [];

  const helplines = input.options.includeEmergencyDirectory
    ? EMERGENCY_HELPLINES
    : [];

  return {
    title: "Pothik Offline Field Dossier",
    corridorLine,
    metadataLine,
    roomCode,
    safetyBullets,
    permitBullets,
    helplines,
    generatedAtIso: new Date().toISOString(),
  };
}
