# Pothik V3 — Adaptive Hill & Local Travel Companion

**Offline-First Travel OS for North Bengal, Dooars & Sikkim**  
`Siliguri` · `NJP` · `Bagdogra (IXB)` · `Darjeeling` · `Kurseong` · `Mirik` · `Kalimpong` · `Lava` · `Lataguri (Dooars)` · `Gangtok` · `Pelling` · `Namchi` · `Lachung` · `Lachen` · `Yumthang` · `Gurudongmar` · `Nathula` · `Sandakphu`

Pothik V3 is a local-first web application (PWA) and hybrid Capacitor 7 mobile app backed by a modular FastAPI + SQLite WAL backend. It combines deterministic regional safety engines (`F22`–`F34`) with a flat-editorial, zero-jank interface engineered for mountain dead zones, bright sunlight glare, and zero-storage payment privacy.

---

## 1. Five-Destination Travel OS Architecture

| Route | Destination | Core Capabilities |
| :--- | :--- | :--- |
| **`/plan`** | **Trip Studio** | Vibe & corridor planning, regional presets, live feasibility gauge (`F22`), lockable day-by-day itinerary timeline, transparent INR cost breakdown, Syndicate Fare Benchmarks (`F29`), and interactive SVG Elevation & AMS Risk Profiler (`F30`). |
| **`/live`** | **Live Map Cockpit** | Full-bleed 2D Leaflet map with isolated layers, lazy WebGL2 3D MapLibre GL terrain with dynamic sky/fog atmosphere & automatic 2D fallback, proactive weather disruption overlay with Human-in-the-Loop bypass confirmation (`F24`), and visual bounded offline corridor map packs (`F25`, `<= 160` tiles/pack). |
| **`/crew`** | **Crew Hub** | Zero-account guest rooms (`/crew/:roomCode?guest=1`), live WebSocket sync with `client_id` echo suppression, Dexie v4 offline outbox (`F23`), collaborative stop voting (`F32`), field-merged checklists, Fair Meet-Up Solver (`F06`), shared INR expense ledger, and zero-storage client-only offline UPI SVG QR settlement (`ADR-003`). |
| **`/permits`** | **Permit & Checkpost Desk** | Deterministic Sikkim PAP/RAP, Nathula Mon/Tue closure, Non-Aadhaar ID trap alerts, foreign-national & child `< 5` rules, Dooars Jun 16 – Sep 15 monsoon sanctuary closure, checkpost timelines (`Rangpo`, `Melli`, `Chungthang`, `Manebhanjan`), and 1-tap push to Crew Checklist (`F28`). |
| **`/vault`** | **Offline Vault** | 5-step Dead-Zone Preparedness Capsule (`F27`), Emergency GPS SOS & 50-point rolling on-device breadcrumbs (`F31`), Offline Field Dossier A4 PDF export & print-clean fallback (`F26`), Offline Hill Phrasebook (`F31`/`F33`), astronomical Sunrise/Golden-Window calculator, offline ATM/fuel/dead-zone micro-waypoints, and Battery-Saver Trail Mode. |

---

## 2. Core Architectural Principles & ADRs

Pothik V3 enforces four non-negotiable Architecture Decision Records under `docs/`:

1. **`docs/ADR-001-local-first-sync.md` (Local-First Sync):** Dexie v4 (`pothik_offline_v3`) 5-table store with automatic in-memory fallback in restricted/private browsers, idempotent `op_id` outbox (`<= 100` ops/batch), local `EXPENSE_ADD` + `EXPENSE_DELETE` cancellation by `client_uuid`, `4xx` quarantine, and field-level conflict merge.
2. **`docs/ADR-002-capacitor-mobile-shell.md` (Capacitor 7 Hybrid Shell):** Single TypeScript codebase targeting Vercel Web/PWA and native Android/iOS (`webDir: dist`) with zero-VPA deep-link routing, native Haptics/Network/StatusBar/Filesystem/Geolocation bridges, and hardware back-button sheet dismissal.
3. **`docs/ADR-003-zero-vpa-privacy.md` (Zero-Storage VPA Privacy):** Receiver UPI IDs live strictly in transient React `useState` with `autoComplete="off"`, wipe immediately on modal close or transfer/room switch, strip `@` tokens from notes, render 100% offline SVG QRs via `qrcode-svg`, and are never stored in browser storage, IndexedDB, SQLite, logs, or PDFs.
4. **`docs/ADR-004-motion-performance-budget.md` (Performance & Motion Budget):** Initial entry JS strictly `< 120 KB` gzipped; heavy chunks (`maplibre-gl`, `leaflet`, `dexie`, `qrcode-svg`, `vaul`, `nativeBridge`) are 100% deferred; GPU-only animations (`transform`, `opacity`) with automatic static fallback in `prefers-reduced-motion` and Battery-Saver Trail Mode.

---

## 3. Repository Structure

```text
Pothik/
├── apps/web/                   # React 19 + TypeScript (strict) + Vite 8 + Tailwind v4 + Capacitor 7
│   ├── public/                 # sw.js (Cache-First corridor tiles) + manifest.webmanifest
│   ├── e2e/                    # Playwright 360px mobile & offline E2E suite
│   ├── android/                # Capacitor 7 native Android Gradle project
│   └── src/
│       ├── api/                # Typed FastAPI client (AbortController, offline classification)
│       ├── components/shell/   # AppShell, TripContextBar, RouteAnnouncer, DisplaySettingsSheet
│       ├── design-system/      # 60-30-10 primitives, Motion v15 LazyMotion, Vaul TactileBottomSheet
│       ├── features/           # trip-studio, live-cockpit, crew-hub, permit-desk, offline-vault
│       ├── native/             # Capacitor nativeBridge, deepLinkRouter, mobileReadiness, backButton
│       ├── routes/             # Lazy React Router v7 routes + cross-destination E2E journeys
│       ├── store/              # Zustand stores (trip, room, connectivity, preferences)
│       └── sync/               # Dexie v4 offlineStore, syncEngine, corridorPackManager
├── backend/                    # Modular FastAPI + SQLite WAL
│   ├── data/                   # Verified regional JSON datasets (fares, permits, phrasebook, waypoints)
│   ├── engines/                # Deterministic F22, F24, F26, F28, F29, F30 engines
│   ├── middleware/             # Security headers, sliding-window rate limiter, hybrid CORS, request ID
│   ├── routers/                # health, trips, routes, rooms, dossier, intelligence
│   └── tests/                  # Isolated tmp_path SQLite offline pytest suite
├── docs/                       # ADRs, V3_RELEASE_NOTES.md, V3_DEPLOYMENT_RUNBOOK.md, MOBILE_RELEASE.md
├── scripts/                    # audit_invariants.py (--strict-v3) & audit_v3_release_gates.py
└── .github/workflows/          # Automated CI/CD pipeline (pytest, tsc, vitest, playwright, audits)
```

---

## 4. Local Development Setup

### Prerequisites
* **Python:** `3.13+` (with `.venv`)
* **Node.js:** `22+` / `24+` with `npm`

### Run Backend (FastAPI)
```powershell
cd D:\Pothik
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
cd backend
..\.venv\Scripts\python.exe -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### Run Frontend (`apps/web`)
```powershell
cd D:\Pothik\apps\web
npm install
npm run dev
```

### Environment Variables
* **Frontend (`apps/web/.env.local`):**
  * `VITE_API_BASE_URL=http://localhost:8000` (defaults to production Render URL if unset in production builds)
* **Backend (`backend/.env`):**
  * `CORS_ORIGINS=http://localhost:5173,https://pothik-planner.vercel.app,https://localhost,capacitor://localhost`
  * `GEMINI_API_KEY=<optional — all safety, fare, AMS, permit, and offline engines work 100% deterministically without it>`

---

## 5. Automated Verification & Release Gates

Every commit and release candidate must pass all 6 local quality gates:

```powershell
# 1. Backend deterministic pytest suite (100% offline, isolated tmp_path SQLite)
.\.venv\Scripts\python.exe -m pytest backend\tests\ -v -x --tb=short

# 2. Frontend strict TypeScript check, Vitest suite & Vite 8 production build
cd apps\web
npx tsc --noEmit
npm run test:run
npm run build

# 3. Playwright real-browser 360px mobile & offline E2E suite
npm run test:e2e

# 4. Automated V3 release-gate & strict invariant audits (from repo root)
cd ..\..
.\.venv\Scripts\python.exe scripts\audit_v3_release_gates.py
.\.venv\Scripts\python.exe scripts\audit_invariants.py --strict-v3
```

---

## 6. Hybrid Mobile App (Capacitor 7)

```powershell
cd D:\Pothik\apps\web
npm run cap:sync
npx cap open android
```

See `docs/MOBILE_RELEASE.md` for Android 11+ UPI intent `<queries>` verification, adaptive icons/splash generation, and environment-variable-driven signed release APK builds.

---

## 7. Production Deployment & Rollback

* **Frontend:** Deployed on Vercel (`vercel.json` and `apps/web/vercel.json`) with SPA rewrites, `/sw.js` `no-cache` headers, immutable `/assets/*` caching, and `geolocation=(self)`.
* **Backend:** Deployed on Render (`render.yaml`) running `uvicorn main:app --host 0.0.0.0 --port $PORT` with `/api/health` readiness checks.
* **Cutover & Rollback:** Full step-by-step production cutover, smoke verification, and 1-click rollback to `v2.6.0` are documented in `docs/V3_DEPLOYMENT_RUNBOOK.md` and `docs/V3_RELEASE_NOTES.md`.