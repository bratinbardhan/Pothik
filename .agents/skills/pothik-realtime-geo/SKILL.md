---
name: pothik-realtime-geo
description: "Real-time geocoding, OSRM road routing and distance matrices, Overpass POI discovery, market-calibrated NER pricing, and safe SQLite patterns for Pothik FastAPI backend and frontend API wiring. Do not use for visual styling, CSS, or 3D artwork (use pothik-brand-heritage or threejs-skills instead)."
---

# Pothik Real-Time Geo, Routing, Pricing & SQLite Rules

Apply this guide when building or modifying FastAPI endpoints (`backend/main.py`), backend engines (`backend/*.py`), or frontend API wiring (`frontend/src/api.js`) for Pothik.

## 1. Zero Hardcoded-Stub Override Rule

- **Never silently override user input:** Never replace a user-typed location or live browser GPS coordinates with a hardcoded town (such as silently defaulting to `"Siliguri"` or `"Darjeeling"`) when the backend is online.
- **Live Search & Reverse Geocoding:** Resolve user location queries through `/api/geo/search` (Photon `https://photon.komoot.io/api/` with OpenStreetMap Nominatim `https://nominatim.openstreetmap.org/search` fallback) and resolve live GPS coordinates through `/api/geo/reverse` (Nominatim `https://nominatim.openstreetmap.org/reverse`).
- **Propagate Real Coordinates:** Pass resolved `[lat, lng]` coordinates cleanly through:
  - Corridor & highway routing (`backend/route_engine.py`: `compute_corridor_routes`)
  - Daily itinerary & logistics (`backend/logistics_pdf_engine.py`: `get_itinerary_logistics`, `get_weather_and_packing`)
  - Fair Meet-Up optimization (`backend/collab_safety_engine.py`: `solve_fair_meetup`)
  - Nearby hospitals, police, and washrooms (`backend/collab_safety_engine.py`: `fetch_nearby_safety`)
- Only use regional seed/hub lookup tables (`KNOWN_HUBS`, `REGIONAL_LOCATIONS`, `north_bengal_seed.json`) as a fallback when online geocoding fails, times out, or returns zero results.

## 2. External API Hygiene & Bounded Caching

Every outbound HTTP call in Python (`urllib.request` or `httpx`) targeting **Photon**, **Nominatim**, **OSRM Directions**, **OSRM Table**, **Overpass**, or **Open-Meteo** must follow these invariants:

1. **Descriptive User-Agent:** Always send `User-Agent: PothikTravelCompanion/1.0`.
2. **Strict Timeout:** Enforce `timeout <= 5.0` seconds (target `3.0s–4.5s`) on every network request and keep Overpass QL `[timeout:4]` aligned.
3. **Bounded In-Memory TTL Cache:** Cache geocoding, route geometry, weather, and Overpass responses in a bounded in-memory TTL dict (evicting expired or oldest entries when max size is reached) to avoid rate-limiting and repeated latency.
4. **Graceful Offline Fallback:** Catch `(urllib.error.URLError, TimeoutError, ValueError, OSError)` or `httpx.HTTPError` cleanly and fall back only on genuine network failures or empty responses.
5. **Bounded Concurrency:** When snapping multiple corridor alternatives in parallel (`route_engine.py`), cap `ThreadPoolExecutor(max_workers=3)`.

## 3. Accurate Road & Hill Modeling

- **OSRM Road Polylines:** Request `overview=full&geometries=geojson` from `https://router.project-osrm.org/route/v1/driving/...` to compute real road polylines and `distance_km`.
- **Hill Speed Adjustment Factor:** OSRM assumes flat-highway speeds and consistently underestimates Eastern Himalayan hairpin climbs. Apply a `1.25x` duration multiplier when ascending mountain terrain (`lat > 26.82` or elevation `> 600m`) so ETAs reflect realistic North Bengal, Dooars, and Sikkim hill speeds.
- **Landslide & Detour Resilience:** Keep `blocked_corridor_id` detour switching functional in `compute_corridor_routes()` and surface realistic regional vehicle advice (e.g., avoiding steep Pankhabari hairpins for Tempo Travellers, Rangpo WB-SK checkpost buffers).

## 4. Transparent Market-Calibrated Pricing (Strictly INR on Backend)

Keep all backend calculations, schemas (`backend/schemas.py`), and SQLite records strictly in **INR**; convert display currency exclusively on the frontend (`PreferencesContext.jsx` `formatMoney()`).

- **Transport Scaling (`budget_engine.py`, `planner_engine.py`):** Derive transport estimates from real round-trip OSRM `distance_km`, local sightseeing `days`, and headcount vehicle tier:
  - `1–2` travelers: shared Sumo / hatchback tier
  - `3–4` travelers: reserved hill sedan tier
  - `5–7` travelers: high-clearance Innova / Xylo / Bolero SUV tier
  - `8+` travelers: Tempo Traveller or multiple hill SUVs (`ceil(travelers / 7)`)
- **Accommodation Scaling:** Compute rooms needed as `ceil(travelers / 2)` and nights as `max(0, days - 1)`, so `stay_total = daily_stay_inr * ceil(travelers / 2) * max(0, days - 1)`.
- **Food & Activities Scaling:** Scale per-person dining and sightseeing directly by `travelers * days`.
- **Zero-Telemetry API Boundary:** Keep backend source tags internal; frontend components (`frontend/src/api.js` consumers) must never surface raw internal telemetry labels to travelers.

## 5. SQLite, Auth & Windows Safety (`backend/db.py`, `backend/auth_engine.py`, `backend/main.py`)

- **Connection Lifecycle:** Obtain connections via `get_connection()` (`sqlite3.connect(DB_PATH, timeout=5.0, check_same_thread=False)`). Always set `conn.row_factory = sqlite3.Row` and close inside `try / finally: conn.close()` to prevent Windows file-lock leaks.
- **Password Hashing & Session Auth:** Hash passwords with salted PBKDF2-HMAC-SHA256 (`hashlib.pbkdf2_hmac("sha256", ..., 120_000)` + `secrets.token_hex(16)` salt), verify via `hmac.compare_digest`, and issue bearer tokens (`secrets.token_urlsafe(32)`) stored in `user_sessions`.
- **Clean Auth Errors:** Raise `HTTPException` with `400` (validation/duplicate signup) or `401` (invalid login / missing or expired bearer token) returning concise JSON `{"detail": "..."}` messages parsed by `requestJson()` in `frontend/src/api.js`.
