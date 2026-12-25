# Pothik V3.0.0 Release Notes

**Release Target:** `v3.0.0` (branch `v3-rebuild` -> `main`)  
**Baseline Compared Against:** `v2.6.0`  
**Region Scope:** Northern West Bengal, Dooars, and Sikkim  
**Blueprint Parity:** Complete 12-Phase V3 Architecture (`Phases 0`–`11`, `F01`–`F34`)

---

## Highlights

- **Phase 0 — Architecture & Regional Datasets:** Locked architectural invariants ([ADR-001](ADR-001-local-first-sync.md), [ADR-002](ADR-002-capacitor-hybrid.md), [ADR-003](ADR-003-zero-vpa-privacy.md), [ADR-004](ADR-004-motion-performance-budget.md)), added `scripts/audit_invariants.py`, modularized FastAPI into `backend/middleware/` and `backend/routers/` (`backend/main.py <= 120` lines), and authored 4 regional JSON datasets (`syndicate_fares.json`, `permit_rules.json`, `hill_phrasebook.json`, `corridor_waypoints.json`).
- **Phase 1 — V3 Frontend Foundation:** Scaffolded `apps/web` with React 19, TypeScript (`strict: true`), Vite 8, Tailwind CSS v4, canonical 60-30-10 flat-editorial primitives, `FeatureErrorBoundary`, Motion v15 async `LazyMotion` (`domAnimation`), Vaul 3-detent `TactileBottomSheet` (snap points `[0.25, 0.55, 1]` and pinned `footer` slot), and Capacitor-safe `haptics.ts`.
- **Phase 2 — 5-Destination Travel OS & Trip Studio:** Delivered typed API client, 4 Zustand stores, `money.ts`, `urlSync.ts`, persistent `AppShell` and `TripContextBar`, lazy React Router v7 routes, `TripStudioPage`, `LiveFeasibilityGauge` (`F22`), `ExplainableRuleSheet`, lockable `ItineraryTimeline` with mid-trip replan guard, and `CostBreakdownSheet`.
- **Phase 3 — Regional Intelligence Engines (`F29` & `F30`):** Added deterministic backend `F29` Syndicate Fare Benchmark and `F30` Elevation/AMS engines under `/api/intelligence/*`, paired with `FareBenchmarkCard` and animated SVG `AltitudeAmsChart`.
- **Phase 4 — Live Map Cockpit (`2D` / `3D`), `F24` & `F25`:** Built isolated 2D Leaflet (`Street` / `Terrain Topo`), lazy WebGL2 3D MapLibre terrain with dynamic sky atmosphere and automatic 2D fallback, read-only `F24` proactive weather disruption overlays with human confirmation, and `6` bounded offline corridor map packs (`<= 160` tiles each, zoom `10..12`, concurrency `4`, shared-tile-safe deletion) served Cache-First by `sw.js`.
- **Phase 5 — Offline Sync, Crew Hub & Zero-Storage UPI (`F06` & `F32`):** Shipped Dexie v4 `pothik_offline_v3` with automatic in-memory fallback, idempotent `syncEngine.ts`, guest-accessible rooms, roster, collaborative `F32` stop voting, field-level checklist merges, WebSocket sync with `client_id` echo suppression, shared INR expense ledger, client-only offline UPI SVG QR settlement (`ADR-003`), local offline room-join SVG QR, and `F06` Fair Meet-Up solver.
- **Phase 6 — Permit Desk (`F28`) & Offline Vault (`F27` & `F31`):** Added deterministic `F28` permit evaluation endpoints (`/api/intelligence/permits*`), `/permits` UI highlighting non-Aadhaar ID traps and closures with crew checklist push, and `/vault` featuring the animated SVG radial 5/5 Dead-Zone Preparedness Capsule (`F27`), Emergency GPS SOS (`112`, `SMS`, `WhatsApp`, Crew ping), and 50-point rolling breadcrumbs (`F31`).
- **Phase 7 — Field Dossier (`F26`), Phrasebook & Hill Utilities (`F33`):** Added lazy `FieldDossierSheet` with print-clean offline fallback, `30` verified offline Nepali/Bengali/Hindi phrases with high-contrast Show Card mode and Trail-Mode-safe speech playback, zero-API astronomical NOAA Sunrise/Golden-Window & dusk calculator, and filterable offline ATM/fuel/checkpost/dead-zone micro-waypoints directory.
- **Phase 8 — Hybrid Shell, Accessibility & Print Hardening:** Added `apps/web/capacitor.config.ts`, standalone `manifest.webmanifest`, zero-VPA `deepLinkRouter.ts`, lazy `nativeBridge.ts`, `RouteAnnouncer`, lazy `DisplaySettingsSheet`, Elderly/Large-Text, High-Contrast Sunlight, Battery-Saver Trail Mode, Reduce Motion, A4 `@media print` CSS, and `mobileReadiness.ts`.
- **Phase 9 — E2E Release Parity & Deployment Blueprints:** Added offline backend V3 parity tests (`test_v3_e2e_release_parity.py`), full `<AppRouter />` multi-route integration journeys (`v3EndToEndJourneys.test.tsx`), automated 6-gate verifier (`scripts/audit_v3_release_gates.py`), root and `apps/web` Vercel configs, `render.yaml`, [README.md](../README.md), and [V3_DEPLOYMENT_RUNBOOK.md](V3_DEPLOYMENT_RUNBOOK.md).
- **Recovery 10A–10B — Health `3.0.0`, Playwright E2E & GitHub Actions CI:** Upgraded `GET /api/health` to `"version": "3.0.0"` exposing `F22`–`F34` feature flags, added hybrid Capacitor CORS origins (`https://pothik-planner.vercel.app`, `https://localhost`, `capacitor://localhost`), added `5` Playwright real-browser `360x800` mobile & offline E2E specs (`apps/web/e2e/mobile-and-offline.spec.ts`), and added the 3-job [.github/workflows/ci.yml](../.github/workflows/ci.yml) workflow.
- **Recovery 11A–11B — Capacitor 7 Android Shell & Release Pipeline (`F34`):** Installed `@capacitor/android` (`^7.0.0`) and `8` official native plugins (`app`, `app-launcher`, `filesystem`, `geolocation`, `haptics`, `network`, `share`, `status-bar`), added zero-dependency LIFO `overlayBackStack.ts` wired to `TactileBottomSheet`, added native Filesystem PDF save, native Geolocation, and native `upi://` `AppLauncher` behind dynamic imports, generated `apps/web/android/` (`versionCode 30000`, `versionName "3.0.0"`), added Android 11+ `<queries>` + `pothik://` deep links + env-var-guarded Gradle release signing, branded `#FBF9F4` / `#1B5E3F` / `#132625` / `#C97A1B` theme XML & `apps/web/assets/*.svg`, and authored [MOBILE_RELEASE.md](MOBILE_RELEASE.md).

---

## Verified Metrics & Budgets

| Check | Verified Baseline |
| :--- | :--- |
| Backend pytest suite (`backend/tests/`) | `102` tests passing (isolated `tmp_path` SQLite, zero live network) |
| Frontend Vitest suite (`apps/web`) | `281` tests across `26` suites (`258` across 25 suites + `23` in `nativeBridge.test.ts`) |
| Playwright mobile & offline E2E (`apps/web/e2e/`) | `5` tests (`360x800` Chromium, real IndexedDB offline reload, zero-storage UPI) |
| CI/CD pipeline ([.github/workflows/ci.yml](../.github/workflows/ci.yml)) | `3` jobs (`backend-tests`, `frontend-build-and-audits`, `playwright-mobile-e2e`) |
| TypeScript check (`apps/web`) | `tsc --noEmit` (`0` errors, `strict: true`) |
| Initial route JS bundle budget | `< 120 KB` gzipped (enforced by `scripts/audit_v3_release_gates.py`) |
| Deferred vendor & sheet chunks | `10/10` (`vendor-maplibre`, `vendor-leaflet`, `vendor-offline`, `vendor-sheet`, `nativeBridge`, and 5 lazy sheets excluded from `dist/index.html`) |
| Capacitor 7 Android shell (`F34`) | `8` native plugins synced, `versionCode 30000`, `versionName "3.0.0"`, API 30+ `upi://` `<queries>` |
| Offline corridor map packs | `6` curated packs (`<= 160` tiles/pack, zoom `10..12`, concurrency `4`) |
| Offline Hill Phrasebook | `30` verified phrases (Nepali, Bengali, Hindi) |
| Invariant audit | `scripts/audit_invariants.py --strict-v3` (zero emojis, zero legacy hexes, zero VPA storage) |

---

## Compatibility & Upgrade Notes (`v2.6.0` -> `v3.0.0`)

- **Backward-Compatible Backend Routes:** All existing V2.6 FastAPI routes remain intact alongside `/api/intelligence/*`, with `STOP_VOTE` and `CHECKLIST_ADD` added cleanly to `POST /api/rooms/{room_code}/sync-ops`.
- **Additive SQLite Schema Migration:** Existing WAL tables (`trip_rooms`, `room_members`, `expenses`, `room_ops`, `sos_events`, `plan_selections`, `users`, `user_sessions`) remain intact; `stop_votes_json` is added lazily when room endpoints run.
- **Health Endpoint & Hybrid CORS (`3.0.0`):** `GET /api/health` returns `"status": "ok"`, `"journal_mode": "wal"`, `"version": "3.0.0"`, and `13` feature flags (`F22_constraints` through `F34_native_mobile_shell`). Default CORS allows `https://pothik-planner.vercel.app`, `https://localhost`, and `capacitor://localhost` alongside localhost dev origins while rejecting wildcard `"*"`.
- **Zero-VPA Guarantee:** Payment handles are never stored in SQLite, Dexie, `localStorage`, `sessionStorage`, URL query params (stripped by `deepLinkRouter.ts`), WebSockets, logs, native intent calls, or exported PDFs.
- **Safe Rollback:** Legacy `frontend/` is intentionally retained unmodified until post-cutover soak completes.
