import type { TravelerProfile } from "@/api/types";

export interface PlanUrlParams {
  origin: string;
  destination: string;
  days: number;
  travelers: number;
  budgetInr: number;
  profile: TravelerProfile;
  travelMonth: number;
  departureHour: string;
  roomCode?: string;
}

export const PLAN_URL_BOUNDS = {
  daysMin: 1,
  daysMax: 14,
  travelersMin: 1,
  travelersMax: 20,
  budgetMin: 1000,
  budgetMax: 500000,
  monthMin: 1,
  monthMax: 12,
} as const;

export const DEFAULT_PLAN_URL_PARAMS: PlanUrlParams = {
  origin: "Siliguri",
  destination: "Darjeeling",
  days: 3,
  travelers: 4,
  budgetInr: 18000,
  profile: "Youth",
  travelMonth: 11,
  departureHour: "07:30",
};

const VALID_PROFILES: Readonly<Record<string, TravelerProfile>> = {
  youth: "Youth",
  family: "Family",
  seniors: "Seniors",
  mixed: "Mixed",
};

const ROOM_CODE_PATTERN = /^[A-Z0-9-]{4,16}$/;
const DEPARTURE_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_PLACE_LENGTH = 80;

function stripControlChars(value: string): string {
  let out = "";
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      out += value.charAt(i);
    }
  }
  return out;
}

function sanitizePlace(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") {
    return null;
  }
  const cleaned = stripControlChars(raw).trim().replace(/\s+/g, " ");
  if (cleaned.length === 0) {
    return null;
  }
  return cleaned.slice(0, MAX_PLACE_LENGTH);
}

export function clampBoundedInt(
  raw: number,
  min: number,
  max: number
): number {
  const rounded = Math.round(raw);
  if (rounded < min) {
    return min;
  }
  if (rounded > max) {
    return max;
  }
  return rounded;
}

function parseClampedInt(
  raw: string | null,
  min: number,
  max: number
): number | null {
  if (raw === null) {
    return null;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return null;
  }
  return clampBoundedInt(parsed, min, max);
}

export function normalizeTravelerProfile(
  raw: string | null | undefined
): TravelerProfile | null {
  if (typeof raw !== "string") {
    return null;
  }
  return VALID_PROFILES[raw.trim().toLowerCase()] ?? null;
}

export function normalizeDepartureHour(
  raw: string | null | undefined
): string | null {
  if (typeof raw !== "string") {
    return null;
  }
  const trimmed = raw.trim();
  return DEPARTURE_TIME_PATTERN.test(trimmed) ? trimmed : null;
}

export function normalizeRoomCode(
  raw: string | null | undefined
): string | null {
  if (typeof raw !== "string") {
    return null;
  }
  const normalized = raw.trim().toUpperCase();
  return ROOM_CODE_PATTERN.test(normalized) ? normalized : null;
}

export function parsePlanSearchParams(
  search: string | URLSearchParams
): Partial<PlanUrlParams> {
  let params: URLSearchParams;
  if (typeof search === "string") {
    const cleaned = search.startsWith("?") ? search.slice(1) : search;
    params = new URLSearchParams(cleaned);
  } else {
    params = search;
  }

  const parsed: Partial<PlanUrlParams> = {};

  const origin = sanitizePlace(params.get("origin"));
  if (origin !== null) {
    parsed.origin = origin;
  }

  const destination = sanitizePlace(
    params.get("dest") ?? params.get("destination")
  );
  if (destination !== null) {
    parsed.destination = destination;
  }

  const days = parseClampedInt(
    params.get("days"),
    PLAN_URL_BOUNDS.daysMin,
    PLAN_URL_BOUNDS.daysMax
  );
  if (days !== null) {
    parsed.days = days;
  }

  const travelers = parseClampedInt(
    params.get("travelers"),
    PLAN_URL_BOUNDS.travelersMin,
    PLAN_URL_BOUNDS.travelersMax
  );
  if (travelers !== null) {
    parsed.travelers = travelers;
  }

  const budgetInr = parseClampedInt(
    params.get("budget"),
    PLAN_URL_BOUNDS.budgetMin,
    PLAN_URL_BOUNDS.budgetMax
  );
  if (budgetInr !== null) {
    parsed.budgetInr = budgetInr;
  }

  const profile = normalizeTravelerProfile(params.get("profile"));
  if (profile !== null) {
    parsed.profile = profile;
  }

  const travelMonth = parseClampedInt(
    params.get("month"),
    PLAN_URL_BOUNDS.monthMin,
    PLAN_URL_BOUNDS.monthMax
  );
  if (travelMonth !== null) {
    parsed.travelMonth = travelMonth;
  }

  const departureHour = normalizeDepartureHour(params.get("depart"));
  if (departureHour !== null) {
    parsed.departureHour = departureHour;
  }

  const roomCode = normalizeRoomCode(params.get("room"));
  if (roomCode !== null) {
    parsed.roomCode = roomCode;
  }

  return parsed;
}

export function buildPlanSearchParams(params: Partial<PlanUrlParams>): string {
  const query = new URLSearchParams();

  const origin = sanitizePlace(params.origin);
  if (origin !== null) {
    query.set("origin", origin);
  }

  const destination = sanitizePlace(params.destination);
  if (destination !== null) {
    query.set("dest", destination);
  }

  if (typeof params.days === "number" && Number.isFinite(params.days)) {
    query.set(
      "days",
      String(
        clampBoundedInt(
          params.days,
          PLAN_URL_BOUNDS.daysMin,
          PLAN_URL_BOUNDS.daysMax
        )
      )
    );
  }

  if (
    typeof params.travelers === "number" &&
    Number.isFinite(params.travelers)
  ) {
    query.set(
      "travelers",
      String(
        clampBoundedInt(
          params.travelers,
          PLAN_URL_BOUNDS.travelersMin,
          PLAN_URL_BOUNDS.travelersMax
        )
      )
    );
  }

  if (
    typeof params.budgetInr === "number" &&
    Number.isFinite(params.budgetInr)
  ) {
    query.set(
      "budget",
      String(
        clampBoundedInt(
          params.budgetInr,
          PLAN_URL_BOUNDS.budgetMin,
          PLAN_URL_BOUNDS.budgetMax
        )
      )
    );
  }

  const profile = normalizeTravelerProfile(params.profile);
  if (profile !== null) {
    query.set("profile", profile);
  }

  if (
    typeof params.travelMonth === "number" &&
    Number.isFinite(params.travelMonth)
  ) {
    query.set(
      "month",
      String(
        clampBoundedInt(
          params.travelMonth,
          PLAN_URL_BOUNDS.monthMin,
          PLAN_URL_BOUNDS.monthMax
        )
      )
    );
  }

  const departureHour = normalizeDepartureHour(params.departureHour);
  if (departureHour !== null) {
    query.set("depart", departureHour);
  }

  const roomCode = normalizeRoomCode(params.roomCode);
  if (roomCode !== null) {
    query.set("room", roomCode);
  }

  return query.toString();
}

export function buildCrewRoutePath(
  roomCode: string,
  options?: { guest?: boolean }
): string {
  const normalized = normalizeRoomCode(roomCode);
  if (normalized === null) {
    return "/crew";
  }
  const basePath = `/crew/${normalized}`;
  return options?.guest ? `${basePath}?guest=1` : basePath;
}
