# Pothik V3.0.0 — Adaptive Hill & Local Travel Companion

Pothik is an offline-first regional Travel OS built for Northern West Bengal, the Dooars, and Sikkim (Siliguri, Bagdogra/IXB, NJP, Darjeeling, Kurseong, Mirik, Kalimpong, Lava/Rishyap, Lataguri/Dooars, Gangtok, Pelling, Namchi, Lachung, Lachen, Yumthang, Gurudongmar, Nathula, and Sandakphu). It pairs deterministic Himalayan travel rules with a 2D/3D corridor cockpit, local-first crew sync, zero-storage client-only UPI QR settlement, and printable A4 Field Dossier PDFs.

- **Team:** CHRONEMICS'
- **Repository:** https://github.com/bratinbardhan/Pothik.git
- **Frontend (Vercel):** https://pothik-planner.vercel.app (`@pothik/web` `3.0.0`)
- **Backend API (Render):** https://pothik-bdeq.onrender.com (FastAPI + SQLite WAL; `/api/health` baseline `2.6.0`)

---

## 5-Destination Travel OS

| Route | Destination | Core Responsibility |
| :--- | :--- | :--- |
| `/plan` | Trip Studio | URL-synced planning controls, `F22` Live Feasibility Gauge, explainable rule sheet, lockable day-by-day itinerary timeline with mid-trip replan guard, `F29` Syndicate Fare Benchmark, and `F30` Elevation & AMS chart |
| `/live` | Live Map Cockpit | Isolated 2D Leaflet (`Street` / `Terrain Topo`) and lazy WebGL2 3D MapLibre terrain with dynamic sky atmosphere, `F24` proactive weather bypass overlays, waypoint filters, and `F25` bounded offline corridor map packs |
| `/crew` / `/crew/:roomCode` | Crew Hub | Zero-account guest rooms, roster, collaborative `F32` stop voting, offline checklists, WebSocket sync with `client_id` echo suppression, shared INR expense ledger, zero-storage offline UPI SVG QR settlement, and `F06` Fair Meet-Up solver |
| `/permits` | Permit Desk | Deterministic `F28` PAP/RAP/ILP/Forest Entry screening, non-Aadhaar ID traps, weekday and monsoon closure alerts, checkpost steps, and 1-tap push to active Crew Hub checklists |
| `/vault` | Offline Vault | 5-step Dead-Zone Preparedness Capsule, Emergency GPS SOS with rolling 50-point breadcrumbs, `F26` Field Dossier PDF export and print-clean fallback, `F31` offline Hill Phrasebook (30 phrases), field display toggles, and regional hill utilities |

---

## Deterministic Intelligence & Offline-First Guarantees

- **F06 — Fair Meet-Up Solver:** Ranks balanced and shortest-total-drive rendezvous hubs across regional arrival stations, airports, and hill towns with offline fallback and direct crew-vote / trip-origin actions.
- **F22 — Regional Constraint Validator:** Deterministic rules covering WB-to-SK Rangpo/Melli taxi-union handoffs, permit lead times, Nathula Monday/Tuesday closures, seasonal IST dusk cutoffs, acclimatization pacing, Dooars monsoon closures, and Bagdogra/NJP return buffers.
- **F23 — Local-First Offline Sync:** Client Dexie v4 (`pothik_offline_v3`, 5 typed tables with in-memory fallback) paired with SQLite WAL, `room_ops` batch replay (`<= 100` ops per batch), `client_uuid` expense deduplication and local add/delete cancellation, and `client_id` WebSocket echo suppression.
- **F24 — Proactive Disruption & Weather Triggers:** Read-only `POST /api/routes/proactive-check` with dashed vermilion primary vs. solid emerald bypass map overlays; applying a bypass always requires explicit human confirmation.
- **F25 — Bounded Offline Corridor Map Packs:** `6` curated packs (`<= 160` tiles each, zoom `10..12`, concurrency `4`) stored in `pothik-corridor-tiles-v1`, served Cache-First by `sw.js`, with shared-tile-safe deletion.
- **F26 — Offline Field Dossier PDF:** Zero-network ReportLab A4 export (`POST /api/dossier/export`, `<= 45` itinerary entries) bundling safety advisories, proactive alerts, crew room state, and emergency helplines, plus an instant `@media print` fallback.
- **F28 — Permit & Checkpost Compliance Desk:** Offline-capable deterministic rule engine (`GET /api/intelligence/permits/zones`, `POST /api/intelligence/permits`) backed by `backend/data/permit_rules.json`.
- **F29 — Syndicate Fare Benchmark:** Deterministic INR cab fare bands (`GET /api/intelligence/fares/routes`, `POST /api/intelligence/fares`) with seasonal scaling and Rangpo/Melli WB-SK handoff split estimates backed by `backend/data/syndicate_fares.json`.
- **F30 — Elevation & AMS Risk Profiler:** Deterministic elevation curve, oxygen drop percentage, estimated overnight temperatures, and rapid-ascent flags (`POST /api/intelligence/ams`).
- **F31 — Offline Hill Phrasebook:** `30` verified Nepali, Bengali, and Hindi phrases with search, category filters, high-contrast Show Card mode, copy, and Trail-Mode-safe speech playback.
- **F32 — Collaborative Stop Voting:** Offline-queued `STOP_VOTE` operations merged field-by-field across crew devices.
- **Zero-Storage VPA Privacy:** Receiver UPI VPAs exist solely in transient React state inside `UpiSettleSheet`, clear on close, transfer switch, room change, or unmount, never hit external QR servers, and never enter SQLite, Dexie, `localStorage`, `sessionStorage`, WebSocket frames, server logs, or PDFs.
- **Design & Accessibility:** Canonical 60-30-10 flat-editorial palette (`#FBF9F4` canvas, `#F1ECE1` parchment, `#132625` ink, `#3B5250` muted, `#1B5E3F` emerald, `#C97A1B` muga gold, `#B83227` vermilion), `Newsreader` / `Manrope` / `IBM Plex Mono`, zero emojis, `RouteAnnouncer`, Elderly/Large-Text Mode, High-Contrast Sunlight Mode, Battery-Saver Trail Mode, Reduce Motion override, and print-clean CSS.

### Architecture Decision Records
- [docs/ADR-001-local-first-sync.md](docs/ADR-001-local-first-sync.md) — Dexie v4 + SQLite WAL idempotent outbox sync
- `ADR-002` (under `docs/`) — Capacitor hybrid mobile shell and deep-link routing
- [docs/ADR-003-zero-vpa-privacy.md](docs/ADR-003-zero-vpa-privacy.md) — Zero-storage client-only UPI QR privacy boundary
- [docs/ADR-004-motion-performance-budget.md](docs/ADR-004-motion-performance-budget.md) — Motion choreography, map isolation, and `< 120 KB` gz initial JS budget

---

## Tech Stack & Repository Layout

- **Frontend (`apps/web/`):** React 19, TypeScript (`strict: true`), Vite 8, Tailwind CSS v4, React Router v7, Zustand, Motion v15 (`LazyMotion` + `domAnimation`), Vaul, Leaflet, lazy MapLibre GL JS v6, Dexie v4, `qrcode-svg`, Capacitor (`@capacitor/core` / `@capacitor/cli` `^7.0.0`).
- **Backend (`backend/`):** Python 3.13, FastAPI, Pydantic v2, SQLite WAL, ReportLab, httpx, WebSockets, modular `middleware/` and `routers/` (`backend/main.py <= 120` lines).

```text
Pothik/
  apps/web/                 # V3 React 19 + TS Travel OS, PWA sw.js, Capacitor config, vercel.json
  backend/
    data/                   # syndicate_fares, permit_rules, hill_phrasebook, corridor_waypoints JSONs
    engines/                # Deterministic F28 permit, F29 fare benchmark, and F30 AMS engines
    middleware/             # CORS, pure ASGI security headers, X-Request-ID, sliding-window rate guard
    routers/                # Health, trips, routes, rooms, dossier, and intelligence routers
    tests/                  # 94 offline pytest tests incl. V3 E2E release parity
  docs/                     # ADRs, V3_RELEASE_NOTES.md, V3_DEPLOYMENT_RUNBOOK.md
  frontend/                 # Retained V2.6 legacy frontend for safe rollback
  scripts/                  # audit_invariants.py and audit_v3_release_gates.py
  vercel.json               # Root Vercel config building apps/web -> apps/web/dist
  render.yaml               # Render FastAPI blueprint pointing at backend/
```

---

## Environment Variables

### Frontend (`apps/web`)
| Variable | Required | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Production | `http://127.0.0.1:8000` | Base URL for the FastAPI backend (Render: `https://pothik-bdeq.onrender.com`) |
| `VITE_WS_BASE_URL` | Optional | Derived from `VITE_API_BASE_URL` | Explicit `wss://` / `ws://` origin for Crew Hub WebSocket sync |

### Backend (`backend`)
| Variable | Required | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `ALLOWED_ORIGINS` | Optional | Built-in localhost, Vercel, and Capacitor allowlist | Comma-separated extra CORS origins; wildcard `"*"` is explicitly rejected |
| `GEMINI_API_KEY` | Optional | Empty | Enables live vibe-prompt parsing; deterministic engines run offline without it |
| `GEMINI_MODEL` | Optional | `gemini-2.5-flash` | Gemini model override when `GEMINI_API_KEY` is configured |
| `POTHIK_DISABLE_RATE_LIMIT` | Optional | Unset (enabled) | Set to `1` only for intentional local load/test bypass |

---

## Local Development & Verification

### Backend
```powershell
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### Frontend
```powershell
cd apps/web
npm ci
npm run dev
```

### Release Gates & Test Suites
From repository root (`94` pytest tests, `262` Vitest tests across `25` suites, `< 120 KB` gz initial JS budget):
```powershell
pytest backend/tests/ -v
cd apps/web
npx tsc --noEmit
npm run test:run
npm run build
cd ../..
python scripts/audit_v3_release_gates.py
python scripts/audit_invariants.py --strict-v3
```

### Capacitor Mobile Sync
```powershell
cd apps/web
npm run cap:sync
```

---

## Deployment & Release Docs

- Release notes: [docs/V3_RELEASE_NOTES.md](docs/V3_RELEASE_NOTES.md)
- Production cutover & rollback runbook: [docs/V3_DEPLOYMENT_RUNBOOK.md](docs/V3_DEPLOYMENT_RUNBOOK.md)
- Engineering log: [chronemics_vibe_code_1_0_log.md](chronemics_vibe_code_1_0_log.md)
- Live backend readiness probe: `GET /api/health`
