# Pothik V3.0.0 Release Notes

**Release Target:** `v3.0.0` (branch `v3-rebuild` -> `main`)
**Baseline Compared Against:** `v2.6.0`
**Region Scope:** Northern West Bengal, Dooars, and Sikkim

---

## Highlights

- **Phase 0 — Architecture & Regional Datasets:** Locked architectural invariants (`docs/ADR-001` through `ADR-004`), added `scripts/audit_invariants.py`, modularized FastAPI into `backend/middleware/` and `backend/routers/` (slimming `backend/main.py` to 94 lines), and authored 4 regional JSON datasets (`syndicate_fares.json`, `permit_rules.json`, `hill_phrasebook.json`, `corridor_waypoints.json`).
- **Phase 1 — V3 Frontend Foundation:** Scaffolded `apps/web` with React 19, TypeScript (`strict: true`), Vite 8, Tailwind CSS v4, canonical 60-30-10 flat-editorial primitives, `FeatureErrorBoundary`, Motion v15 async `LazyMotion` (`domAnimation`), Vaul 3-detent `TactileBottomSheet`, and Capacitor-safe `haptics.ts`.
- **Phase 2 — 5-Destination Travel OS & Trip Studio:** Delivered typed API client, 4 Zustand stores, `money.ts`, `urlSync.ts`, persistent `AppShell` and `TripContextBar`, lazy React Router v7 routes, `TripStudioPage`, `LiveFeasibilityGauge` (`F22`), `ExplainableRuleSheet`, lockable `ItineraryTimeline` with mid-trip replan guard, and `CostBreakdownSheet`.
- **Phase 3 — Regional Intelligence Engines (`F29` & `F30`):** Added deterministic backend `F29` Syndicate Fare Benchmark and `F30` Elevation/AMS engines under `/api/intelligence/*`, paired with `FareBenchmarkCard` and animated SVG `AltitudeAmsChart`.
- **Phase 4 — Live Map Cockpit (`2D` / `3D`), `F24` & `F25`:** Built isolated 2D Leaflet (`Street` / `Terrain Topo`), lazy WebGL2 3D MapLibre terrain with dynamic sky atmosphere and automatic 2D fallback, read-only `F24` proactive weather disruption overlays with human confirmation, and `6` bounded offline corridor map packs (`<= 160` tiles each, zoom `10..12`, concurrency `4`, shared-tile-safe deletion) served Cache-First by `sw.js`.
- **Phase 5 — Offline Sync, Crew Hub & Zero-Storage UPI (`F06` & `F32`):** Shipped Dexie v4 `pothik_offline_v3` with automatic in-memory fallback, idempotent `syncEngine.ts`, guest-accessible rooms, roster, collaborative `F32` stop voting, field-level checklist merges, WebSocket sync with `client_id` echo suppression, shared INR expense ledger, client-only offline UPI SVG QR settlement (`ADR-003`), and `F06` Fair Meet-Up solver.
- **Phase 6 — Permit Desk (`F28`) & Offline Vault:** Added deterministic `F28` permit evaluation endpoints (`/api/intelligence/permits*`), `/permits` UI highlighting non-Aadhaar ID traps and closures with crew checklist push, and `/vault` featuring the 5-step Dead-Zone Preparedness Capsule, Emergency GPS SOS, and 50-point rolling breadcrumbs.
- **Phase 7 — Field Dossier (`F26`) & Hill Phrasebook (`F31`):** Added lazy `FieldDossierSheet` with print-clean offline fallback, `30` verified offline Nepali/Bengali/Hindi phrases with high-contrast Show Card mode, copy, and Trail-Mode-safe speech playback, plus regional hill utilities.
- **Phase 8 — Hybrid Shell, Accessibility & Print Hardening:** Added `apps/web/capacitor.config.ts`, standalone `manifest.webmanifest`, zero-VPA `deepLinkRouter.ts`, lazy `nativeBridge.ts`, `RouteAnnouncer`, lazy `DisplaySettingsSheet`, Elderly/Large-Text, High-Contrast Sunlight, Battery-Saver Trail Mode, Reduce Motion, and A4 `@media print` CSS, plus `mobileReadiness.ts`.
- **Phase 9 — E2E Release Parity & Cutover Readiness:** Added offline backend V3 parity tests (`test_v3_e2e_release_parity.py`), full `<AppRouter />` multi-route integration journeys (`v3EndToEndJourneys.test.tsx`), automated 6-gate verifier (`scripts/audit_v3_release_gates.py`), root and `apps/web` Vercel configs, `render.yaml`, refreshed `README.md`, and `docs/V3_DEPLOYMENT_RUNBOOK.md`.

---

## Verified Metrics & Budgets

| Check | Verified Baseline |
| :--- | :--- |
| Backend pytest suite (`backend/tests/`) | `94` tests passing (isolated `tmp_path` SQLite, zero live network) |
| Frontend Vitest suite (`apps/web`) | `262` tests passing across `25` suites |
| TypeScript check (`apps/web`) | `tsc --noEmit` (`0` errors, `strict: true`) |
| Initial route JS bundle budget | `< 120 KB` gzipped (enforced by `scripts/audit_v3_release_gates.py`) |
| Deferred vendor & sheet chunks | `vendor-maplibre`, `vendor-leaflet`, `vendor-offline`, `vendor-sheet`, `nativeBridge`, and 5 lazy sheets excluded from `dist/index.html` |
| Offline corridor map packs | `6` curated packs (`<= 160` tiles/pack, zoom `10..12`, concurrency `4`) |
| Offline Hill Phrasebook | `30` verified phrases (Nepali, Bengali, Hindi) |
| Invariant audit | `scripts/audit_invariants.py --strict-v3` (zero emojis, zero legacy hexes, zero VPA storage) |

---

## Compatibility & Upgrade Notes (`v2.6.0` -> `v3.0.0`)

- **Backward-Compatible Backend Routes:** All existing V2.6 FastAPI routes remain intact alongside `/api/intelligence/*`, with `STOP_VOTE` and `CHECKLIST_ADD` added cleanly to `POST /api/rooms/{room_code}/sync-ops`.
- **Additive SQLite Schema Migration:** Existing WAL tables (`trip_rooms`, `room_members`, `expenses`, `room_ops`, `sos_events`, `plan_selections`, `users`, `user_sessions`) remain intact; `stop_votes_json` is added lazily when room endpoints run.
- **Health Endpoint Contract:** `GET /api/health` keeps its backward-compatible JSON contract (`"status": "ok"`, `"journal_mode": "wal"`, `"version": "2.6.0"` API baseline) while `@pothik/web` is versioned at `3.0.0`.
- **Zero-VPA Guarantee:** Payment handles are never stored in SQLite, Dexie, `localStorage`, `sessionStorage`, URL query params (stripped by `deepLinkRouter.ts`), WebSockets, logs, or exported PDFs.
- **Safe Rollback:** Legacy `frontend/` is intentionally retained unmodified until post-cutover soak completes.
