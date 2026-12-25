# Pothik V3.0.0 — Adaptive Hill & Local Travel Companion

**Offline-First Travel OS for North Bengal, Dooars & Sikkim**  
`Siliguri` · `NJP` · `Bagdogra (IXB)` · `Darjeeling` · `Kurseong` · `Mirik` · `Kalimpong` · `Lava` · `Lataguri (Dooars)` · `Gangtok` · `Pelling` · `Namchi` · `Lachung` · `Lachen` · `Yumthang` · `Gurudongmar` · `Nathula` · `Sandakphu`

Pothik V3 is a local-first web application (PWA) and hybrid Capacitor 7 mobile app backed by a modular FastAPI + SQLite WAL backend. It combines deterministic regional safety engines (`F22`–`F34`) with a flat-editorial, zero-jank interface engineered for mountain dead zones, bright sunlight glare, and zero-storage payment privacy.

- **Team:** CHRONEMICS'
- **Repository:** https://github.com/bratinbardhan/Pothik.git
- **Frontend (Vercel):** https://pothik-planner.vercel.app (`@pothik/web` `3.0.0`)
- **Backend API (Render):** https://pothik-bdeq.onrender.com (FastAPI + SQLite WAL; `/api/health` `"version": "3.0.0"`)

---

## 1. Five-Destination Travel OS Architecture

| Route | Destination | Core Capabilities |
| :--- | :--- | :--- |
| **`/plan`** | **Trip Studio** | URL-synced vibe & corridor planning, regional presets, live feasibility gauge (`F22`), explainable rule sheet, lockable day-by-day itinerary timeline with mid-trip replan guard, transparent INR cost breakdown, Syndicate Fare Benchmarks (`F29`), and interactive SVG Elevation & AMS Risk Profiler (`F30`). |
| **`/live`** | **Live Map Cockpit** | Full-bleed 2D Leaflet map (`Street` / `Terrain Topo`) with isolated layers, lazy WebGL2 3D MapLibre GL terrain with dynamic sky/fog atmosphere & automatic 2D fallback, proactive weather disruption overlay with Human-in-the-Loop bypass confirmation (`F24`), and visual bounded offline corridor map packs (`F25`, `<= 160` tiles/pack). |
| **`/crew`** / **`/crew/:roomCode`** | **Crew Hub** | Zero-account guest rooms (`/crew/:roomCode?guest=1`), local offline room-join SVG QR, live WebSocket sync with `client_id` echo suppression, Dexie v4 offline outbox (`F23`), collaborative stop voting (`F32`), field-merged checklists, Fair Meet-Up Solver (`F06`), shared INR expense ledger, and zero-storage client-only offline UPI SVG QR settlement (`ADR-003`). |
| **`/permits`** | **Permit & Checkpost Desk** | Deterministic Sikkim PAP/RAP, Nathula Mon/Tue closure, Non-Aadhaar ID trap alerts, foreign-national & child `< 5` rules, Dooars Jun 16 – Sep 15 monsoon sanctuary closure, checkpost timelines (`Rangpo`, `Melli`, `Chungthang`, `Manebhanjan`), and 1-tap push to Crew Checklist (`F28`). |
| **`/vault`** | **Offline Vault** | Animated SVG radial 5/5 Dead-Zone Preparedness Capsule (`F27`), Emergency GPS SOS (`112`, `SMS`, `WhatsApp`, Crew ping) & 50-point rolling on-device breadcrumbs (`F31`), Offline Field Dossier A4 PDF export & print-clean fallback (`F26`), Offline Hill Phrasebook (`30` phrases, `F31`/`F33`), astronomical NOAA Sunrise/Golden-Window calculator, offline ATM/fuel/checkpost/dead-zone micro-waypoints (`F33`), and Battery-Saver Trail Mode. |

---

## 2. Core Architectural Principles & ADRs

Pothik V3 enforces four non-negotiable Architecture Decision Records under `docs/`:

1. **[docs/ADR-001-local-first-sync.md](docs/ADR-001-local-first-sync.md) (Local-First Sync):** Dexie v4 (`pothik_offline_v3`) 5-table store with automatic in-memory fallback in restricted/private browsers, idempotent `op_id` outbox (`<= 100` ops/batch), local `EXPENSE_ADD` + `EXPENSE_DELETE` cancellation by `client_uuid`, `4xx` quarantine, and field-level conflict merge.
2. **[docs/ADR-002-capacitor-hybrid.md](docs/ADR-002-capacitor-hybrid.md) (Hybrid Mobile Shell):** Single TypeScript codebase targeting Vercel Web/PWA and native Android/iOS (implemented on Capacitor 7, `webDir: "dist"`) with zero-VPA deep-link routing, native Haptics/Network/StatusBar/Filesystem/Geolocation/AppLauncher bridges, and LIFO hardware Back-button sheet dismissal.
3. **[docs/ADR-003-zero-vpa-privacy.md](docs/ADR-003-zero-vpa-privacy.md) (Zero-Storage VPA Privacy):** Receiver UPI IDs live strictly in transient React `useState` with `autoComplete="off"`, wipe immediately on sheet close or transfer/room switch, strip `@` tokens from notes, render 100% offline SVG QRs via `qrcode-svg`, and are never stored in browser storage, IndexedDB, SQLite, logs, or PDFs.
4. **[docs/ADR-004-motion-performance-budget.md](docs/ADR-004-motion-performance-budget.md) (Performance & Motion Budget):** Initial entry JS strictly `< 120 KB` gzipped (`~118.4 KB` gz baseline); heavy chunks (`vendor-maplibre`, `vendor-leaflet`, `vendor-offline`, `vendor-sheet`, `nativeBridge`, and 5 lazy sheets) are 100% deferred; GPU-only animations (`transform`, `opacity`) with automatic static fallback in `prefers-reduced-motion` and Battery-Saver Trail Mode.

---

## 3. Repository Structure

```text
Pothik/
├── apps/web/                   # React 19 + TypeScript (strict) + Vite 8 + Tailwind v4 + Capacitor 7
│   ├── android/                # Capacitor 7 Android project (versionCode 30000, versionName "3.0.0")
│   ├── assets/                 # Flat-editorial SVG icon & splash templates for @capacitor/assets
│   ├── e2e/                    # Playwright 360x800 mobile & offline E2E suite (mobile-and-offline.spec.ts)
│   ├── public/                 # sw.js (Cache-First corridor tiles) + manifest.webmanifest
│   ├── vercel.json             # Standalone apps/web Vercel config
│   └── src/
│       ├── api/                # Typed FastAPI client (AbortController, offline classification)
│       ├── components/shell/   # AppShell, TripContextBar, RouteAnnouncer, DisplaySettingsSheet
│       ├── design-system/      # 60-30-10 primitives, Motion v15 LazyMotion, Vaul TactileBottomSheet
│       ├── features/           # trip-studio, live-cockpit, crew-hub, permit-desk, offline-vault
│       ├── native/             # nativeBridge, deepLinkRouter, mobileReadiness, overlayBackStack
│       ├── routes/             # Lazy React Router v7 routes + cross-destination E2E journeys
│       ├── store/              # Zustand stores (trip, room, connectivity, preferences)
│       └── sync/               # Dexie v4 offlineStore, syncEngine, corridorPackManager
├── backend/                    # Modular FastAPI + SQLite WAL (main.py <= 120 lines)
│   ├── data/                   # Verified regional JSON datasets (fares, permits, phrasebook, waypoints)
│   ├── engines/                # Deterministic F22, F24, F26, F28, F29, F30 engines
│   ├── middleware/             # Security headers, sliding-window rate limiter, hybrid CORS, request ID
│   ├── routers/                # health, trips, routes, rooms, dossier, intelligence
│   └── tests/                  # 102 offline pytest tests (isolated tmp_path SQLite)
├── docs/                       # ADRs, V3_RELEASE_NOTES.md, V3_DEPLOYMENT_RUNBOOK.md, MOBILE_RELEASE.md
├── frontend/                   # Retained V2.6 legacy frontend for safe rollback
├── scripts/                    # audit_invariants.py (--strict-v3) & audit_v3_release_gates.py
├── render.yaml                 # Render FastAPI blueprint pointing at backend/
├── vercel.json                 # Root Vercel config building apps/web -> apps/web/dist
└── .github/workflows/ci.yml    # 3-job CI workflow (pytest, vitest/build/audits, Playwright 360px E2E)
```

---

## 4. Local Development Setup

### Prerequisites
- **Python:** `3.13+` (with `.venv`)
- **Node.js:** `24+` (or `22+`) with `npm`

### Run Backend (FastAPI)
```powershell
cd D:\Pothik
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt -r backend\requirements-dev.txt
cd backend
..\.venv\Scripts\python.exe -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### Run Frontend (`apps/web`)
```powershell
cd D:\Pothik\apps\web
npm ci
npm run dev
```

### Environment Variables

#### Frontend (`apps/web/.env.local`)
| Variable | Required | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Production | `http://127.0.0.1:8000` | Base URL for the FastAPI backend (production: `https://pothik-bdeq.onrender.com`) |
| `VITE_WS_BASE_URL` | Optional | Derived from `VITE_API_BASE_URL` | Explicit `wss://` / `ws://` origin for Crew Hub WebSocket sync |

#### Backend (`backend/.env` / Render)
| Variable | Required | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `ALLOWED_ORIGINS` | Optional | Built-in localhost, Vercel, `https://localhost`, and `capacitor://localhost` allowlist | Comma-separated extra CORS origins; wildcard `"*"` is explicitly rejected |
| `GEMINI_API_KEY` | Optional | Empty | Enables live vibe-prompt parsing; all safety, fare, AMS, permit, and offline engines work deterministically without it |
| `GEMINI_MODEL` | Optional | `gemini-2.5-flash` | Gemini model override when `GEMINI_API_KEY` is configured |
| `POTHIK_DISABLE_RATE_LIMIT` | Optional | Unset (enabled) | Set to `1` only for intentional local load/test bypass |

---

## 5. Automated Verification & Release Gates

Automated CI runs in [.github/workflows/ci.yml](.github/workflows/ci.yml) across 3 jobs (`backend-tests`, `frontend-build-and-audits`, and `playwright-mobile-e2e`). Baseline metrics verified for `v3.0.0`:

- **Backend pytest:** `102` offline tests passing (isolated `tmp_path` SQLite, zero live network).
- **Frontend Vitest:** `281` tests across `26` suites (`258` across 25 suites + `23` in `nativeBridge.test.ts`).
- **Playwright E2E:** `5` real-browser `360x800` mobile & offline tests (`apps/web/e2e/mobile-and-offline.spec.ts`).
- **Bundle & Invariants:** `6/6` release gates (`< 120 KB` gz initial JS, `10/10` deferred chunks) and `0` strict invariant violations.

```powershell
# 1. Backend deterministic pytest suite
.\.venv\Scripts\python.exe -m pytest backend\tests\ -v -x --tb=short

# 2. Frontend strict TypeScript check, Vitest suite & Vite 8 production build
cd apps\web
npx tsc --noEmit
npm run test:run
npm run build

# 3. Playwright real-browser 360x800 mobile & offline E2E suite
npm run test:e2e

# 4. Automated V3 release-gate & strict invariant audits (from repo root)
cd ..\..
.\.venv\Scripts\python.exe scripts\audit_v3_release_gates.py
.\.venv\Scripts\python.exe scripts\audit_invariants.py --strict-v3
```

---

## 6. Hybrid Mobile App (Capacitor 7 Android)

Pothik V3 bundles `@capacitor/android` (`^7.0.0`) with `8` official native plugins (`@capacitor/app`, `@capacitor/app-launcher`, `@capacitor/filesystem`, `@capacitor/geolocation`, `@capacitor/haptics`, `@capacitor/network`, `@capacitor/share`, `@capacitor/status-bar`), LIFO hardware Back-button overlay dismissal (`overlayBackStack.ts`), Android 11+ `upi://` `<queries>` package visibility, `pothik://` deep links, and env-var-driven Gradle release signing (`versionCode 30000`, `versionName "3.0.0"`).

```powershell
cd D:\Pothik\apps\web
npm run cap:sync:android
npx cap open android
```

See [docs/MOBILE_RELEASE.md](docs/MOBILE_RELEASE.md) for keystore creation, signing environment variables, `@capacitor/assets` regeneration, signed APK/AAB builds, and the physical-device online + Airplane Mode QA checklist.

---

## 7. Production Deployment, Docs & Rollback

- **Frontend (Vercel):** Deployed via [vercel.json](vercel.json) (root `.`) or [apps/web/vercel.json](apps/web/vercel.json) (`apps/web`) with SPA rewrites, `/sw.js` `no-cache` headers, immutable `/assets/*` caching, and `geolocation=(self)`.
- **Backend (Render):** Deployed via [render.yaml](render.yaml) running `uvicorn main:app --host 0.0.0.0 --port $PORT` with `/api/health` readiness checks (`"version": "3.0.0"`, `F22`–`F34` flags).
- **Release Notes:** [docs/V3_RELEASE_NOTES.md](docs/V3_RELEASE_NOTES.md)
- **Cutover & Rollback Runbook:** [docs/V3_DEPLOYMENT_RUNBOOK.md](docs/V3_DEPLOYMENT_RUNBOOK.md)
- **Android Release Guide:** [docs/MOBILE_RELEASE.md](docs/MOBILE_RELEASE.md)
- **Engineering Log:** [chronemics_vibe_code_1_0_log.md](chronemics_vibe_code_1_0_log.md)
