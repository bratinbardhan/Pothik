# Pothik — Adaptive Hill & Local Travel Companion | System Workflow & Architecture (V3 Travel OS)

**Team:** CHRONEMICS'
**Release Lineage:** Vibe Code 1.0 -> V1.5 Production -> V2.6.0 Verified Baseline -> V3 Travel OS Rebuild
**GitHub Repo:** [https://github.com/bratinbardhan/Pothik.git](https://github.com/bratinbardhan/Pothik.git)
**Live Web Deployment:** [https://pothik-planner.vercel.app](https://pothik-planner.vercel.app)
**Active Rebuild Branch:** `v3-rebuild`

This document defines the end-to-end **Pothik V3** user workflow, modular FastAPI + SQLite WAL backend architecture, local-first Dexie v4 offline sync protocol, MapLibre GL v6 / Motion v15 UI isolation rules, and Capacitor 9 native mobile bridge so every developer and AI coding agent builds against one consistent system blueprint.

---

## 1. End-to-End Travel OS User Flow (5-Destination App Shell)

Pothik V3 replaces the legacy single-page tabbed monolith with five focused, deep-linkable URL routes anchored by a persistent **Trip Context Bar** (corridor, days, travelers, animated **Field Verification Seal**, and **Offline Readiness Pill**):

```text
[Persistent App Shell: Desktop 240px Left Rail / Mobile Bottom Dock + Trip Context Bar]
  URL Deep-Links: /plan?origin=...&dest=...&days=...  |  /crew/:roomCode
  Global Preferences: Display Currency (INR-Canonical Backend), High Contrast,
                      Reduced Motion, Battery-Saver Trail Mode, Voice Narration
                                      |
  +-----------------------------------+------------------------------------+
  |                                   |                                    |
  v                                   v                                    v
[1. /plan — Trip Studio]     [2. /live — Map Cockpit]     [3. /crew/:code — Crew Hub]
 - Layman Vibe Prompt OR      - Full-Bleed 2D Leaflet /    - Zero-Account Guest Join
   Structured Controls          Lazy WebGL2 3D MapLibre    - Segmented layoutId Tabs:
 - Strict INR 3-Tier Budget   - Dynamic Sky/Fog/Dusk         * Roster & Offline QR
 - Live Feasibility Gauge       Atmosphere (setSky)          * Swipe-to-Check Packing
   (F22 Rules + 1-Tap Fix)    - 3-Detent TactileBottomSheet  * Stop Voting (F32)
 - Syndicate Fare Benchmark   - Primary vs. 2 Bypasses       * Optimistic INR Ledger
   (F29 Sumo/Hatch/SUV)       - Proactive Weather Check    - Zero-Storage UPI QR Sheet
 - Interactive SVG Altitude     (F24 Visual Bypass Overlay   (F25 Client-Only VPA +
   & AMS Guard (F30)            + Human Confirm Gate)         Native upi:// Launch)
 - Lockable Day Timeline      - Visual Bounding-Box
 - Hot Picks Pulse (F21)        Offline Map Packs (F25)
                                      |
  +-----------------------------------+------------------------------------+
  |                                                                        |
  v                                                                        v
[4. /permits — Permit & Checkpost Desk]        [5. /vault — Offline Vault & Utilities]
 - F28 ILP / RAP / PAP Workflows                - F27 Animated 5/5 Dead-Zone Capsule
 - Indian / Foreign / Child <18 Checklists        ("Prepare Trip for Offline" Runner)
 - Non-Aadhaar ID Warnings (Nathula/N. Sikkim)  - F26 Field Dossier Preview, Section
 - 24h-48h Lead-Time Countdown                    Toggles, Native PDF Save & Print CSS
 - Nathula Mon/Tue & Dooars Monsoon Calendar    - F31 50-Point Local GPS Breadcrumb
 - Rangpo / Melli WB-SK Taxi Handoff Guide        Trail & Offline SMS/SOS Beacon
                                                - F33 Nepali/Bangla/Hindi Phrasebook,
                                                  Pure-Math Sunrise/Dusk Calculator,
                                                  ATM/Fuel/Dead-Zone Waypoints,
                                                  "Right Now" & <10% Survival View
```

### Persistent Cross-Cutting Utilities
1. **Fair Meet-Up Solver (`F06`):** Accessible from Crew Hub and Trip Studio via `TactileBottomSheet`; runs centroid-filtered OSRM Table math to rank fair hangout hubs or multi-origin Trip Rally Points.
2. **Global SOS Trigger & Wellness Care (`F18`, `F31`):** Static 8-contact regional emergency directory loads immediately offline (`112`, `108`, SDMA, Sikkim/WB Tourist Police, STNM Hospital, NH10 helpline), paired with Overpass hospitals/police/washrooms when online and local GPS breadcrumb SOS payloads when disconnected.
3. **Explainable AI Sheet (`F20`):** Accessible from Trip Studio and Live Cockpit inside `TactileBottomSheet`, explaining deterministic rule checks, budget splits, and route scores in plain human language.
4. **Calm Offline Sync Strip (`F23`):** Hidden when online and fully synced; appears as a hairline parchment/Muga strip with pending queue counter and manual **Sync Now** action only when offline or holding queued edits.

---

## 2. Modular Backend & Data Architecture (`backend/`)

During Phase 0B, `backend/main.py` is refactored into a `<120`-line application assembler delegating cleanly to `middleware/`, `routers/`, `schemas/`, `engines/`, and verified `data/` ground truth while preserving 100% compatibility across all 42 existing V2.6 routes plus new V3 intelligence endpoints:

```text
Clients: apps/web (Vercel Web + PWA)  &  apps/mobile (Capacitor 9 Android / iOS)
  |
  |-- HTTPS REST (JSON / PDF) --> FastAPI Assembler (backend/main.py)
  |     |
  |     |-- backend/middleware/
  |     |     |-- security_headers.py   (nosniff, DENY, Referrer-Policy, Permissions-Policy)
  |     |     |-- cors.py               (ALLOWED_ORIGINS: Vercel + localhost + Capacitor origins)
  |     |     |-- rate_limit.py         (Bounded per-IP sliding window; POTHIK_DISABLE_RATE_LIMIT)
  |     |     +-- request_id.py         (Lightweight correlation IDs, zero PII/VPA logging)
  |     |
  |     |-- backend/routers/
  |     |     |-- health.py             (GET /api/health -> version 3.0.0, WAL check, F22-F34 flags)
  |     |     |-- trips.py              (Vibe plan, budget options, itinerary details, Hot Picks, auth)
  |     |     |-- routes.py             (Routes plan, replan, proactive-check, Fair Meet-Up, live geo)
  |     |     |-- rooms.py              (Trip rooms, sync-ops <= 100 ops, expenses, STOP_VOTE, SOS, WS)
  |     |     |-- dossier.py            (POST /api/dossier/export V2.5/V3 + legacy /api/export-pdf)
  |     |     +-- intelligence.py       (GET /api/intelligence/fares, /permits, POST /altitude-profile)
  |     |
  |     +-- backend/engines/ (100% Deterministic Ground Truth + Optional Gemini Free-Tier Intake)
  |           |-- constraint_validator.py  (F22 Hard regional safety, permit, dusk & drive-cap gate)
  |           |-- proactive_engine.py      (F24 Open-Meteo rain/fog/dusk triggers + INR deltas)
  |           |-- field_dossier_engine.py  (F26 Offline 5-section ReportLab A4 PDF, Rs./XML safe)
  |           |-- fare_benchmark_engine.py (F29 Shared Sumo / Hatchback / SUV + Rangpo handoff split)
  |           |-- ams_engine.py            (F30 Elevation curve, >800m AMS jumps, night temp drops)
  |           |-- planner_engine.py, budget_engine.py, route_engine.py, geo_live_engine.py
  |           +-- crew_engine.py, collab_safety_engine.py, logistics_pdf_engine.py, pdf_engine.py,
  |               trending_engine.py, auth_engine.py
  |
  |-- WebSocket (/ws/rooms/{room_code})
  |     |-- ROOM_STATE_SYNC  (Includes originating client_id for echo suppression)
  |     |-- SOS_TRIGGERED / SOS_RESOLVED
  |
  v
SQLite WAL Database (backend/pothik.db) + Static Ground Truth (backend/data/)
  Tables: trip_rooms, room_members, expenses (with client_uuid), room_ops (idempotency ledger),
          sos_events, plan_selections, users, sessions   [ZERO VPA/UPI COLUMNS]
  Data:   north_bengal_seed.json, regional_constraints.json, syndicate_fares.json,
          permit_rules.json, hill_phrasebook.json, corridor_waypoints.json
```

---

## 3. Neuro-Symbolic Grounding & Human-in-the-Loop Invariant

* **LLM Boundary (Stochastic Only):** Gemini Free Tier (`planner_engine.py`) is restricted strictly to parsing plain-language vibe prompts into structured editable intent and phrasing human explanations—with an immediate deterministic Python fallback if no API key or network is available.
* **Deterministic System of Record:** All coordinates, road polylines, driving ETAs, winter `17:00 IST` dusk cutoffs, WB–SK Rangpo/Melli handoffs, permit lead times, Nathula Mon/Tue & Dooars monsoon closures, AMS elevation thresholds, syndicate cab fare bands, INR expense splits, and emergency numbers come strictly from Python engines, pure TypeScript astronomical math, live open APIs (Photon/OSRM/Overpass/Open-Meteo), or verified JSON seed data.
* **Strict Human Confirmation Gate:** Proactive weather checks (`POST /api/routes/proactive-check`) and constraint auto-fix suggestions are strictly read-only. Selecting **Preview Bypass** or **Preview Earlier Start** draws the proposed geometry, `+Xm` buffer, and `+INR` delta without mutating active trip state until the traveler explicitly taps **Confirm & Apply**.

---

## 4. Local-First Offline Sync, Map Packs & Zero-Storage VPA Protocol

### 4.1 Repository-First Dexie v4 Store (`apps/web/src/sync/offlineStore.ts`)
Every screen reads from local IndexedDB (`pothik_offline_v3`, with an automatic in-memory fallback for restricted private browsing modes) before issuing network requests, enabling `0ms` cold boot in cellular dead zones:
* `tripState`: Active origin, destination, corridor, budget, locked days, itinerary snapshot, constraint report, and cached proactive report.
* `pendingOps`: Timestamped, `op_id`-keyed outbox (`MEMBER_JOIN`, `EXPENSE_ADD`, `EXPENSE_DELETE`, `CHECKLIST_TOGGLE`, `CHECKLIST_ADD`, `STOP_VOTE`, `SOS_OFFLINE_PING`).
* `cachedRooms`: Last-known crew roster, checklist map, stop votes, and expense ledger per `room_code`.
* `corridorPacks`: Metadata registry tracking downloaded corridor bounding boxes, tile counts, and shared tile references.
* `breadcrumbs`: Opt-in rolling buffer of the last 50 on-device GPS coordinates (strictly local until user triggers SOS).

### 4.2 Idempotent Sync & Reconciliation (`apps/web/src/sync/syncEngine.ts`)
1. **Trigger Sources:** Flushes automatically on browser `online`, `visibilitychange`, Capacitor `Network.addListener('networkStatusChange')`, or user **Sync Now** tap (Safari/iOS/Android safe; does not rely on Background Sync API).
2. **Local Optimization:** If a user adds and deletes an unsynced expense offline (`EXPENSE_ADD` + `EXPENSE_DELETE` matching the same `client_uuid`), both pending ops cancel locally before hitting the server.
3. **Batch Replay & Conflict Resolution:** Flushes up to `100` ops per request to `POST /api/rooms/{room_code}/sync-ops`. SQLite WAL records each `op_id` in `room_ops` so retries are 100% idempotent. Checklists and `STOP_VOTE` entries merge at field level so two offline phones never overwrite each other.
4. **Error Discipline & Echo Suppression:** `4xx` validation errors quarantine the malformed op cleanly without blocking valid ops; network/timeout failures preserve the queue with exponential backoff. Incoming WebSocket `ROOM_STATE_SYNC` frames carrying the sender's own `client_id` are ignored to prevent feedback loops.

### 4.3 Bounded Offline Corridor Map Packs (`corridorPackManager.ts` + `sw.js`)
* Computes Slippy Map `z/x/y` tile coordinates across zoom levels `10..12` capped strictly at `MAX_TILES_PER_PACK = 160` tiles per corridor, downloading with concurrency `4` and `AbortSignal` cancel support into Cache Storage bucket `pothik-corridor-tiles-v1`.
* `sw.js` protects `pothik-corridor-tiles-v1` inside `PRESERVED_CACHES` during Service Worker activation and serves cached OpenStreetMap and OpenTopoMap `GET` requests Cache-First while offline.
* Deleting a pack checks `corridorPacks` metadata so shared junction tiles (e.g., Siliguri/Sevoke overlapping Darjeeling and Gangtok corridors) are preserved if still referenced by another downloaded pack.

### 4.4 Zero-Storage Client-Only UPI Settlement Data Flow (`F25`)

```text
Crew Ledger (INR Settlement Row)
  -> User opens UpiSettleSheet (TactileBottomSheet)
  -> User types receiver VPA into transient React useState (autoComplete="off")
  -> upiQr.ts validates VPA, builds upi://pay?pa=...&pn=...&am=X.XX&cu=INR&tn=...
     (strips any '@' token from tn note)
  -> qrcode-svg renders 100% offline SVG -> encoded as data:image/svg+xml
     inside <img> on #FFFFFF quiet-zone plate (zero remote calls, zero dangerouslySetInnerHTML)
  -> Web: anchor click / Copy UPI Link  |  Capacitor Mobile: AppLauncher.openUrl(upiUri)
  -> On sheet close, transfer change, or roomCode change: VPA state is wiped immediately.
     NEVER written to localStorage, sessionStorage, IndexedDB, SQLite, URL, API, WS, or PDF.
```

---

## 5. Map Cockpit, 3D Atmosphere & Motion Isolation Architecture

To guarantee smooth 60–120fps performance on mid-range Android devices and zero map flicker:
1. **Strict Map Container Isolation:** Neither Leaflet (`2D`) nor MapLibre GL JS v6 (`3D`) containers are ever wrapped inside Motion `layout` or animated height/width containers. Bottom sheets (`vaul` `TactileBottomSheet`) float cleanly above the full-bleed map canvas (`100dvh` minus nav).
2. **WebGL2 Safety Boundary:** MapLibre GL JS v6 requires WebGL2. `MapLibre3DCanvas` is strictly lazy-loaded (`React.lazy`) inside `FeatureErrorBoundary`, providing an instant 1-tap fallback to 2D Leaflet if a low-memory mobile WebView drops the WebGL context.
3. **Atmospheric 3D Lighting (`setSky` + `setTerrain`):** Lighting presets respond to departure time and weather (dawn, winter `17:00 IST` dusk amber, monsoon landslide mist) and automatically pause alongside Motion transitions whenever `prefers-reduced-motion: reduce` or **Battery-Saver Trail Mode** is active.
4. **GPU-Only Motion Budget:** All `motion/react` animations run inside `<LazyMotion features={domAnimation}>` using GPU-composited properties only (`transform`, `opacity`, `clip-path`, SVG `pathLength`).

---

## 6. Embedded Native Mobile Bridge Architecture (`apps/mobile/` — Capacitor 9)

`apps/mobile` wraps the compiled `apps/web/dist` bundle using **Capacitor 9 (`@capacitor/core` `9.2.x`)** so 100% of business logic, UI, and offline storage stay unified while native capabilities activate automatically on mobile devices through `apps/web/src/sync/nativeBridge.ts`:

| Capability | Web / PWA Behavior (`apps/web`) | Native Mobile Behavior (`Capacitor.isNativePlatform()`) |
| :--- | :--- | :--- |
| **Network Detection** | `navigator.onLine` + `online`/`offline` events | `@capacitor/network` native reachability listener |
| **Field Dossier PDF Export** | Blob download (`URL.createObjectURL`) or `@media print` | `@capacitor/filesystem` save to Downloads + `@capacitor/share` open/share |
| **UPI Settlement Launch** | `<a href="upi://pay?...">` + Copy link + QR plate | `@capacitor/app-launcher` with Android 11+ `<queries>` `upi` intent filter |
| **GPS SOS & Breadcrumbs** | Browser `navigator.geolocation` | `@capacitor/geolocation` native high-accuracy GPS |
| **Haptic Feedback** | Silent no-op | `@capacitor/haptics` (`Light`, `Success`, `Warning`) |
| **Navigation & Safe Areas** | Browser History API + CSS `env(safe-area-inset-*)` | `@capacitor/app` hardware back button closes open sheets before popping routes + `@capacitor/status-bar` `#FBF9F4` styling |
| **Backend CORS Origin** | `[https://pothik-planner.vercel.app](https://pothik-planner.vercel.app)` | `https://localhost` (Android) and `capacitor://localhost` (iOS) whitelisted in `ALLOWED_ORIGINS` |

---

## 7. AI Agent Handoff, Verification & Logging Workflow

1. **Mandatory Reading Order:** Read `pothik_master_agent_context.md`, `pothik_project_specification.md`, `pothik_system_workflow_architecture.md` (this file), `pothik_technical_readme.md`, `pothik_v3_master_rebuild_blueprint.md`, and applicable `.agents/skills/` files before touching code.
2. **Sub-Phase Isolation:** Execute strictly one sub-phase (`0A` through `11B`) at a time within its declared file allowlist on branch `v3-rebuild`.
3. **Automated Quality Gates:** Every sub-phase must pass `pytest backend/tests/ -v`, `tsc --noEmit`, `vitest run`, `npm run build`, and `python scripts/audit_invariants.py` (enforcing zero emojis, zero legacy hexes, and zero VPA storage).
4. **Append-Only Engineering Log:** Append exactly one concise row (under 15 words per cell, `HH:MM IST`, zero emojis) to `chronemics_vibe_code_1_0_log.md` after every completed sub-phase.