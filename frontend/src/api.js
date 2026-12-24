const API_BASE = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").trim().replace(/\/+$/, "");
const DEFAULT_TIMEOUT_MS = 15000;

function isCoord(lat, lng) {
  if (lat === null || lat === undefined || lat === "" || typeof lat === "boolean") return false;
  if (lng === null || lng === undefined || lng === "" || typeof lng === "boolean") return false;
  const nLat = Number(lat);
  const nLng = Number(lng);
  return (
    Number.isFinite(nLat) &&
    Number.isFinite(nLng) &&
    Math.abs(nLat) <= 90 &&
    Math.abs(nLng) <= 180
  );
}

async function requestJson(path, options = {}) {
  const {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    headers = {},
    signal: externalSignal,
    ...fetchOptions
  } = options;

  const controller = new AbortController();
  let didTimeout = false;
  let onExternalAbort = null;

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      onExternalAbort = () => controller.abort();
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  const safeTimeout = Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0
    ? Number(timeoutMs)
    : DEFAULT_TIMEOUT_MS;
  const timeoutId = setTimeout(() => {
    didTimeout = true;
    controller.abort();
  }, safeTimeout);

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...fetchOptions,
      headers: {
        "Content-Type": "application/json",
        ...headers,
      },
      signal: controller.signal,
    });
  } catch (err) {
    if (didTimeout) {
      const timeoutErr = new Error("Request timed out while contacting Pothik.");
      timeoutErr.isOffline = true;
      timeoutErr.isNetworkError = true;
      timeoutErr.isTimeout = true;
      timeoutErr.status = 0;
      throw timeoutErr;
    }
    if (err?.name === "AbortError") {
      throw err;
    }
    const netErr = new Error(`Cannot reach Pothik backend at ${API_BASE}. Make sure FastAPI is running.`);
    netErr.isOffline = true;
    netErr.isNetworkError = true;
    netErr.isTimeout = false;
    netErr.status = 0;
    throw netErr;
  } finally {
    clearTimeout(timeoutId);
    if (externalSignal && onExternalAbort) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const detail = data?.detail || data?.message || `Request failed (${response.status})`;
    const httpErr = new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
    httpErr.status = response.status;
    httpErr.data = data;
    httpErr.isOffline = false;
    httpErr.isNetworkError = false;
    throw httpErr;
  }

  return data;
}

export function planByVibe(promptOrPayload) {
  const raw =
    typeof promptOrPayload === "string"
      ? { prompt: promptOrPayload }
      : { ...(promptOrPayload || {}) };

  const body = {
    prompt: String(raw.prompt || ""),
    strict_budget: raw.strict_budget !== undefined ? Boolean(raw.strict_budget) : true,
  };
  if (raw.origin) body.origin = String(raw.origin);
  if (isCoord(raw.origin_lat, raw.origin_lng)) {
    body.origin_lat = Number(raw.origin_lat);
    body.origin_lng = Number(raw.origin_lng);
  }
  if (raw.days !== undefined && raw.days !== null && Number.isFinite(Number(raw.days))) {
    body.days = Math.max(1, Number(raw.days));
  }
  if (raw.travelers !== undefined && raw.travelers !== null && Number.isFinite(Number(raw.travelers))) {
    body.travelers = Math.max(1, Number(raw.travelers));
  }
  if (
    raw.budget_per_person_inr !== undefined &&
    raw.budget_per_person_inr !== null &&
    Number.isFinite(Number(raw.budget_per_person_inr)) &&
    Number(raw.budget_per_person_inr) > 0
  ) {
    body.budget_per_person_inr = Math.max(500, Math.round(Number(raw.budget_per_person_inr)));
  }
  if (
    raw.total_budget_inr !== undefined &&
    raw.total_budget_inr !== null &&
    Number.isFinite(Number(raw.total_budget_inr)) &&
    Number(raw.total_budget_inr) > 0
  ) {
    body.total_budget_inr = Math.max(500, Math.round(Number(raw.total_budget_inr)));
  }
  if (
    raw.budget_inr !== undefined &&
    raw.budget_inr !== null &&
    Number.isFinite(Number(raw.budget_inr)) &&
    Number(raw.budget_inr) > 0
  ) {
    body.budget_inr = Math.max(500, Math.round(Number(raw.budget_inr)));
  }
  if (raw.age_group) body.age_group = String(raw.age_group);
  if (raw.food_pref) body.food_pref = String(raw.food_pref);

  return requestJson("/api/plan/vibe", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function planByBudget(payload = {}) {
  const travelers = Math.max(1, Number(payload.travelers) || 2);
  const days = Math.max(1, Number(payload.days) || 2);
  const hasPerPerson =
    payload.budget_per_person_inr !== undefined &&
    payload.budget_per_person_inr !== null &&
    Number.isFinite(Number(payload.budget_per_person_inr)) &&
    Number(payload.budget_per_person_inr) > 0;
  const hasTotalBudget =
    payload.total_budget_inr !== undefined &&
    payload.total_budget_inr !== null &&
    Number.isFinite(Number(payload.total_budget_inr)) &&
    Number(payload.total_budget_inr) > 0;
  const fallbackTotal =
    payload.budget_inr !== undefined &&
    payload.budget_inr !== null &&
    Number.isFinite(Number(payload.budget_inr)) &&
    Number(payload.budget_inr) > 0
      ? Math.max(500, Math.round(Number(payload.budget_inr)))
      : hasTotalBudget
      ? Math.max(500, Math.round(Number(payload.total_budget_inr)))
      : hasPerPerson
      ? Math.max(500, Math.round(Number(payload.budget_per_person_inr) * travelers))
      : 8000;

  const body = {
    budget_inr: fallbackTotal,
    travelers,
    days,
    age_group: payload.age_group || "Youth",
    origin: payload.origin || "Siliguri",
    food_pref: payload.food_pref || "All",
    vibe: payload.vibe || "Balanced",
    strict_budget: payload.strict_budget !== undefined ? Boolean(payload.strict_budget) : true,
  };
  if (isCoord(payload.origin_lat, payload.origin_lng)) {
    body.origin_lat = Number(payload.origin_lat);
    body.origin_lng = Number(payload.origin_lng);
  }
  const cleanPreferred = String(payload.preferred_destination || payload.destination || "").trim();
  if (cleanPreferred) {
    body.preferred_destination = cleanPreferred;
  }
  if (isCoord(payload.dest_lat, payload.dest_lng)) {
    body.dest_lat = Number(payload.dest_lat);
    body.dest_lng = Number(payload.dest_lng);
  }
  if (hasPerPerson) {
    body.budget_per_person_inr = Math.max(500, Math.round(Number(payload.budget_per_person_inr)));
  }
  if (hasTotalBudget) {
    body.total_budget_inr = Math.max(500, Math.round(Number(payload.total_budget_inr)));
  }
  return requestJson("/api/plan/budget-options", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function recalculateGroupBudget(payload = {}) {
  const body = {
    members: Array.isArray(payload.members)
      ? payload.members.map((m) => ({
          name: String(m?.name || "Traveler"),
          origin: String(m?.origin || "Siliguri"),
        }))
      : [{ name: "You", origin: "Siliguri" }],
    days: Math.max(1, Number(payload.days) || 2),
  };
  if (payload.base_daily_stay_inr !== undefined && payload.base_daily_stay_inr !== null) {
    body.base_daily_stay_inr = Number(payload.base_daily_stay_inr);
  }
  if (payload.base_daily_food_per_person_inr !== undefined && payload.base_daily_food_per_person_inr !== null) {
    body.base_daily_food_per_person_inr = Number(payload.base_daily_food_per_person_inr);
  }
  if (payload.base_daily_transport_inr !== undefined && payload.base_daily_transport_inr !== null) {
    body.base_daily_transport_inr = Number(payload.base_daily_transport_inr);
  }
  if (payload.base_activities_per_person_inr !== undefined && payload.base_activities_per_person_inr !== null) {
    body.base_activities_per_person_inr = Number(payload.base_activities_per_person_inr);
  }
  if (
    payload.distance_km !== undefined &&
    payload.distance_km !== null &&
    Number.isFinite(Number(payload.distance_km)) &&
    Number(payload.distance_km) > 0
  ) {
    body.distance_km = Number(payload.distance_km);
  }
  if (payload.destination) {
    body.destination = String(payload.destination);
  }
  if (
    payload.budget_per_person_inr !== undefined &&
    payload.budget_per_person_inr !== null &&
    Number.isFinite(Number(payload.budget_per_person_inr)) &&
    Number(payload.budget_per_person_inr) > 0
  ) {
    body.budget_per_person_inr = Math.max(500, Math.round(Number(payload.budget_per_person_inr)));
  }
  if (
    payload.total_budget_inr !== undefined &&
    payload.total_budget_inr !== null &&
    Number.isFinite(Number(payload.total_budget_inr)) &&
    Number(payload.total_budget_inr) > 0
  ) {
    body.total_budget_inr = Math.max(500, Math.round(Number(payload.total_budget_inr)));
  }
  if (payload.tier && String(payload.tier).trim()) {
    body.tier = String(payload.tier).trim();
  }
  return requestJson("/api/budget/recalculate", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export const recalculateBudget = recalculateGroupBudget;

export function listExpenses(roomCode) {
  return requestJson(`/api/expenses/${encodeURIComponent(roomCode)}`);
}

export function addExpense(payload) {
  return requestJson("/api/expenses", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function deleteExpense(expenseId) {
  return requestJson(`/api/expenses/${encodeURIComponent(expenseId)}`, {
    method: "DELETE",
  });
}

export function getSettlement(roomCode, memberNames = []) {
  const query = memberNames
    .map((m) => (typeof m === "string" ? m.trim() : (m?.name || "").trim()))
    .filter(Boolean)
    .join(",");
  const suffix = query ? `?members=${encodeURIComponent(query)}` : "";
  return requestJson(`/api/expenses/${encodeURIComponent(roomCode)}/settlement${suffix}`);
}

export function getTrendingPicks(origin = "Siliguri", lat = null, lng = null) {
  const params = new URLSearchParams({
    origin: origin || "Siliguri",
  });
  if (isCoord(lat, lng)) {
    params.set("lat", String(Number(lat)));
    params.set("lng", String(Number(lng)));
  }
  return requestJson(`/api/trending-picks?${params.toString()}`);
}

export function searchLocations(query, nearLat = null, nearLng = null, limit = 5) {
  const params = new URLSearchParams({
    q: String(query || ""),
    limit: String(limit),
  });
  if (isCoord(nearLat, nearLng)) {
    params.set("lat", String(Number(nearLat)));
    params.set("lng", String(Number(nearLng)));
  }
  return requestJson(`/api/geo/search?${params.toString()}`);
}

export function reverseGeocodeLocation(lat, lng) {
  return requestJson(`/api/geo/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`);
}

export function recordTrendingPick(payload) {
  return requestJson("/api/trending-picks/record", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function planCorridorRoutes(payload = {}) {
  const body = {
    origin: payload.origin || "Siliguri",
    destination: payload.destination || "Darjeeling",
    blocked_corridor_id: payload.blocked_corridor_id ?? null,
  };
  if (isCoord(payload.origin_lat, payload.origin_lng)) {
    body.origin_lat = Number(payload.origin_lat);
    body.origin_lng = Number(payload.origin_lng);
  }
  if (isCoord(payload.dest_lat, payload.dest_lng)) {
    body.dest_lat = Number(payload.dest_lat);
    body.dest_lng = Number(payload.dest_lng);
  }
  return requestJson("/api/routes/plan", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function getEnrouteHub(destination = "Darjeeling", lat = null, lng = null) {
  const params = new URLSearchParams({
    destination: destination || "Darjeeling",
  });
  if (isCoord(lat, lng)) {
    params.set("lat", String(Number(lat)));
    params.set("lng", String(Number(lng)));
  }
  return requestJson(`/api/routes/enroute?${params.toString()}`);
}

export function replanMidTrip(payload = {}) {
  const safeDaysLeft = Math.max(1, Math.min(7, Number(payload.days_left ?? payload.remaining_days) || 2));
  const effectiveDisruption = payload.disruption || payload.disruption_type || "Landslide / Roadblock";
  const body = {
    destination: payload.destination || "Darjeeling",
    origin: payload.origin || "Siliguri",
    disruption: effectiveDisruption,
    disruption_type: effectiveDisruption,
    days_left: safeDaysLeft,
    remaining_days: safeDaysLeft,
    travelers: Math.max(1, Math.min(12, Number(payload.travelers) || 2)),
    current_route_name: payload.current_route_name || "",
    requested_changes: Array.isArray(payload.requested_changes) ? payload.requested_changes : [],
  };
  if (
    payload.target_budget_inr !== undefined &&
    payload.target_budget_inr !== null &&
    Number.isFinite(Number(payload.target_budget_inr))
  ) {
    body.target_budget_inr = Math.max(500, Number(payload.target_budget_inr));
  }
  if (payload.custom_note && String(payload.custom_note).trim()) {
    body.custom_note = String(payload.custom_note).trim();
  }
  if (Array.isArray(payload.current_days_plan) && payload.current_days_plan.length > 0) {
    body.current_days_plan = payload.current_days_plan;
  }
  if (
    payload.current_total_inr !== undefined &&
    payload.current_total_inr !== null &&
    Number.isFinite(Number(payload.current_total_inr)) &&
    Number(payload.current_total_inr) > 0
  ) {
    body.current_total_inr = Number(payload.current_total_inr);
  }
  if (
    payload.departure_hour !== undefined &&
    payload.departure_hour !== null &&
    Number.isFinite(Number(payload.departure_hour))
  ) {
    body.departure_hour = Math.max(0, Math.min(23.99, Number(payload.departure_hour)));
  }
  return requestJson("/api/routes/replan", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function checkProactiveTriggers(payload = {}, options = {}) {
  const safeDays = Math.max(1, Math.min(30, Number(payload.days) || 2));
  const safeTravelers = Math.max(1, Math.min(40, Number(payload.travelers) || 2));
  const body = {
    origin: String(payload.origin || "Siliguri").trim() || "Siliguri",
    destination: String(payload.destination || "Darjeeling").trim() || "Darjeeling",
    days: safeDays,
    travelers: safeTravelers,
    age_group: String(payload.age_group || "Mixed").trim() || "Mixed",
    eta_delay_mins:
      payload.eta_delay_mins !== undefined &&
      payload.eta_delay_mins !== null &&
      Number.isFinite(Number(payload.eta_delay_mins))
        ? Math.max(0, Number(payload.eta_delay_mins))
        : 0,
  };
  if (payload.corridor_id && String(payload.corridor_id).trim()) {
    body.corridor_id = String(payload.corridor_id).trim();
  }
  if (
    payload.route_eta_mins !== undefined &&
    payload.route_eta_mins !== null &&
    Number.isFinite(Number(payload.route_eta_mins)) &&
    Number(payload.route_eta_mins) >= 0
  ) {
    body.route_eta_mins = Number(payload.route_eta_mins);
  }
  if (
    payload.departure_hour !== undefined &&
    payload.departure_hour !== null &&
    Number.isFinite(Number(payload.departure_hour))
  ) {
    body.departure_hour = Math.max(0, Math.min(23.99, Number(payload.departure_hour)));
  }
  if (
    payload.travel_month !== undefined &&
    payload.travel_month !== null &&
    Number.isFinite(Number(payload.travel_month))
  ) {
    body.travel_month = Math.max(1, Math.min(12, Math.round(Number(payload.travel_month))));
  }
  if (payload.travel_weekday && String(payload.travel_weekday).trim()) {
    body.travel_weekday = String(payload.travel_weekday).trim();
  }
  if (payload.forecast_override && typeof payload.forecast_override === "object") {
    body.forecast_override = payload.forecast_override;
  }
  return requestJson("/api/routes/proactive-check", {
    method: "POST",
    timeoutMs: 10000,
    ...(options?.signal ? { signal: options.signal } : {}),
    body: JSON.stringify(body),
  });
}

export function generateSmartChecklist(payload) {
  return requestJson("/api/checklist/generate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function createTripRoom(payload) {
  return requestJson("/api/rooms/create", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getTripRoom(roomCode) {
  return requestJson(`/api/rooms/${encodeURIComponent(roomCode)}`);
}

export function joinTripRoom(roomCode, payload) {
  return requestJson(`/api/rooms/${encodeURIComponent(roomCode)}/join`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateRoomChecklist(roomCode, checklist) {
  return requestJson(`/api/rooms/${encodeURIComponent(roomCode)}/checklist`, {
    method: "PUT",
    body: JSON.stringify({ checklist }),
  });
}

export function syncRoomOps(roomCode, { client_id, ops } = {}) {
  const cleanRoom = String(roomCode || "").trim().toUpperCase();
  return requestJson(`/api/rooms/${encodeURIComponent(cleanRoom)}/sync-ops`, {
    method: "POST",
    timeoutMs: 12000,
    body: JSON.stringify({
      client_id: String(client_id || "").trim(),
      ops: Array.isArray(ops) ? ops : [],
    }),
  });
}

export function checkBackendHealth() {
  return requestJson("/api/health");
}

export function getDestinations() {
  return requestJson("/api/destinations");
}

export function getEmergencyDirectory() {
  return requestJson("/api/emergency-directory");
}

export function getNearbySafety(lat = 26.7271, lng = 88.3953) {
  const safeLat = isCoord(lat, lng) ? Number(lat) : 26.7271;
  const safeLng = isCoord(lat, lng) ? Number(lng) : 88.3953;
  return requestJson(`/api/nearby-safety?lat=${encodeURIComponent(safeLat)}&lng=${encodeURIComponent(safeLng)}`);
}

export function solveFairMeetup(payload = {}) {
  const origins = Array.isArray(payload.origins)
    ? payload.origins.map((item, idx) => ({
        name: String(item?.name || `Friend ${idx + 1}`).trim() || `Friend ${idx + 1}`,
        location: String(item?.location || "Siliguri").trim() || "Siliguri",
        lat: isCoord(item?.lat, item?.lng) ? Number(item.lat) : null,
        lng: isCoord(item?.lat, item?.lng) ? Number(item.lng) : null,
      }))
    : [];
  return requestJson("/api/meetup", {
    method: "POST",
    body: JSON.stringify({
      origins,
      mode: payload.mode || "hangout",
    }),
  });
}

export function getRoomWebSocketUrl(roomCode = "LOCAL-DRAFT") {
  const wsBase = API_BASE.replace(/^http/i, "ws");
  const cleanRoom = encodeURIComponent((roomCode || "LOCAL-DRAFT").trim().toUpperCase() || "LOCAL-DRAFT");
  return `${wsBase}/ws/rooms/${cleanRoom}`;
}

export function getWeatherPack(destination = "Darjeeling", days = 3, ageGroup = "Youth", lat = null, lng = null) {
  const qs = new URLSearchParams({
    destination: destination || "Darjeeling",
    days: String(Math.max(1, Number(days) || 1)),
    age_group: ageGroup || "Youth",
  });
  if (isCoord(lat, lng)) {
    qs.set("lat", String(Number(lat)));
    qs.set("lng", String(Number(lng)));
  }
  return requestJson(`/api/weather-pack?${qs.toString()}`);
}

export function getItineraryDetails(payload = {}) {
  const body = {
    origin: payload.origin || "Siliguri",
    destination: payload.destination || "Darjeeling",
    days: Math.max(1, Number(payload.days) || 3),
    budget_inr: Math.max(1000, Number(payload.budget_inr) || 12000),
    food_pref: payload.food_pref || "All",
    stay_and_dine_only: Boolean(payload.stay_and_dine_only),
    travelers: Math.max(1, Number(payload.travelers) || 2),
  };
  if (isCoord(payload.origin_lat, payload.origin_lng)) {
    body.origin_lat = Number(payload.origin_lat);
    body.origin_lng = Number(payload.origin_lng);
  }
  if (isCoord(payload.dest_lat, payload.dest_lng)) {
    body.dest_lat = Number(payload.dest_lat);
    body.dest_lng = Number(payload.dest_lng);
  }
  return requestJson("/api/itinerary/details", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function downloadTripPassPdf(payload = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}/api/export-pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error("Unable to reach the Trip Pass export service right now.");
  }

  if (!response.ok) {
    let detail = `Could not generate Trip Pass PDF (${response.status}).`;
    try {
      const errText = await response.text();
      if (errText) {
        try {
          const parsed = JSON.parse(errText);
          detail = parsed?.detail || parsed?.message || detail;
        } catch {
          detail = errText.slice(0, 180);
        }
      }
    } catch {
      // keep default message
    }
    throw new Error(detail);
  }

  const blob = await response.blob();
  if (!blob || blob.size <= 100) {
    throw new Error("Exported PDF file was empty. Please try again.");
  }

  const disposition = response.headers.get("Content-Disposition") || "";
  const match = disposition.match(/filename\*?=(?:UTF-8''|"?)([^";\n]+)"?/i);
  const safeDest =
    String(payload?.destination || "Trip")
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "Trip";
  const safeDays = Math.max(1, Number(payload?.days) || 3);
  const filename =
    (match && match[1] ? decodeURIComponent(match[1].trim()) : "") ||
    `Pothik_${safeDest}_${safeDays}D_TripPass.pdf`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

export const downloadPdfTripPass = downloadTripPassPdf;

const DOSSIER_FORBIDDEN_KEYS = new Set([
  "vpa",
  "upi",
  "upi_id",
  "upi_vpa",
  "payee_vpa",
  "upi_uri",
  "qr_payload",
]);

function sanitizeDossierObject(value) {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeDossierObject(item));
  }
  if (value && typeof value === "object") {
    const out = {};
    Object.keys(value).forEach((key) => {
      if (!DOSSIER_FORBIDDEN_KEYS.has(String(key).trim().toLowerCase())) {
        out[key] = sanitizeDossierObject(value[key]);
      }
    });
    return out;
  }
  return value;
}

function parseDossierFilename(disposition, fallbackName) {
  const rawHeader = String(disposition || "");
  const match = rawHeader.match(/filename\*?=(?:UTF-8''|"?)([^";\n]+)"?/i);
  if (!match || !match[1]) return fallbackName;
  let candidate = match[1].trim().replace(/^["']|["']$/g, "");
  try {
    candidate = decodeURIComponent(candidate);
  } catch {
    // keep raw candidate if not URI-encoded
  }
  const safeName = candidate.replace(/[\\/\r\n"]/g, "").trim();
  return safeName || fallbackName;
}

export function triggerPdfDownload(blob, filename = "pothik-field-dossier.pdf") {
  if (!blob) return false;
  const safeName = String(filename || "pothik-field-dossier.pdf").trim() || "pothik-field-dossier.pdf";
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = safeName;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
  return true;
}

export async function exportFieldDossierPdf(
  payload = {},
  { timeoutMs = 20000, signal: externalSignal } = {}
) {
  const cleanDest = String(payload?.destination || "").trim();
  if (!cleanDest) {
    const err = new Error("Select a destination before downloading your Field Dossier.");
    err.isOffline = false;
    err.isNetworkError = false;
    err.status = 400;
    throw err;
  }

  const body = {
    origin: String(payload?.origin || "Siliguri").trim() || "Siliguri",
    destination: cleanDest,
    days: Math.max(1, Math.min(21, Math.round(Number(payload?.days) || 3))),
    travelers: Math.max(1, Math.min(25, Math.round(Number(payload?.travelers) || 2))),
    age_group: String(payload?.age_group || "Mixed").trim() || "Mixed",
    itinerary: Array.isArray(payload?.itinerary) ? sanitizeDossierObject(payload.itinerary) : [],
  };

  if (payload?.corridor_id && String(payload.corridor_id).trim()) {
    body.corridor_id = String(payload.corridor_id).trim();
  }
  if (
    payload?.budget_inr !== undefined &&
    payload?.budget_inr !== null &&
    Number.isFinite(Number(payload.budget_inr)) &&
    Number(payload.budget_inr) > 0
  ) {
    body.budget_inr = Math.round(Number(payload.budget_inr));
  }
  if (
    payload?.departure_hour !== undefined &&
    payload?.departure_hour !== null &&
    Number.isFinite(Number(payload.departure_hour))
  ) {
    body.departure_hour = Math.max(0, Math.min(23.99, Number(payload.departure_hour)));
  }
  if (
    payload?.travel_month !== undefined &&
    payload?.travel_month !== null &&
    Number.isFinite(Number(payload.travel_month))
  ) {
    body.travel_month = Math.max(1, Math.min(12, Math.round(Number(payload.travel_month))));
  }

  const cleanRoom = String(payload?.room_code || "").trim().toUpperCase();
  if (cleanRoom && cleanRoom !== "LOCAL-DRAFT") {
    body.room_code = cleanRoom;
  }
  if (payload?.route_summary && typeof payload.route_summary === "object") {
    body.route_summary = sanitizeDossierObject(payload.route_summary);
  }
  if (payload?.constraint_report && typeof payload.constraint_report === "object") {
    body.constraint_report = sanitizeDossierObject(payload.constraint_report);
  }
  if (payload?.proactive_report && typeof payload.proactive_report === "object") {
    body.proactive_report = sanitizeDossierObject(payload.proactive_report);
  }

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    const offlineErr = new Error(
      "Connect briefly to generate the PDF, or print this screen offline."
    );
    offlineErr.isOffline = true;
    offlineErr.isNetworkError = true;
    offlineErr.isTimeout = false;
    offlineErr.status = 0;
    throw offlineErr;
  }

  const controller = new AbortController();
  let didTimeout = false;
  let onExternalAbort = null;

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      onExternalAbort = () => controller.abort();
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  const safeTimeout =
    Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0
      ? Number(timeoutMs)
      : 20000;
  const timeoutId = setTimeout(() => {
    didTimeout = true;
    controller.abort();
  }, safeTimeout);

  let response;
  try {
    response = await fetch(`${API_BASE}/api/dossier/export`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    if (didTimeout) {
      const timeoutErr = new Error(
        "Dossier export took too long. Connect briefly and try again, or print this screen offline."
      );
      timeoutErr.isOffline = true;
      timeoutErr.isNetworkError = true;
      timeoutErr.isTimeout = true;
      timeoutErr.status = 0;
      throw timeoutErr;
    }
    if (err?.name === "AbortError") {
      throw err;
    }
    const netErr = new Error(
      "Connect briefly to generate the PDF, or print this screen offline."
    );
    netErr.isOffline = true;
    netErr.isNetworkError = true;
    netErr.isTimeout = false;
    netErr.status = 0;
    throw netErr;
  } finally {
    clearTimeout(timeoutId);
    if (externalSignal && onExternalAbort) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }

  if (!response.ok) {
    let detail = `Could not prepare the Field Dossier right now (${response.status}).`;
    try {
      const errData = await response.json();
      if (typeof errData?.detail === "string" && errData.detail.trim()) {
        detail = errData.detail.trim();
      } else if (typeof errData?.message === "string" && errData.message.trim()) {
        detail = errData.message.trim();
      }
    } catch {
      // keep calm default copy
    }
    const httpErr = new Error(detail);
    httpErr.status = response.status;
    httpErr.isOffline = false;
    httpErr.isNetworkError = false;
    throw httpErr;
  }

  const blob = await response.blob();
  if (!blob || blob.size <= 100) {
    const emptyErr = new Error("The downloaded dossier file was empty. Please try again.");
    emptyErr.isOffline = false;
    emptyErr.isNetworkError = false;
    emptyErr.status = response.status;
    throw emptyErr;
  }

  const filename = parseDossierFilename(
    response.headers.get("Content-Disposition"),
    "pothik-field-dossier.pdf"
  );
  return { blob, filename };
}

export function signupUser(payload) {
  return requestJson("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function loginUser(payload) {
  return requestJson("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getCurrentUser(token) {
  return requestJson("/api/auth/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function logoutUser(token) {
  return requestJson("/api/auth/logout", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}
