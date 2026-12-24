# Pothik — V2 Master Sub-Phase Execution Plan (7 Phases | 19 Sub-Phases)

**Project:** Pothik — Adaptive Hill & Local Travel Companion
**Team:** CHRONEMICS'
**Repository:** https://github.com/bratinbardhan/Pothik.git
**Live Deployment:** https://pothik-planner.vercel.app
**Primary Region:** Northern West Bengal, Dooars, and Sikkim
**Baseline:** V1.5 Production (Log #00–#82 in `chronemics_vibe_code_1_0_log.md`)

> **Execution Rule for AI Coding Agents:** Execute strictly one sub-phase per prompt. Do not modify files outside the active sub-phase scope. Pass the verification gate, run `npm run build` / `pytest`, and append one concise row (under 15 words per cell, `HH:MM IST`, zero emojis) to `chronemics_vibe_code_1_0_log.md` before advancing.

---

## 1. Master Execution Overview

| Phase | Focus & Feature ID | Sub-Phases | Skills / Packages Required | Exit Gate |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 0** | Governance, Alignment & V2 Skills | 3 (`0A`, `0B`, `0C`) | Author 2 new skills in `.agents/skills/` | Agent passes Read-Only checks; V2 skills saved |
| **Phase 1 (V2.1)** | Neuro-Symbolic Constraint Validator (`F22`) | 3 (`1A`, `1B`, `1C`) | `pothik-neuro-symbolic-rules`, `pytest` | Invalid hill schedules blocked/flagged deterministically |
| **Phase 2 (V2.2)** | Local-First IndexedDB & Sync Queue (`F23`) | 3 (`2A`, `2B`, `2C`) | `pothik-offline-sync-upi`, `dexie` (`4.4.7`) | Offline edits survive reload & replay idempotently |
| **Phase 3 (V2.3)** | Proactive Weather & Delay Triggers (`F24`) | 2 (`3A`, `3B`) | `pothik-neuro-symbolic-rules`, `pothik-realtime-geo` | Rain/slippage triggers preview with INR delta |
| **Phase 4 (V2.4)** | UPI Settlement & Corridor Templates (`F25`) | 3 (`4A`, `4B`, `4C`) | `pothik-offline-sync-upi`, `qrcode-svg` | Valid `upi://pay` QR + sanitized template publishing |
| **Phase 5 (V2.5)** | Bounded Offline Corridor Map Cache (`F26`) | 3 (`5A`, `5B`, `5C`) | `pothik-web-standards-seo`, CacheStorage | Cached corridor pans/zooms fully offline |
| **Phase 6 (V2.6)** | Stress Test, 360px Audit & Release | 2 (`6A`, `6B`) | All workspace skills + grep/build scripts | Zero regressions, zero emojis, Vercel/Render clean |

---

## 2. Skills, Packages & Open-Source Repos Manifest

### 2.1 New Workspace Skills to Author in Phase 0C (`.agents/skills/`)
Preserve all existing skills (`pothik-brand-heritage`, `pothik-realtime-geo`, `pothik-mobile-motion-craft`, `pothik-web-standards-seo`, `pothik-3d-holo-craft`) and add two lean V2 guides:

* **`.agents/skills/pothik-neuro-symbolic-rules/SKILL.md`**
  * Encodes North Bengal, Dooars, and Sikkim operational rules: Rangpo/Melli checkpost hours, Tsomgo/Nathula PAP/RAP cutoffs, Dooars forest safari entry windows (Gorumara/Jaldapara), max safe daily hill driving hours (<= 6.5 hrs daylight target), post-dusk mountain transit warnings, altitude acclimatization step caps (e.g., Gangtok 1,650m -> Lachen 2,750m before Gurudongmar 5,430m), and mandatory `WB`/`SK` border taxi handoff buffers.
  * Enforces strict separation: Gemini parses intent only; Python validates every rule deterministically.
* **`.agents/skills/pothik-offline-sync-upi/SKILL.md`**
  * Encodes the IndexedDB outbox pattern (`client_uuid` + unique `op_id` idempotency keys, field-level server merge instead of full-snapshot overwrites, SQLite `WAL` mode, Safari/iOS IndexedDB safety).
  * Encodes UPI security boundaries: generate `upi://pay` URIs and SVGs client-side only; never persist personal UPI VPAs or bank details in SQLite; sanitize published corridor templates to strip emails, phone numbers, and room codes.

### 2.2 Packages & Open-Source Repositories (Zero Paid Dependencies)
Do **not** fork heavy third-party repositories. Use minimal MIT-licensed packages and lightweight vendored utilities:

* **Frontend IndexedDB:** `dexie` (`v4.4.7`, MIT, `github.com/dexie/Dexie.js`) — `npm install dexie`. Handles Safari/iOS WebKit IndexedDB quirks and schema migrations cleanly.
* **Frontend Inline SVG QR for UPI:** Vendor or install `qrcode-svg` (`github.com/datalog/qrcode-svg`, MIT, dependency-free vanilla JS) so QR codes match Pothik's `#2A4356` / `#FDFBF7` editorial styling with zero external QR image API calls.
* **Offline Map Tile Strategy:** Use native Service Worker `CacheStorage` + bounded OSM/Topo XYZ tile prefetching along corridor bounding boxes for V2.5 (zero extra bundle weight, zero tile hosting bills). Only introduce `pmtiles` (`github.com/protomaps/PMTiles`, ~8KB gzipped) if a static regional `.pmtiles` extract is later hosted on a CDN.
* **Backend Testing:** `pytest` + `httpx` for deterministic unit tests on constraint validation, idempotent sync replay, and budget/UPI math.

---

## 3. Detailed Phase-by-Phase & Sub-Phase Plan

### Phase 0: Governance, Alignment & Skills Setup (No App Code Edits)

#### Sub-Phase 0A — Repo Doc Normalization & Read-Only Codebase Anchor
* **Actions:**
  * Ensure `chronemics_vibe_code_1_0_log.md` is accessible for append-only logging (Log #83+).
  * Run Read-Only Phase 0 audit in Antigravity across `context window/`, `.agents/skills/`, `backend/`, and `frontend/src/`.
* **Verification Gate:** Antigravity accurately lists all active V1.5 engines (`geo_live_engine.py`, `auth_engine.py`, `pdf_engine.py`, `PothikMap3D.jsx`, etc.) and confirms all zero-cost, INR-canonical, 60-30-10 palette, and zero-emoji boundaries without modifying code.

#### Sub-Phase 0B — Macro Research Alignment & Scope Lock
* **Actions:**
  * Unlock `Research Works/global_travel_planning_ecosystem_research_context.md` in Read-Only mode.
  * Map each macro failure (fragmentation, LLM hallucination, dead-zone sync breakage, reactive replanning, unclosed post-trip settlement) to Phases 1–5 while explicitly rejecting flights, GDS, and paid SaaS.
* **Verification Gate:** Approved 1-page alignment summary with zero scope creep.

#### Sub-Phase 0C — Author V2 Workspace Skills & Install Minimal Dependencies
* **Actions:**
  * Create `.agents/skills/pothik-neuro-symbolic-rules/SKILL.md` and `.agents/skills/pothik-offline-sync-upi/SKILL.md`.
  * Install `dexie` in `frontend/package.json` (`npm install dexie`) and `pytest` in `.venv` if not already installed.
  * Vendor `qrcode-svg` utility cleanly into `frontend/src/utils/qrSvg.js` (or install via npm).
* **Verification Gate:** `npm run build` and `uvicorn main:app` succeed cleanly; append Log #83.
* **Git Milestone:** `chore(v2.0): add v2 workspace skills and install dexie for offline-first foundation`

---

### Phase 1 (V2.1): Neuro-Symbolic Hard Constraint Validator (`F22`)

#### Sub-Phase 1A — Regional Constraint Ruleset & Core Validator Engine
* **Files to Create:**
  * `backend/data/regional_constraints.json` — Verified structured rules for Rangpo/Melli checkposts, Tsomgo/Nathula permit lead-time hours and Monday/Tuesday closure notes, Dooars safari shifts (morning/afternoon), elevation tiers (plains < 500m, mid-hills 500–2200m, high-altitude > 2500m), max daily driving hours by age group (`Youth`: 7h, `Family`: 5.5h, `Seniors`: 4.5h), and sunset/dusk cutoffs by season.
  * `backend/constraint_validator.py` — Pure deterministic Python engine accepting `(origin, destination, days, travelers, age_group, departure_hour, route_eta_mins, elevation_m, permits_required)` and returning a typed `ConstraintValidationReport`:
    * `status`: `"verified" | "advisory" | "violation"`
    * `checks_passed`: list of concise verified rule badges
    * `warnings`: structured list (`code`, `severity`, `title`, `reason`, `remediation`, `time_buffer_mins`)
    * `auto_adjustments`: concrete suggestions (e.g., shift departure to 06:30 IST, add acclimatization buffer night in Gangtok, allocate +45 mins for Rangpo `WB`/`SK` cab swap).
* **Verification Gate:** Standalone `backend/tests/test_constraint_validator.py` covering at least 6 deterministic edge cases (Seniors exceeding 4.5h hill drive, late 15:00 Siliguri->Darjeeling dusk arrival, missing 24h Sikkim permit lead time, high-altitude direct ascent without acclimatization).

#### Sub-Phase 1B — Wire Validator into Planner, Route & Re-Plan APIs
* **Files to Modify:** `backend/schemas.py`, `backend/planner_engine.py`, `backend/route_engine.py`, `backend/main.py`.
* **Actions:**
  * Add optional `constraint_report` field to plan option, route plan, itinerary detail, and mid-trip replan response models (100% backward-compatible with existing `api.js` callers).
  * Automatically run `validate_trip_constraints()` inside `/api/plan/vibe`, `/api/plan/budget-options`, `/api/routes/plan`, `/api/itinerary/details`, and `/api/routes/replan`.
* **Verification Gate:** All existing REST endpoints return valid JSON with populated `constraint_report`; `pytest` suite passes 100%.

#### Sub-Phase 1C — Editorial Constraint Badges & Explainable Drawer Integration
* **Files to Modify:** `frontend/src/components/SemanticBadges.jsx`, `frontend/src/components/RouteLiveTab.jsx`, `frontend/src/components/ExplainableDrawer.jsx`.
* **Actions:**
  * Add a calm, flat editorial **Field Verification Strip** in `RouteLiveTab` (Emerald `#2E6F40` when all rules pass; Muga Ochre `#D48822` for advisories; Muted Crimson `#C0392B` for hard violations) showing exact remediation advice.
  * Mirror the full rule breakdown inside `ExplainableDrawer` ("Why This Plan?").
* **Verification Gate:** `npm run build` clean; mobile 360px layout verified; zero emojis; append log row.
* **Git Milestone:** `feat(v2.1): implement deterministic hill constraint validator across planner and route ui`

---

### Phase 2 (V2.2): Local-First IndexedDB Store & Idempotent Offline Sync Queue (`F23`)

#### Sub-Phase 2A — Backend SQLite WAL Mode, `room_ops` Table & Idempotent Sync Endpoint
* **Files to Modify:** `backend/db.py`, `backend/schemas.py`, `backend/budget_engine.py`, `backend/crew_engine.py`, `backend/main.py`.
* **Actions:**
  * Enable SQLite `PRAGMA journal_mode=WAL;` and `busy_timeout` in `db.py` for reliable concurrent multi-phone sync writes.
  * Add `room_ops` table (`op_id TEXT PRIMARY KEY`, `room_code TEXT`, `op_type TEXT`, `client_id TEXT`, `client_ts INTEGER`, `applied_at TEXT`) and optional `client_uuid TEXT UNIQUE` column on `expenses`.
  * Add `POST /api/rooms/{room_code}/sync-ops` accepting an ordered batch of typed operations (`EXPENSE_ADD`, `EXPENSE_DELETE`, `CHECKLIST_TOGGLE`, `MEMBER_JOIN`, `SOS_OFFLINE_PING`). Acknowledge already-applied `op_id` entries without re-inserting, merge field-level updates, and broadcast a single merged `ROOM_STATE_SYNC` over WebSocket.
* **Verification Gate:** `pytest` proves sending the exact same batch of 5 ops twice results in zero duplicate expenses and deterministic merged checklist state.

#### Sub-Phase 2B — Frontend Dexie.js Database & Durable Outbox Sync Engine
* **Files to Create:**
  * `frontend/src/utils/offlineStore.js` — Dexie v4 database (`pothik_offline_v2`) with 4 object stores:
    1. `tripState` (`key`, `roomCode`, `payload`, `updatedAt`)
    2. `pendingOps` (`opId`, `roomCode`, `opType`, `payload`, `clientTs`, `status`, `retryCount`)
    3. `cachedRooms` (`roomCode`, `members`, `expenses`, `checklist`, `lastSyncedAt`)
    4. `corridorPacks` (`corridorId`, `bbox`, `tileCount`, `bytes`, `cachedAt`)
  * `frontend/src/utils/syncEngine.js` — Orchestrates optimistic local writes, listens to `window.addEventListener('online', ...)`, replays `pendingOps` sequentially with exponential backoff on reconnect, and exposes a manual `flushPendingOps(roomCode)` hook (for Safari/iOS compatibility).
* **Verification Gate:** DevTools IndexedDB inspector confirms clean schema creation and idempotent queue insert/flush behavior.

#### Sub-Phase 2C — Wire Offline Mutations & Calm Sync Indicators Across Workspace
* **Files to Modify:** `frontend/src/api.js`, `frontend/src/App.jsx`, `frontend/src/components/BudgetSplitTab.jsx`, `frontend/src/components/CrewPackTab.jsx`, `frontend/src/components/DockedUtilities.jsx`, `frontend/src/components/NetworkStatusBanner.jsx`.
* **Actions:**
  * Route expense add/delete, packing checklist toggles, and offline SOS snapshots through `offlineStore` + `syncEngine` for immediate offline UI feedback and automatic reconnect replay.
  * Update `NetworkStatusBanner` and `CrewPackTab` to display calm `tabular-nums` sync state (e.g., *"Offline — 3 changes queued locally"* with a one-tap **"Sync Now"** button).
* **Verification Gate:** DevTools Offline test: add 2 expenses + toggle 3 packing items -> hard refresh -> data persists -> reconnect -> single sync batch updates SQLite and live-updates a second browser tab with zero duplicates.
* **Git Milestone:** `feat(v2.2): add dexie indexeddb local-first store and idempotent offline sync queue`

---

### Phase 3 (V2.3): Proactive Weather & Delay Mid-Trip Re-Planning Triggers (`F24`)

#### Sub-Phase 3A — Deterministic Weather & Slippage Trigger Evaluator
* **Files to Modify:** `backend/schemas.py`, `backend/logistics_pdf_engine.py`, `backend/route_engine.py`, `backend/main.py`.
* **Actions:**
  * Add `POST /api/routes/proactive-check` accepting active destination, corridor ID, remaining days, current Open-Meteo coordinates, and optional actual delay minutes.
  * Apply deterministic regional thresholds (rainfall > 12mm/hr or WMO thunderstorm/heavy-rain codes -> monsoon landslide risk advisory; visibility/cloud-cover threshold -> Kanchenjunga Golden Window swap; corridor delay > 45 mins -> post-dusk hill driving warning).
  * Return a lightweight preview: affected day index, recommended disruption mode (`landslide` / `weather_fog` / `pace_fatigue`), recommended alternate corridor or indoor/cultural swap, and exact deterministic **per-person INR budget delta**.
* **Verification Gate:** Unit tests with mocked Open-Meteo heavy-rain and clear-sky responses prove triggers fire only when thresholds cross and never produce hallucinated costs.

#### Sub-Phase 3B — Dismissible Field Advisory Strip & One-Tap Re-Plan Pre-Fill
* **Files to Modify:** `frontend/src/api.js`, `frontend/src/App.jsx`, `frontend/src/components/RouteLiveTab.jsx`.
* **Actions:**
  * Run a silent, debounced proactive check when an active corridor/itinerary loads (with silent fallback offline).
  * When triggered, render a compact editorial parchment/ochre advisory card above the active itinerary showing the exact weather/delay trigger, proposed route/day adjustment, and INR delta per person.
  * Clicking **"Preview Adjusted Plan"** opens the existing Guided Mid-Trip Re-Planner pre-filled with the exact disruption type and locked completed days so the user confirms before applying.
* **Verification Gate:** Simulated heavy rain surfaces the advisory card cleanly, previews the INR delta, and applies without overwriting locked completed days.
* **Git Milestone:** `feat(v2.3): add proactive open-meteo weather and delay mid-trip replan triggers`

---

### Phase 4 (V2.4): Post-Trip Closure — One-Tap UPI Settlement & Corridor Templates (`F25`)

#### Sub-Phase 4A — Backend Settlement UPI Payload & Corridor Templates API
* **Files to Modify:** `backend/db.py`, `backend/schemas.py`, `backend/budget_engine.py`, `backend/trending_engine.py`, `backend/main.py`.
* **Actions:**
  * Extend `GET /api/expenses/{room_code}/settlement` to return exact `amount_inr` (rounded to 2 decimals) and formatted transaction notes (`Pothik Split - <Destination>`) ready for client-side `upi://pay` construction. Never store VPAs or financial accounts in SQLite.
  * Create `corridor_templates` table in `db.py` (`id`, `slug`, `title`, `origin`, `destination`, `days`, `corridor_id`, `tier`, `per_person_inr`, `highlights_json`, `verified_rules_count`, `created_at`).
  * Add `POST /api/templates/publish` (strictly sanitizing input to strip member names, emails, phone numbers, and room codes) and `GET /api/templates` (merged as an optional **"Verified Community Trips"** filter in `HotPicksStrip`).
* **Verification Gate:** `pytest` verifies settlement sums balance to zero INR and template publishing strips all private user fields.

#### Sub-Phase 4B — Client-Side UPI Deep Link & Editorial SVG QR Modal
* **Files to Create / Modify:** `frontend/src/utils/qrSvg.js` (vendored `qrcode-svg`), `frontend/src/components/UpiSettleModal.jsx`, `frontend/src/components/BudgetSplitTab.jsx`.
* **Actions:**
  * Add a **"Settle via UPI"** action beside each settlement transfer row in `BudgetSplitTab`.
  * Inside `UpiSettleModal`, allow the receiver's UPI ID (`name@bank`) to be typed locally (session memory only, never sent to server), build a compliant `upi://pay?pa=...&pn=...&am=...&cu=INR&tn=...` link, render a crisp `#2A4356` SVG QR code, offer a direct mobile UPI app launch button, and include a one-tap **"Copy Settlement Summary"** text note.
* **Verification Gate:** QR code scans cleanly into standard UPI apps with exact INR amount and note; zero network requests send the VPA to backend.

#### Sub-Phase 4C — Verified Corridor Template Export & HotPicks Feedback Loop
* **Files to Modify:** `frontend/src/api.js`, `frontend/src/components/CrewPackTab.jsx`, `frontend/src/components/SharePreviewModal.jsx`, `frontend/src/components/HotPicksStrip.jsx`, `frontend/src/App.jsx`.
* **Actions:**
  * Add **"Publish Anonymized Corridor Template"** inside `CrewPackTab` / `SharePreviewModal` with a clear privacy preview showing exactly what gets shared (corridor, days, per-head INR band, verified rules — zero personal info).
  * Add a `Community Verified` filter pill inside `HotPicksStrip` allowing other travelers to load published regional templates into `01 Explore` / `02 Routes & Plan` in one click.
* **Verification Gate:** Publish a Darjeeling trip -> reload `HotPicksStrip` -> click template -> loads cleanly into map and budget engine.
* **Git Milestone:** `feat(v2.4): add client-side upi settlement qr modal and verified corridor templates`

---

### Phase 5 (V2.5): Bounded Offline Corridor Map Tile Caching & Dead-Zone Bundles (`F26`)

#### Sub-Phase 5A — Corridor Bounding-Box Tile Calculator & Service Worker Cache Layer
* **Files to Create / Modify:** `frontend/src/utils/offlineMapCache.js`, `frontend/public/sw.js`.
* **Actions:**
  * Write pure lat/lng -> Web Mercator `(z, x, y)` tile coordinate math in `offlineMapCache.js` that pads a small buffer around the active route bounding box and enumerates tiles across zoom levels `z=10..13` (capped strictly at <= 250 tiles / ~8–12 MB per corridor).
  * Add a dedicated named cache (`pothik-corridor-tiles-v1`) in `sw.js` with cache-first lookup for cached tile URLs and clean `postMessage` progress reporting (`tileFetched / tileTotal`).
* **Verification Gate:** Caching Siliguri -> Darjeeling fetches tiles with throttled concurrency (max 3 concurrent requests), reports exact MB size, and stores metadata in Dexie `corridorPacks`.

#### Sub-Phase 5B — Offline Route Geometry, Emergency POI Bundle & Map Fallback
* **Files to Modify:** `frontend/src/components/PothikMap.jsx`, `frontend/src/components/PothikMap3D.jsx`, `frontend/src/components/RouteLiveTab.jsx`.
* **Actions:**
  * Clicking **"Save Corridor for Dead Zones"** saves three artifacts atomically: (1) bounded 2D map tiles in `CacheStorage`, (2) all 3 corridor GeoJSON polylines + en-route stops in Dexie, and (3) nearby hospitals, police, washrooms, and SOS helplines in Dexie.
  * In `PothikMap3D.jsx`, if the user goes offline where Terrarium 3D DEM tiles cannot load, gracefully auto-switch to 2D Cached Mode with a calm editorial notice instead of a blank WebGL canvas.
* **Verification Gate:** Cache corridor -> toggle DevTools Offline -> pan/zoom active route, toggle Landslide Detour between cached polylines, and click SOS safety pins with zero console errors.

#### Sub-Phase 5C — Transparent Storage Quota Telemetry & One-Tap Cache Controls
* **Files to Modify:** `frontend/src/components/CrewPackTab.jsx`, `frontend/src/components/StorageNoticeBanner.jsx`, `frontend/src/components/AboutHelpPages.jsx`.
* **Actions:**
  * Display exact cached corridors list (`Corridor Name | Tile Count | Est. Size MB`) using `navigator.storage.estimate()` where supported.
  * Wire working per-corridor delete and **"Clear All Offline Map Packs"** buttons inside `CrewPackTab` and `AboutHelpPages` storage management tables.
* **Verification Gate:** Clearing cache drops `pothik-corridor-tiles-v1` cleanly and updates displayed storage metrics immediately.
* **Git Milestone:** `feat(v2.5): add bounded offline corridor tile caching and storage controls`

---

### Phase 6 (V2.6): End-to-End Stress Testing, 360px Audit & Production Release

#### Sub-Phase 6A — Full Automated Backend Suite & Multi-Device Offline Simulation
* **Actions:**
  * Run complete `pytest` suite (`constraint_validator`, `budget_engine`, `route_engine`, `sync-ops` idempotency, `corridor_templates` privacy sanitization, `pdf_engine` ReportLab stream).
  * Run a two-window WebSocket + Offline-Sync simulation (Desktop Chrome + 375px Mobile emulation): join same trip room -> drop Window B offline -> log expense & check packing items -> reconnect -> verify identical merged state and settlement totals across both windows.
* **Verification Gate:** Zero unhandled promise rejections, zero 500 errors, zero duplicate SQLite rows.

#### Sub-Phase 6B — 360px Mobile, Accessibility, Zero-Emoji Audit & Repo Polish
* **Actions:**
  * Audit every new V2 component at `360px` and `430px` width (all buttons >= 44px height, zero horizontal scroll, `MountainFooter` + mobile dock clearance intact).
  * Verify `reduceMotion`, `highContrast`, and frontend display currency switcher (ensuring UPI modal always displays clear INR confirmation alongside display currency).
  * Run automated grep across `backend/`, `frontend/src/`, and all `.md` files to confirm **zero emojis** and **zero hardcoded API keys**.
  * Promote `context window/pothik_technical_readme.md` (updated with V2.1–V2.5 endpoints and features) to root `README.md`, finalize `chronemics_vibe_code_1_0_log.md`, and verify clean `npm run build` for Vercel + `uvicorn` boot for Render.
* **Git Milestone:** `chore(v2.6): complete v2 offline stress tests, 360px audit, and production release sync`