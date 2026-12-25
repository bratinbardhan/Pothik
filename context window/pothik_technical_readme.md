# Pothik — Adaptive Hill & Local Travel Companion | Technical README (V3 Travel OS)

Built by **Team CHRONEMICS'** (Vibe Code 1.0 -> V1.5 Production -> `v2.6.0` Verified Baseline -> **V3 Travel OS Rebuild**).
**Live Web Deployment:** [https://pothik-planner.vercel.app](https://pothik-planner.vercel.app)
**Repository:** [https://github.com/bratinbardhan/Pothik.git](https://github.com/bratinbardhan/Pothik.git)
**Production Baseline:** `main` (`v2.6.0`, 50/50 tests, 42 routes)
**Active Rebuild Branch:** `v3-rebuild`

Pothik V3 is a local-first, terrain-resilient **Web + Embedded Native Mobile Travel OS** grounded in **Northern West Bengal, Dooars, and Sikkim** (Siliguri, Bagdogra, NJP, Darjeeling, Kurseong, Mirik, Kalimpong, Lava/Rishyap, Lataguri/Dooars, Gangtok, Pelling, Namchi, Lachung, Lachen, Nathula, and Sandakphu). Built on a 100% zero-cost, open-source stack, it pairs deterministic Python safety, routing, permit, fare, and AMS engines with an offline-first TypeScript/React frontend packaged for both **Vercel (Web + PWA)** and **Android/iOS (Capacitor 9)**.

---

## 1. Travel OS Capabilities (`F00`–`F34`)

### 1. Trip Studio (`/plan`)
* **Layman Vibe Intake & Strict INR 3-Tier Generator (`F01`–`F03`, `F21`):** Gemini Free Tier natural-language parsing with deterministic Python fallback, hard INR ceilings, age-appropriate pacing (`Youth`, `Family`, `Seniors`, `Mixed`), diet filtering, and SQLite-backed Hot Picks Pulse.
* **Live Feasibility Gauge (`F22`):** Deterministic regional constraint validator flagging WB–SK Rangpo/Melli handoffs, permit lead times, Nathula Mon/Tue closures, seasonal IST dusk cutoffs (`17:00 IST` winter), daily hill drive caps, Dooars monsoon closures, and NJP/IXB return buffers with 1-tap auto-fixes.
* **Syndicate Fare Benchmark (`F29`) & SVG Altitude/AMS Guard (`F30`):** Transparent Shared Sumo/Bolero vs. Hatchback vs. SUV fare bands + Rangpo handoff split; animated Motion `pathLength` SVG elevation curve flagging `> 800m` sleep-altitude jumps above `2,500m` with night temperature estimates.
* **Lockable Day Timeline (`F05`, `F11`–`F15`):** Staggered day-by-day itinerary with `locked_days` protection for mid-trip replans, destination-locked stays/dining, and expandable INR cost breakdown.

### 2. Full-Bleed Live Map Cockpit (`/live`)
* **2D Leaflet + Lazy 3D MapLibre GL JS v6 (`F00`, `F08`–`F10`):** Full-viewport map (`100dvh` minus nav) with isolated `L.layerGroup` 2D Street/Topo layers, lazy WebGL2 3D Terrarium DEM terrain inside `FeatureErrorBoundary` (instant 2D fallback), dynamic `setSky` / horizon-fog atmospheric lighting, smooth `flyTo` sweeps, and velocity-aware 3-detent `vaul` bottom sheets.
* **Proactive Weather & Human-Confirmed Bypass Overlay (`F24`):** Read-only `POST /api/routes/proactive-check` draws Primary Corridor (dashed vermilion) vs. Proposed Bypass (solid emerald) with exact `+Xm` buffer and deterministic `+INR` delta; never mutates routes without explicit **Confirm & Apply**.
* **Visual Bounded Offline Corridor Map Packs (`F25`):** Caches Slippy Map tiles (`<= 160` tiles/pack, zoom `10..12`, concurrency `4`, `AbortSignal` cancel, shared-tile-safe deletion) into `pothik-corridor-tiles-v1` with bounding-box preview and SW Cache-First offline serving.

### 3. Offline-First Crew Hub (`/crew/:roomCode`)
* **Zero-Account Guest Rooms & Idempotent Offline Sync (`F04`, `F07`, `F23`):** Direct `/crew/:roomCode` guest links without login walls; SQLite WAL mode + `room_ops` idempotency + Dexie v4 (`pothik_offline_v3`) + `syncEngine.ts` with local add/delete cancellation and WebSocket `client_id` echo suppression.
* **Collaborative Stop Voting (`F32`) & Swipe Checklists:** Offline-queued `STOP_VOTE` (`In`/`Skip`) and field-level merged permit/packing checklists with animated tally bars.
* **Zero-Storage Client-Only UPI Settlement (`F25`):** Offline SVG QR on a `#FFFFFF` quiet-zone plate (`224x224px`), canonical `upi://pay?pa=...&pn=...&am=X.XX&cu=INR&tn=...` deep link (`@` stripped from notes), and native Capacitor `upi://` app launcher. Receiver VPA lives strictly in transient React `useState` and is never stored anywhere.
* **Fair Meet-Up Solver (`F06`):** Centroid-filtered OSRM Table solver ranking fair hangout hubs or multi-origin Trip Rally Points.

### 4. Permit & Checkpost Desk (`/permits`)
* **ILP / RAP / PAP Compliance Desk (`F17`, `F28`):** Interactive workflows for Tsomgo, Nathula, Lachen, Lachung, Gurudongmar, Sandakphu, and Dooars with Indian / Foreign / Child `< 18` checklists, non-Aadhaar ID notices, `24h–48h` lead-time countdowns, closure calendars, and Rangpo/Melli handoff instructions.

### 5. Offline Vault & Hill Utilities (`/vault`)
* **One-Tap Dead-Zone Capsule (`F27`):** Animated 5/5 SVG Readiness Ring verifying cached plan, map pack, room snapshot, Field Dossier PDF, and emergency contacts in one tap before leaving Siliguri/NJP/Bagdogra.
* **High-Trust Printable Field Dossier PDF (`F26`, `F19`):** Offline 5-section ReportLab A4 PDF (`POST /api/dossier/export`, `Rs.`/XML/zero-emoji safe, zero VPA exposure) with in-app section toggles, native mobile Downloads save, and A4 `@media print` screen fallback (while keeping legacy `/api/export-pdf` intact).
* **On-Device GPS Breadcrumb Trail & Offline SOS (`F18`, `F31`):** Opt-in local 50-point GPS trail, offline Haversine distance to nearest checkpost/hospital, static 8-contact regional emergency directory, and `sms:` / WhatsApp / queued `SOS_OFFLINE_PING` beacon.
* **Offline Hill Utility Kit (`F33`):** Bundled Nepali/Bangla/Hindi phonetic phrasebook, pure-TypeScript astronomical Sunrise/Golden-Window calculator, offline ATM/fuel/dead-zone waypoints (`corridor_waypoints.json`), one-handed "Right Now" view, and Battery-Saver Trail Mode (`< 10%` survival card).

### 6. Embedded Native Mobile Shell (`F34`)
* **Capacitor 9 (`apps/mobile/`):** Native Network reachability, high-accuracy Geolocation, Filesystem PDF saving, Share Sheet, Haptics, Status Bar styling, Android hardware back button handling, and Android 11+ `<queries>` `upi://` intent resolution.

---

## 2. Target Monorepo Layout

```text
Pothik/
├── apps/
│   ├── web/                       # React 19 + Vite 8 + TypeScript + Tailwind v4
│   │   ├── public/                # sw.js, manifest.webmanifest
│   │   └── src/
│   │       ├── design-system/     # tokens.css, editorial primitives, motion.ts, TactileBottomSheet
│   │       ├── features/          # trip-studio, live-cockpit, crew-hub, permit-desk, offline-vault, hill-utilities
│   │       ├── sync/              # offlineStore.ts, syncEngine.ts, corridorPackManager.ts, nativeBridge.ts
│   │       ├── store/             # Zustand stores (trip, connectivity, room, preferences)
│   │       ├── api/               # Typed Fetch client (AbortController + offline classification)
│   │       └── routes/            # React Router v7 lazy routes
│   └── mobile/                    # Capacitor 9 Android & iOS shell (webDir -> ../web/dist)
├── backend/                       # Modular FastAPI + SQLite WAL
│   ├── main.py                    # <120-line FastAPI assembler
│   ├── db.py                      # SQLite WAL initialization & connection factory
│   ├── middleware/                # security_headers.py, cors.py, rate_limit.py, request_id.py
│   ├── routers/                   # health.py, trips.py, routes.py, rooms.py, dossier.py, intelligence.py
│   ├── engines/                   # Deterministic regional engines (constraint, proactive, dossier, fares, AMS, etc.)
│   ├── schemas/                   # Modular Pydantic v2 schemas (ops <= 100, itinerary <= 45)
│   ├── data/                      # Verified local JSON ground truth (seed, constraints, fares, permits, phrasebook, waypoints)
│   └── tests/                     # Isolated offline pytest suite (tmp_path SQLite)
├── scripts/                       # audit_invariants.py (zero-emoji, zero-legacy-hex, zero-VPA)
├── docs/                          # ADRs & MOBILE_RELEASE.md
├── context window/                # Master V3 documentation & specs
└── .github/workflows/             # CI/CD quality gates
```

---

## 3. Pinned Zero-Cost Technology Stack

| Layer | Technology & Target Version | Role in Pothik V3 |
| :--- | :--- | :--- |
| **Backend API** | Python `3.13+`, FastAPI, Uvicorn, Pydantic v2, WebSockets | Modular REST routers, room/SOS sync, security headers, rate guards |
| **Persistence** | SQLite WAL (`backend/pothik.db`) + local JSON datasets | Idempotent `room_ops`, `client_uuid` expenses, zero VPA columns |
| **Live Geo & Weather** | Photon, OSRM, 3-Mirror Overpass, Open-Meteo | TTL-cached geocoding, routing, safety POIs, forecasts (`<= 4s` timeout) |
| **LLM & PDF** | Gemini API Free Tier (`httpx`), ReportLab | Optional vibe parsing (deterministic fallback), offline A4 Field Dossier |
| **Frontend Core** | React `19`, TypeScript (`strict`), Vite `8.4.x`, Tailwind CSS `v4`, React Router `v7`, Zustand | Code-split 5-destination Travel OS (`< 120 KB` gzipped initial shell) |
| **Motion & UI Craft** | Motion `15.0.x` (`motion/react`), Vaul, Lucide React, `@floating-ui/dom` | GPU-only springs, `layoutId` transitions, 3-detent sheets, zero emojis |
| **Offline & QR** | Dexie `4.4.x`, Custom `sw.js`, `qrcode-svg` | Local-first IndexedDB store, bounded tile packs, offline UPI SVG QR |
| **Maps & 3D** | Leaflet + `react-leaflet`, MapLibre GL JS `6.23.x`, Three.js | 2D Street/Topo corridors, lazy WebGL2 3D terrain + dynamic sky/fog |
| **Native Mobile** | Capacitor `9.2.x` (`@capacitor/core`, `android`, `ios`, official plugins) | Signed Android APK & iOS shell with native bridge & `upi://` intents |
| **QA, CI & Hosting** | Pytest, Vitest, Playwright, GitHub Actions, Vercel, Render | Automated offline test pyramid, invariant audits, Web + APK releases |

### Canonical 60-30-10 Palette & Typography
* **Palette:** Canvas `#FBF9F4` (Print `#FFFFFF`) | Parchment `#F1ECE1` | Ink `#132625` | Muted `#3B5250` | Emerald `#1B5E3F` | Muga Gold `#C97A1B` / `#9A5B10` | Vermilion `#B83227`.
* **Forbidden Legacy Hexes:** Never use `#FDFBF7`, `#2A4356`, `#D48822`, `#2E6F40`, or `#C0392B`.
* **Typography:** `Newsreader` (headings), `Manrope` (UI/body), `IBM Plex Mono` (`tabular-nums` for currency/telemetry).

---

## 4. Environment Variables

### Backend (`backend/.env` or Render Environment)
* `GEMINI_API_KEY` *(optional)*: Google AI Studio free-tier key for natural-language vibe intake; deterministic Python parser runs automatically if omitted.
* `ALLOWED_ORIGINS` *(production)*: Comma-separated origins (must include Vercel URL and Capacitor origins, e.g., `[https://pothik-planner.vercel.app](https://pothik-planner.vercel.app),https://localhost,capacitor://localhost`). Wildcard `*` is stripped when credentials are enabled.
* `POTHIK_DISABLE_RATE_LIMIT` *(testing only)*: Set to `1` to bypass sliding-window IP rate guards during automated test runs.

### Frontend (`apps/web/.env` or Vercel Environment)
* `VITE_API_BASE_URL`: Backend REST base URL (e.g., `[http://127.0.0.1:8000](http://127.0.0.1:8000)` locally or Render URL in production).
* `VITE_WS_BASE_URL`: Backend WebSocket base URL (e.g., `ws://127.0.0.1:8000` locally or `wss://...` in production).

### Android Release Signing (Local / CI Only — Never Commit Keystores)
* `POTHIK_KEYSTORE_PATH`, `POTHIK_KEYSTORE_PASSWORD`, `POTHIK_KEY_ALIAS`, `POTHIK_KEY_PASSWORD`

---

## 5. Local Setup, Mobile Build & Verification Commands (PowerShell)

### Prerequisites
* **Python `3.13+`** (virtual environment at `D:\Pothik\.venv`)
* **Node.js `24+`** and `npm` (required by Capacitor 9 and Vite 8)
* **JDK 17+ & Android Studio / Android SDK** (required only for Phase 8+ Android APK builds)

### First-Time Setup
```powershell
# 1. Backend environment
cd D:\Pothik
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt

# 2. Frontend workspace (V3)
cd D:\Pothik\apps\web
npm install

# 3. Mobile Capacitor shell (Phase 8+)
cd D:\Pothik\apps\mobile
npm install
```

### Local Development Servers
```powershell
# Terminal 1 — FastAPI Backend (http://127.0.0.1:8000 | /docs | /api/health)
cd D:\Pothik\backend
..\.venv\Scripts\python.exe -m uvicorn main:app --reload --host 127.0.0.1 --port 8000

# Terminal 2 — Vite Frontend (http://localhost:5173)
cd D:\Pothik\apps\web
npm run dev
```

### Embedded Native Android App Build (Phase 8+)
```powershell
# Build production web bundle and sync into Capacitor 9 Android project
cd D:\Pothik\apps\web
npm run build

cd D:\Pothik\apps\mobile
npx cap sync android

# Build debug or signed release APK
cd D:\Pothik\apps\mobile\android
.\gradlew.bat assembleDebug
# .\gradlew.bat assembleRelease   # Uses signing env vars documented in docs/MOBILE_RELEASE.md
```

### Full Quality & Invariant Verification Gate
```powershell
cd D:\Pothik

# 1. Backend offline test suite (isolated tmp_path SQLite)
.\.venv\Scripts\python.exe -m pytest backend\tests\ -v -x --tb=short

# 2. Frontend type-check, unit tests & production bundle
cd D:\Pothik\apps\web
npx tsc --noEmit
npm run test -- --run
npm run build

# 3. Mobile/offline E2E smoke tests (Phase 9+)
# npx playwright test

# 4. Automated invariant audit (zero emojis, zero legacy hexes, zero VPA storage)
cd D:\Pothik
.\.venv\Scripts\python.exe scripts\audit_invariants.py
```

---

## 6. Production Deployment & Readiness Verification

* **Backend (Render):** Start command `uvicorn main:app --host 0.0.0.0 --port $PORT` (from `backend/`). Verify `GET /api/health` returns HTTP `200`, `"version": "3.0.0"`, `"journal_mode": "wal"`, all security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`), and feature flags `F22`–`F34`.
* **Frontend (Vercel):** Build root `apps/web`, output `dist`, SPA rewrites in `vercel.json` routing `/plan`, `/live`, `/crew/*`, `/permits`, and `/vault` to `/index.html`.
* **Mobile (GitHub Releases):** Attach signed Android APK to GitHub Release `v3.0.0` alongside web release notes.

---

## 7. Mandatory Reading Order for AI Coding Agents

Before modifying any code in `D:\Pothik`, read these files in exact order:
1. `context window/pothik_master_agent_context.md` (agent constitution, V2.6 baseline, non-negotiable guardrails)
2. `context window/pothik_project_specification.md` (complete `F00`–`F34` catalog, motion/UX rules, out-of-scope rejections)
3. `context window/pothik_system_workflow_architecture.md` (5-screen Travel OS flow, modular backend, local-first sync, Capacitor 9 bridge)
4. `context window/pothik_technical_readme.md` (this file — monorepo structure, pinned stack, setup, APK & verification commands)
5. `context window/pothik_v3_master_rebuild_blueprint.md` (12-Phase, 36-Sub-Phase execution roadmap)
6. `.agents/skills/` (workspace brand, geo, mobile motion, SEO, and 3D craft skills)
7. `Research Works/travel_ecosystem_research_context.md` (11-chapter travel ecosystem research context)
8. `chronemics_vibe_code_1_0_log.md` (append-only engineering log — add 1 concise row per completed sub-phase)