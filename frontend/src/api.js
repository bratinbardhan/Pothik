const API_BASE = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").trim().replace(/\/+$/, "");

async function requestJson(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch (err) {
    throw new Error(`Cannot reach Pothik backend at ${API_BASE}. Make sure FastAPI is running.`);
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const detail = data?.detail || data?.message || `Request failed (${response.status})`;
    throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
  }

  return data;
}

export function planByVibe(promptOrPayload) {
  const payload =
    typeof promptOrPayload === "string"
      ? { prompt: promptOrPayload }
      : { ...(promptOrPayload || {}) };
  return requestJson("/api/plan/vibe", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function planByBudget(payload) {
  return requestJson("/api/plan/budget-options", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function recalculateBudget(payload) {
  return requestJson("/api/budget/recalculate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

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
  if (
    lat !== null &&
    lat !== undefined &&
    lat !== "" &&
    lng !== null &&
    lng !== undefined &&
    lng !== "" &&
    Number.isFinite(Number(lat)) &&
    Number.isFinite(Number(lng))
  ) {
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
  if (
    nearLat !== null &&
    nearLat !== undefined &&
    nearLat !== "" &&
    nearLng !== null &&
    nearLng !== undefined &&
    nearLng !== "" &&
    Number.isFinite(Number(nearLat)) &&
    Number.isFinite(Number(nearLng))
  ) {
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

export function planCorridorRoutes(payload) {
  return requestJson("/api/routes/plan", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getEnrouteHub(destination = "Darjeeling") {
  return requestJson(`/api/routes/enroute?destination=${encodeURIComponent(destination || "Darjeeling")}`);
}

export function replanMidTrip(payload) {
  return requestJson("/api/routes/replan", {
    method: "POST",
    body: JSON.stringify(payload),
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
  return requestJson(`/api/nearby-safety?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`);
}

export function solveFairMeetup(payload) {
  return requestJson("/api/meetup", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getRoomWebSocketUrl(roomCode = "LOCAL-DRAFT") {
  const wsBase = API_BASE.replace(/^http/i, "ws");
  const cleanRoom = encodeURIComponent((roomCode || "LOCAL-DRAFT").trim().toUpperCase() || "LOCAL-DRAFT");
  return `${wsBase}/ws/rooms/${cleanRoom}`;
}

export function getWeatherPack(destination = "Darjeeling", days = 3, ageGroup = "Youth") {
  const qs = new URLSearchParams({
    destination: destination || "Darjeeling",
    days: String(Math.max(1, Number(days) || 1)),
    age_group: ageGroup || "Youth",
  });
  return requestJson(`/api/weather-pack?${qs.toString()}`);
}

export function getItineraryDetails(payload) {
  return requestJson("/api/itinerary/details", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function downloadPdfTripPass(payload) {
  const response = await fetch(`${API_BASE}/api/export-pdf`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(`PDF export failed (${response.status})`);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const slug = String(payload?.destination || "trip")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const link = document.createElement("a");
  link.href = url;
  link.download = `pothik-trip-pass-${slug || "plan"}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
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
