# Pothik V3 — Master Completion, Rectification & Production Cutover Plan
**Branch:** `v3-rebuild` (Pre-Merge to `main` / `v3.0.0`)  
**Baseline Verified:** `94/94` Backend Pytest · `262/262` Frontend Vitest (`25` Suites) · `< 120 KB` gz Initial JS · `audit_v3_release_gates.py` PASS · `audit_invariants.py --strict-v3` PASS

---

## 1. Executive Audit: Completed vs. Missed / Drifted Items

During execution of Phases 6 through 9, the original 12-phase blueprint (`Phases 0–11`) was compressed into 9 phases. All core web, map, offline sync, Crew Hub, permit, vault, and deployment config foundations are **verified and passing** on `v3-rebuild`—nothing needs to be reverted. However, **6 concrete gaps** must be rectified on `v3-rebuild` before merging to `main` and tagging `v3.0.0`.

### 1.1 Verified Complete on `v3-rebuild` (Do Not Re-Build)
* **Phase 0 (`0A`–`0C`):** 4 ADRs (`ADR-001`..`ADR-004`), `scripts/audit_invariants.py`, modular FastAPI `backend/middleware/` + `backend/routers/`, 4 regional datasets (`syndicate_fares.json`, `permit_rules.json`, `hill_phrasebook.json`, `corridor_waypoints.json`).
* **Phase 1 (`1A`–`1C`):** `apps/web` React 19 / TypeScript `strict: true` / Vite 8 / Tailwind v4, canonical 60-30-10 flat-editorial design system, `FeatureErrorBoundary`, Motion v15 async `LazyMotion`, Vaul 3-detent `TactileBottomSheet`, `haptics.ts`.
* **Phase 2 (`2A`–`2D`):** Typed API client, 4 Zustand stores, `money.ts`, `urlSync.ts`, 5-destination `AppShell`, `TripContextBar`, `TripStudioPage`, `LiveFeasibilityGauge` (`F22`), `ExplainableRuleSheet`, lockable `ItineraryTimeline`, `CostBreakdownSheet`.
* **Phase 3 (`3A`–`3B`):** Deterministic `F29` Syndicate Fare Benchmark & `F30` Elevation/AMS engines + `FareBenchmarkCard` & animated SVG `AltitudeAmsChart`.
* **Phase 4 (`4A`–`4D`):** Full-bleed 2D Leaflet Live Cockpit, lazy WebGL2 3D MapLibre terrain + dynamic sky/fog atmosphere + 2D fallback, `F24` proactive weather bypass overlay (Human-in-the-Loop), `F25` bounded offline corridor map packs (`<= 160` tiles, shared-tile-safe deletion) + Cache-First `sw.js`.
* **Phase 5 (`5A`–`5D`):** Dexie v4 `offlineStore` + idempotent `syncEngine`, Crew Hub guest rooms, roster, `F32` collaborative stop voting, offline checklists, WebSocket echo suppression, shared INR expense ledger, zero-storage offline UPI SVG QR (`ADR-003`), Fair Meet-Up Solver (`F06`).
* **Phase 6–8 (Web & Core Bridge):** `F28` Permit Desk, 5-step Dead-Zone Capsule, `F31` GPS Breadcrumb & SOS Desk, `F26` Offline Field Dossier PDF + print fallback, Offline Hill Phrasebook, `capacitor.config.ts`, `manifest.webmanifest`, `deepLinkRouter.ts`, `nativeBridge.ts`, `RouteAnnouncer`, lazy `DisplaySettingsSheet`, Elderly/Sunlight/Print CSS, `mobileReadiness.ts`.
* **Phase 9 (`9A`–`9B`):** `test_v3_e2e_release_parity.py`, `v3EndToEndJourneys.test.tsx`, `scripts/audit_v3_release_gates.py`, `vercel.json`, `apps/web/vercel.json`, `render.yaml`, `docs/V3_RELEASE_NOTES.md`, `docs/V3_DEPLOYMENT_RUNBOOK.md`.

### 1.2 Mistakes & Gaps to Rectify Before `main` Cutover

| Gap ID | Blueprint Ref | Exact Missing / Drifted Item | Why It Matters for Production |
| :--- | :--- | :--- | :--- |
| **G1** | Phase 7B (`F33`) | **Astronomical Sunrise, Golden-Window & Dusk Calculator** (`solarCalculator.ts`) | Travelers in Darjeeling (Tiger Hill), Gangtok (Tashi Viewpoint), Sandakphu, and Pelling need exact `+/- 2 min` offline dawn/sunrise/dusk times with zero API calls. |
| **G2** | Phase 7B (`F33`) | **Offline Corridor Micro-Waypoints Directory** (`MicroWaypointsPanel.tsx`) | `corridor_waypoints.json` ATMs, fuel stations, checkpost hours, and cellular dead-zone pockets (Teesta Gorge, Sevoke–Rangpo) are on `/live` map but need a filterable offline list inside Offline Vault. |
| **G3** | Phase 5B/6B/7A | **Flagship UI Polish:** SVG radial 5/5 ring in `DeadZoneCapsuleCard`, 1-tap `wa.me` WhatsApp SOS link in `EmergencySosPanel`, local offline room-join QR in `CrewRosterPanel` | Closes exact blueprint UX parity for `F27`, `F31`, and Crew Hub invites. |
| **G4** | Phase 10B | **Backend `/api/health` v3.0.0 & Hybrid Capacitor CORS** (`backend/routers/health.py`, `backend/middleware/cors.py`) | `/api/health` still reports V2 version/flags, and Render CORS must explicitly allow `https://localhost` and `capacitor://localhost` for native Android/iOS builds. |
| **G5** | Phase 9B & 9C | **Playwright `360px` Mobile/Offline E2E** (`@playwright/test`) & **GitHub Actions CI/CD** (`.github/workflows/ci.yml`) | jsdom cannot verify real CSS `360px` overflow, real Service Worker reload, or automated PR quality gates. |
| **G6** | Phase 8A–8C (`F34`) | **Full Capacitor 7 Native Android Project & Plugins:** official `@capacitor/*` plugins, hardware back-button sheet dismissal, native Filesystem PDF save + Geolocation bridge, `android/` Gradle project, Android 11+ `upi://` `<queries>`, adaptive icons/splash, Gradle env-var signing, `docs/MOBILE_RELEASE.md` | Required to compile and ship the actual installable Android APK alongside Vercel web. |

---

## 2. Anti-Hallucination & Context-Window Safety Protocol

To guarantee zero context overflow, zero hallucinated APIs, and zero regressions across the remaining 6 sub-phases, every execution turn MUST obey these 6 engineering rules:

1. **One Atomic Sub-Phase Per Turn:** Never combine backend, Playwright, and Capacitor Android work in a single agent prompt. Keep each sub-phase to `<= 8` files.
2. **Mandatory Read-Only Inspection First:** Before writing any code, the coding agent must read the exact target files and existing test files to match variable names, `data-testid`s, and Pydantic schemas verbatim.
3. **Strict File Allowlist Enforcement:** Every PowerShell verification script runs a Python `git status --porcelain -uall` allowlist check that immediately aborts if any file outside the sub-phase allowlist was modified.
4. **Zero Shell Execution by Coding Agent:** The coding agent only reads and writes files; all `npm install`, `npx tsc --noEmit`, `vitest`, `playwright`, `pytest`, `cap sync`, and `git` commands run manually in your PowerShell script.
5. **Immutable Invariant Gates After Every Sub-Phase:** Every sub-phase must pass `pytest`, `tsc --noEmit`, `npm run test:run`, `npm run build`, `scripts/audit_v3_release_gates.py`, and `scripts/audit_invariants.py --strict-v3`.
6. **Zero-Storage VPA & Zero-Emoji Hygiene:** No `vpa`/`upi_id` in storage/logs/PDFs, no emojis, no raw rupee glyphs in backend strings, and no legacy V1.5 hexes anywhere.

---

## 3. Master Remaining Execution Plan (Phases 10 & 11 — 6 Atomic Sub-Phases)

---

### PHASE 10 — Feature Completion, Backend `3.0.0` Hardening, Playwright E2E & CI/CD

#### Sub-Phase 10A: Offline Solar Calculator (`F33`), Micro-Waypoints Directory & Vault/Crew Polish (`G1`, `G2`, `G3`)
* **Goal:** Close every remaining frontend feature gap from Blueprint Phases 5B, 6B, and 7B while keeping initial entry JS `< 120 KB` gzipped.
* **Exact File Allowlist:**
  1. `apps/web/src/features/offline-vault/solarCalculator.ts` (CREATE — pure NOAA/astronomical solar math for `Tiger Hill`, `Tashi Viewpoint`, `Sandakphu`, `Pelling`, `Darjeeling`, `Gangtok`, computing dawn, sunrise, golden hour, sunset, and `17:00 IST` winter dusk warning within `+/- 2 min`, zero APIs)
  2. `apps/web/src/features/offline-vault/microWaypointsData.ts` (CREATE — offline-bundled verified ATMs, fuel stations, checkpost hours, and cellular dead-zone pockets mirroring `backend/data/corridor_waypoints.json`)
  3. `apps/web/src/features/offline-vault/SolarAndWaypointsPanel.tsx` (CREATE — interactive viewpoint/date selector for Sunrise & Golden-Window + filterable Offline Micro-Waypoints list inside Offline Vault)
  4. `apps/web/src/features/offline-vault/DeadZoneCapsuleCard.tsx` (UPDATE — add animated SVG radial 5/5 progress ring with static fallback in Trail Mode / reduced motion)
  5. `apps/web/src/features/offline-vault/EmergencySosPanel.tsx` (UPDATE — add 1-tap `https://wa.me/?text=...` WhatsApp SOS dispatch button alongside `tel:112` and `sms:`)
  6. `apps/web/src/features/offline-vault/OfflineVaultPage.tsx` (UPDATE — mount `<SolarAndWaypointsPanel/>`)
  7. `apps/web/src/features/crew-hub/CrewRosterPanel.tsx` (UPDATE — add lazy-toggled local offline room-join SVG QR using `qrcode-svg` on `#FFFFFF` plate, strictly zero VPA)
  8. `apps/web/src/features/offline-vault/__tests__/solarAndWaypoints.test.tsx` (CREATE — 10+ Vitest tests verifying solar accuracy `+/- 2 min`, dead-zone/ATM filtering, SVG radial ring, and WhatsApp SOS URI)
  9. `chronemics_vibe_code_1_0_log.md` (APPEND Row `#126`)
* **Required Skills:** Astronomical solar-position math (Julian day, solar declination, equation of time), inline SVG stroke-dashoffset animation, Motion v15 `LazyMotion` strict mode, Vitest.
* **Packages / Repo Imports:** Zero new npm packages (uses existing `qrcode-svg`, `motion/react-m`, `lucide-react`, `backend/data/corridor_waypoints.json` reference).
* **Verification Gate:** `npx tsc --noEmit`, `npm run test:run` (`272+` tests), `npm run build`, `audit_v3_release_gates.py` (`< 120 KB` gz), `audit_invariants.py --strict-v3`.

---

#### Sub-Phase 10B: Backend `/api/health` v3.0.0 & Hybrid Capacitor CORS Hardening (`G4`)
* **Goal:** Upgrade backend health metadata to `3.0.0` with full `F22`–`F34` feature flags and ensure Render CORS permits both Vercel Web and Capacitor Android/iOS origins cleanly.
* **Exact File Allowlist:**
  1. `backend/routers/health.py` (UPDATE — bump `"version": "3.0.0"`, expose `F22`–`F34` feature capability flags, preserve `wal` check and backward-compatible keys)
  2. `backend/middleware/cors.py` (UPDATE — include `https://localhost` and `capacitor://localhost` in default hybrid origins alongside `https://pothik-planner.vercel.app` and localhost dev ports)
  3. `backend/tests/test_v3_health_and_hybrid_cors.py` (CREATE — 6+ pytest tests verifying `version == "3.0.0"`, `F22`–`F34` flags, WAL status, and `OPTIONS` preflight passing for `https://pothik-planner.vercel.app`, `https://localhost`, and `capacitor://localhost` while rejecting untrusted origins)
  4. `chronemics_vibe_code_1_0_log.md` (APPEND Row `#127`)
* **Required Skills:** FastAPI middleware, ASGI CORS preflight security, backward-compatible API versioning, Pytest `TestClient`.
* **Packages / Repo Imports:** Zero new Python packages (existing `fastapi`, `starlette`, `pytest`).
* **Verification Gate:** `pytest backend/tests/ -v -x` (`100+` passing tests, zero regressions on `test_v2_release_hardening.py`), `audit_invariants.py --strict-v3`.

---

#### Sub-Phase 10C: Playwright Mobile (`360px`) & Offline Browser E2E + GitHub Actions CI/CD (`G5`)
* **Goal:** Automate real-browser mobile viewport (`360x800`), offline reload, and zero-storage UPI verification via Playwright, and lock all gates into GitHub Actions CI.
* **Exact File Allowlist:**
  1. `apps/web/package.json` (ADD `@playwright/test` to `devDependencies` + `"test:e2e": "playwright test"` script)
  2. `apps/web/playwright.config.ts` (CREATE — headless Chromium `360x800` mobile project booting `npm run preview -- --port 4173 --strictPort`)
  3. `apps/web/e2e/mobileAndOffline.spec.ts` (CREATE — 5 real-browser E2E specs: (1) zero horizontal overflow across `/plan`, `/live`, `/crew`, `/permits`, `/vault` at `360px`; (2) Trip Studio feasibility & Display Settings currency switch; (3) Live Cockpit 2D map & offline packs sheet; (4) Crew Hub offline expense logging surviving `page.reload()` in offline context + zero-storage UPI modal check; (5) Offline Vault phrasebook & solar calculator in offline mode)
  4. `.github/workflows/ci.yml` (CREATE — GitHub Actions workflow running Python `pytest`, Node `tsc --noEmit`, `vitest run`, `vite build`, `audit_v3_release_gates.py`, `audit_invariants.py --strict-v3`, and Playwright Chromium E2E on push/PR to `main` and `v3-rebuild`)
  5. `chronemics_vibe_code_1_0_log.md` (APPEND Row `#128`)
* **Required Skills:** Playwright browser automation, network offline emulation (`context.setOffline(true)`), CSS overflow assertions (`scrollWidth <= innerWidth`), GitHub Actions YAML.
* **Packages / Repo Imports:** `@playwright/test` (`npx playwright install chromium` run once in PowerShell).
* **Verification Gate:** `npm run test:e2e` passes `5/5` headlessly against production `apps/web/dist`; `.github/workflows/ci.yml` validates cleanly.

---

### PHASE 11 — Embedded Native Mobile App (`F34`) & `v3.0.0` Production Cutover

#### Sub-Phase 11A: Official Capacitor 7 Plugins, Hardware Back Nav & Native PDF/GPS Bridge (`G6` Part 1)
* **Goal:** Install official Capacitor 7 plugins and wire hardware back-button sheet dismissal, native Filesystem PDF saving, and native Geolocation into `nativeBridge.ts` with 100% safe web fallbacks.
* **Exact File Allowlist:**
  1. `apps/web/package.json` (ADD `@capacitor/android`, `@capacitor/app`, `@capacitor/app-launcher`, `@capacitor/filesystem`, `@capacitor/geolocation`, `@capacitor/haptics`, `@capacitor/network`, `@capacitor/share`, `@capacitor/status-bar` to `dependencies`, and `@capacitor/assets` to `devDependencies`)
  2. `apps/web/src/native/backButtonManager.ts` (CREATE — stack-based hardware back-button registry so pressing Android Back closes the topmost open `TactileBottomSheet` before popping React Router history)
  3. `apps/web/src/design-system/TactileBottomSheet.tsx` (LIGHT UPDATE — register/unregister open sheet cleanly with `backButtonManager` without importing `@capacitor/*`)
  4. `apps/web/src/native/nativeBridge.ts` (UPDATE — wire `@capacitor/app` `backButton` listener, native `savePdfBlobNative` via `@capacitor/filesystem` + `@capacitor/share`, and native `captureNativeGpsFix` via `@capacitor/geolocation`, keeping all imports dynamic/safe so initial web bundle stays `< 120 KB` gz)
  5. `apps/web/src/features/offline-vault/dossierBuilder.ts` & `gpsTracker.ts` (LIGHT UPDATE — check registered native PDF saver & native GPS provider first, falling back to browser Blob download & `navigator.geolocation`)
  6. `apps/web/src/native/__tests__/nativePluginsAndBackNav.test.ts` (CREATE — 8+ Vitest tests covering hardware back-button closing sheets before navigation, native Filesystem PDF save, native Geolocation fallback, and web no-op safety)
  7. `chronemics_vibe_code_1_0_log.md` (APPEND Row `#129`)
* **Required Skills:** Capacitor 7 plugin lifecycle, Android hardware back-button UX, Base64 Blob conversion for native Filesystem, dynamic chunk isolation.
* **Packages / Repo Imports:** `@capacitor/android`, `@capacitor/app`, `@capacitor/app-launcher`, `@capacitor/filesystem`, `@capacitor/geolocation`, `@capacitor/haptics`, `@capacitor/network`, `@capacitor/share`, `@capacitor/status-bar`, `@capacitor/assets`.
* **Verification Gate:** `npm install`, `tsc --noEmit`, `npm run test:run`, `npm run build`, `audit_v3_release_gates.py` (`< 120 KB` gz, zero Capacitor leak into initial JS), `audit_invariants.py --strict-v3`.

---

#### Sub-Phase 11B: Android Native Project, UPI `<queries>` Manifest, Splash/Icons & Signing Docs (`G6` Part 2)
* **Goal:** Generate the native Android Capacitor project (`apps/web/android/`), configure Android 11+ UPI intent resolution, adaptive icons & `#FBF9F4` splash screen, env-var Gradle release signing, and author `docs/MOBILE_RELEASE.md`.
* **Execution Split (PowerShell + Agent):**
  1. **PowerShell Step (Manual):** Run `npx cap add android` and `npx cap sync android` inside `apps/web/`.
  2. **Agent Allowlist:**
     * `apps/web/android/app/src/main/AndroidManifest.xml` (ADD `<queries><intent><action android:name="android.intent.action.VIEW"/><data android:scheme="upi"/></intent></queries>` + location permissions)
     * `apps/web/android/app/build.gradle` (ADD env-var-driven `signingConfigs.release` reading `POTHIK_KEYSTORE_PATH`, `POTHIK_KEYSTORE_PASSWORD`, `POTHIK_KEY_ALIAS`, `POTHIK_KEY_PASSWORD` — strictly zero committed `.jks`/`.keystore` files!)
     * `apps/web/.gitignore` (ensure `*.jks`, `*.keystore`, `android/app/build/`, `android/.gradle/` are ignored)
     * `docs/MOBILE_RELEASE.md` (CREATE — complete Android Studio / CLI `gradlew assembleRelease`, keystore generation, Play Store AAB, and Airplane Mode physical-device QA guide)
     * `chronemics_vibe_code_1_0_log.md` (APPEND Row `#130`)
* **Required Skills:** Android Gradle configuration, `AndroidManifest.xml` package visibility (`<queries>`), release signing security, Capacitor asset generation.
* **Packages / Repo Imports:** `@capacitor/android`, `@capacitor/assets`, JDK 17+ / Android SDK (for local APK compilation).
* **Verification Gate:** `npx cap sync android` exits `0`; `AndroidManifest.xml` contains `upi` `<queries>`; zero keystores in `git status`; `audit_v3_release_gates.py` & `audit_invariants.py --strict-v3` pass.

---

#### Sub-Phase 11C: Final Release Sync, `main` Merge, `v3.0.0` Tag & Production Smoke Cutover
* **Goal:** Sync final verified test counts into `docs/V3_RELEASE_NOTES.md`, merge `v3-rebuild` into `main`, tag `v3.0.0`, and verify live Vercel + Render + GitHub Actions CI.
* **Tasks:**
  1. Update `docs/V3_RELEASE_NOTES.md` with final verified counts (`100+` pytest, `280+` Vitest, `5/5` Playwright, Android Capacitor 7 shell) and append final Log Row `#131`.
  2. Run full local gate suite: `pytest`, `tsc --noEmit`, `vitest run`, `vite build`, `playwright test`, `audit_v3_release_gates.py`, `audit_invariants.py --strict-v3`.
  3. Execute `git checkout main && git merge --no-ff v3-rebuild && git tag -a v3.0.0 && git push origin main --tags`.
  4. Verify live production endpoints:
     * `https://pothik-bdeq.onrender.com/api/health` -> `version: "3.0.0"`, `wal`, `F22`–`F34`, security headers.
     * `https://pothik-planner.vercel.app/plan`, `/live`, `/crew`, `/permits`, `/vault` -> direct load & hard refresh, `/sw.js` `no-cache` header.
     * GitHub Actions CI badge green on `main`.
* **Verification Gate:** All automated gates green on `main`, live Vercel & Render smoke checks pass, and `v2.6.0` rollback tag remains intact.