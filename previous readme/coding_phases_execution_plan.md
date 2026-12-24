# Pothik — Adaptive Hill & Local Travel Companion | 24-Hour Coding Phases & Milestones

**Team:** CHRONEMICS' | **Event:** Vibe Code 1.0 | **GitHub Repo:** https://github.com/bratinbardhan/Pothik.git

This roadmap breaks the build into 6 testable vertical slices designed for rapid execution in Antigravity (or any coding agent), ensuring a working, demo-ready product at every checkpoint.

---

## Phase 1: Project Scaffold, Verified Seed Data & UI Shell (Hours 0–4)
**Goal:** Bootable monorepo with real North Bengal/Sikkim geospatial data rendered on an interactive Leaflet map.
* **Backend Deliverables:**
  * `/backend` structure (`main.py`, `db.py`, `schemas.py`, `requirements.txt`, `.env.example`).
  * `/backend/data/north_bengal_seed.json` containing 10 regional hubs, primary + 2 vetted alternate corridor waypoints, en-route stops, budget/diet-tagged stays and eateries (`has_stay_and_dine`), local cab fare bands, and verified emergency numbers.
  * Endpoints: `GET /api/health`, `GET /api/destinations`, `GET /api/corridors`, `GET /api/emergency-directory`.
* **Frontend Deliverables:**
  * `/frontend` Vite + React + Tailwind + `lucide-react` + `react-leaflet`.
  * Design tokens (`#FDFBF7`, `#2A4356`, `#D48822`, `#2E6F40`, `#C0392B`), sticky 3-step navbar, docked `Group Room`, `Fair Meet-Up`, and `SOS` triggers, and Leaflet map plotting all seed destinations.
* **Verification Gate:** Both servers start cleanly; map renders all 10 hubs; zero console/CORS errors.
* **Git Milestone:** `feat(phase-1): initialize monorepo, regional seed dataset, and leaflet ui shell`

---

## Phase 2: Step 01 (Explore) & Step 03 (Live Budget Engine) (Hours 4–8)
**Goal:** Natural-language trip discovery, 3+ budget-first options, and real-time group budget math.
* **Backend Deliverables:**
  * `POST /api/explore`: Gemini Free Tier structured JSON parser + 3-option age-aware generator with deterministic Python fallback if API rate-limited.
  * `POST /api/budget/calculate`: Deterministic split separating shared fixed costs (vehicle/rooms) from variable per-head costs (food/tickets) with automatic vehicle-tier thresholds (Shared Sumo vs. Sedan vs. SUV).
* **Frontend Deliverables:**
  * Layman "Vibe Prompt" bar + editable quick filters (Budget, Solo/Group count, Age Group, Diet).
  * 3+ selectable trip option cards showing per-person cost, pacing, and age suitability.
  * Interactive Group Roster panel (add/remove members) with instant budget breakdown updates.
* **Verification Gate:** Typing a plain-English prompt returns 3 valid options; adding/removing a member updates per-person cost immediately.
* **Git Milestone:** `feat(phase-2): add layman ai intake, 3-option generator, and live budget engine`

---

## Phase 3: Step 02 (Accurate Hill Maps, 3 Routes & Mid-Trip Re-Plan) (Hours 8–13)
**Goal:** Real road-snapped routing, landslide bypass switching, en-route discovery, and mid-trip adaptation.
* **Backend Deliverables:**
  * `POST /api/routes`: OpenRouteService Directions integration (with OSRM fallback) generating road-snapped polylines, real km, elevation, and hill-buffered ETAs for 1 primary + 2 alternate routes using corridor waypoints.
  * `POST /api/replan`: Mid-trip re-planner preserving completed legs while regenerating remaining days, stops, routes, and revised per-person budgets.
  * Automated rule checks for `WB`/`SK` border taxi handoffs and NJP/Bagdogra return traffic buffers.
* **Frontend Deliverables:**
  * Interactive route switcher displaying Primary + Alt 1 + Alt 2 polylines on Leaflet.
  * One-click **"Landslide / Route Blocked"** toggle updating map path, ETA, and en-route pins.
  * Unified Day/Multi-Day itinerary view (best travel hours, rush badge, stays/eateries with Stay+Dine filter, local cab directory).
  * **"Plan Changed Mid-Trip"** drawer.
* **Verification Gate:** Switching to Alt 1/Alt 2 redraws real road geometry and swaps en-route stops; mid-trip replan updates remaining itinerary cleanly.
* **Git Milestone:** `feat(phase-3): integrate ors hill routing, landslide reroute, and mid-trip replanner`

---

## Phase 4: Multi-Phone Room Sync, Fair Meet-Up & Live Auto-SOS (Hours 13–18)
**Goal:** Real-time multi-device collaboration, road-time midpoint math, and automatic GPS emergency broadcasting.
* **Backend Deliverables:**
  * FastAPI WebSocket hub (`/ws/rooms/{room_code}`) backed by SQLite for live room creation, joining, state sync, and `SOS_TRIGGERED` / `SOS_RESOLVED` broadcasts.
  * `POST /api/meetup`: ORS Matrix API solver ranking fair hangout cafes or optimal Trip Rally Hubs with per-friend travel times.
  * `GET /api/nearby-safety`: Overpass API query for nearby `hospital`, `police`, and `toilets` with curated regional fallback.
* **Frontend Deliverables:**
  * Group Room modal with 6-character code, shareable link, and live member list.
  * Fair Meet-Up panel plotting all friends' origins and the recommended midpoint on Leaflet.
  * Persistent SOS trigger activating `watchPosition`, broadcasting live coordinates to all phones, rendering pulsing SOS alert banner/pin on peers' screens, and listing nearby hospitals/police/washrooms.
* **Verification Gate:** Open app on 2 devices/browsers in the same room -> changes sync instantly; triggering SOS on Device A displays live alert and GPS pin on Device B.
* **Git Milestone:** `feat(phase-4): implement websocket group rooms, fair meetup matrix, and live auto-sos`

---

## Phase 5: Weather, Permits, Expense Split & PDF Export (Hours 18–21)
**Goal:** Complete operational readiness and offline-usable PDF output.
* **Backend Deliverables:**
  * `GET /api/weather-pack`: Open-Meteo live forecast + elevation-aware clothing/gear/cash-buffer generator.
  * `POST /api/expenses` & settlement calculator synced via WebSocket.
  * `POST /api/export-pdf`: Pure-Python `ReportLab` generator streaming a formatted multi-page PDF Trip Pass.
* **Frontend Deliverables:**
  * Weather & Packing checklist card + Golden Window / Sikkim Permit & non-Aadhaar ID warning card.
  * Quick Expense Split & Settle ledger inside Step 03.
  * One-click **"Download PDF Trip Pass"** button.
* **Verification Gate:** PDF downloads cleanly with itinerary, 3 routes, budget table, stays/food, packing list, and SOS directory.
* **Git Milestone:** `feat(phase-5): add open-meteo packing, permits, expense split, and pdf export`

---

## Phase 6: Explainable AI, Offline Cache & Demo Polish (Hours 21–24)
**Goal:** Judge-ready UX polish, offline resilience, and presentation verification.
* **Deliverables:**
  * Collapsible **"Why This Plan?"** explainable AI drawer (F20).
  * `localStorage` offline Trip Pass cache so active plans remain viewable without network.
  * Mobile viewport audit across all 3 steps and drawers; clean `README.md` with setup instructions; final audit of `chronemics_vibe_code_1_0_log.md`.
  * End-to-end 3-minute live demo dry run over `cloudflared` HTTPS tunnel on phones.
* **Git Milestone:** `chore(phase-6): add explainable ai drawer, offline cache, mobile polish, and demo docs`