# Pothik — Adaptive Hill & Local Travel Companion | Coding Phases & V2 Execution Plan

**Team:** CHRONEMICS'
**GitHub Repo:** https://github.com/bratinbardhan/Pothik.git
**Live Deployment:** https://pothik-planner.vercel.app

This execution plan separates the completed V1.5 production baseline from the upcoming V2 research-backed upgrades so coding agents build one verified micro-slice at a time without breaking existing functionality.

---

## 1. Completed V1.5 Baseline (Log #00–#82 — BUILT, DO NOT REBUILD)

All foundational hackathon and post-hackathon production phases are complete and verified in `chronemics_vibe_code_1_0_log.md`:

* **Core Platform & Data (Log #00–#21):** FastAPI + SQLite + WebSocket monorepo, `north_bengal_seed.json`, F00–F21 feature suite (Explore, 3-corridor hill routing, landslide detours, mid-trip replanner, budget split, expense ledger, Fair Meet-Up, Auto-SOS, Open-Meteo weather, ReportLab PDF, Explainable AI drawer, Hot Picks).
* **Auth, Layout & Editorial Craft (Log #22–#46):** Trail Pass `pbkdf2_hmac` authentication, single-column/2-column responsive workspace, `PreferencesContext` (display currency switcher with INR-canonical backend, elderly accessibility, `highContrast`, `reduceMotion`, voice narration), `Newsreader`/`Manrope`/`IBM Plex Mono` typography, and editorial sheets/modals.
* **Live Geo, Strict Budget & 3D Terrain (Log #47–#65):** `geo_live_engine.py` (TTL-cached Photon, OSRM, 3-mirror Overpass failover), strict INR budget-ceiling 3-tier pricing, custom vector-watermarked `pdf_engine.py`, lazy 3D MapLibre Terrarium DEM (`PothikMap3D.jsx`), 60-30-10 palette unification, mobile 360px–430px optimization, and `HeritagePanoramaSvg.jsx` footer.
* **PWA, Trust Pages & Vercel Hosting (Log #66–#82):** Zero-dependency Service Worker (`sw.js`), `site.webmanifest`, `StatusPages.jsx`, `AppErrorBoundary.jsx`, `NetworkStatusBanner.jsx`, editorial legal/about/help pages, `PothikLogoMark.jsx`, minimal `@floating-ui/dom` tooltips, and Vercel OG metadata sync.

---

## 2. Gated Agent Onboarding (Read-Only Before Any V2 Code)

### Phase 0: Project Identity & Live Codebase Audit (Read-Only)
* **Inputs:** `AGENT_CONTEXT.md`, `project_specification_features.md`, `project_workflow_architecture.md`, `coding_phases_execution_plan.md`, `.agents/skills/`, and read-only inspection of `backend/` and `frontend/src/`.
* **Pass Gate:** Agent accurately summarizes Pothik's V1.5 state, confirms all existing engines/components to preserve, and repeats the zero-cost, INR-canonical, deterministic-math, palette/typography, and zero-emoji boundaries without editing any files.

### Phase 1: Research Synthesis & V2 Alignment (Read-Only)
* **Inputs:** `Research Works/travel_ecosystem_research_context.md`.
* **Pass Gate:** Agent maps the study's Phase 5 (In-Destination Execution) and Phase 6 (Post-Trip Settlement) findings strictly to North Bengal, Dooars, and Sikkim mechanics, and explicitly rejects out-of-scope global OTA/GDS/paid-API features.

---

## 3. V2 Research-Backed Micro-Slices (Execute One Slice at a Time)

### Slice V2.1: Hard Neuro-Symbolic Constraint Validator (F23)
**Goal:** Guarantee zero hallucinated or illegal hill itineraries by enforcing deterministic regional rules in Python before any plan reaches the UI.
* **Backend Deliverables:**
  * Create `backend/constraint_validator.py` with deterministic checks for: Sikkim permit/checkpost cutoff hours (Rangpo, Nathula, North Sikkim), daily hill driving-hour caps, elevation-acclimatization buffers, and mandatory `WB`/`SK` border taxi handoff timing.
  * Wire validation output (structured warnings, pass/fail badges, freshness timestamp) into `planner_engine.py`, `route_engine.py`, and `schemas.py`.
* **Frontend Deliverables:**
  * Render compact, non-glare compliance and freshness badges inside `RouteLiveTab.jsx` and `ExplainableDrawer.jsx` using existing semantic badge styles.
* **Verification Gate:** Requesting a North Sikkim or Nathula plan with impossible drive hours or missing permit lead time returns deterministic Python constraint warnings without breaking existing endpoints.
* **Git Milestone:** `feat(v2.1): add deterministic neuro-symbolic constraint validator for hill itineraries`

---

### Slice V2.2: Local-First IndexedDB Store & Conflict-Safe Sync Queue (F22 Part 1)
**Goal:** Replace brittle `localStorage`-only caching and last-write-wins WebSocket overwrites with an offline-resilient IndexedDB store and idempotent outbox.
* **Backend Deliverables:**
  * Add idempotency key (`client_op_id`) handling to expense creation/deletion and checklist updates in `main.py` and `db.py` so replayed offline mutations never duplicate rows.
* **Frontend Deliverables:**
  * Create `frontend/src/utils/offlineStore.js` (zero-dependency IndexedDB wrapper) storing active trip state, itinerary, expenses, and a timestamped pending-operations outbox.
  * Wire `App.jsx` and `NetworkStatusBanner.jsx` to queue mutations while offline and flush them cleanly on reconnect.
* **Verification Gate:** Disconnect network in DevTools -> log 2 expenses and toggle 2 checklist items -> reload page (state persists) -> reconnect -> verify zero duplicates in SQLite and peer WebSocket sync.
* **Git Milestone:** `feat(v2.2): add indexeddb local-first store and idempotent offline sync queue`

---

### Slice V2.3: One-Tap Offline Trip Capsule & Regional Vector Cache (F22 Part 2)
**Goal:** Ensure full dead-zone survivability along NH10 and North Sikkim with a single-tap offline bundle.
* **Backend Deliverables:**
  * Add a lightweight `GET /api/rooms/{room_code}/capsule` (or bundle payload) returning the compact active itinerary, 3 corridors, stays, permit rules, and emergency directory in one JSON snapshot.
* **Frontend Deliverables:**
  * Add a **"Download Offline Trip Capsule"** control in `CrewPackTab.jsx` that stores the trip snapshot in IndexedDB and pre-caches open regional map tiles/assets via `sw.js` (within safe browser storage quotas).
  * Display capsule size, last-synced timestamp, and a working clear-cache control.
* **Verification Gate:** Trigger capsule download -> switch browser to Offline mode -> reload app -> verify itinerary, corridor details, stays, and emergency numbers load cleanly with zero network requests.
* **Git Milestone:** `feat(v2.3): add one-tap offline trip capsule and dead-zone cache`

---

### Slice V2.4: Proactive Weather & Disruption Re-Planner (F25)
**Goal:** Upgrade manual disruption toggles into proactive Open-Meteo threshold alerts that offer one-tap cascading Plan B recalculations.
* **Backend Deliverables:**
  * Extend `logistics_pdf_engine.py` and `route_engine.py` to evaluate Open-Meteo precipitation, wind, and visibility thresholds against the active corridor and return a structured `disruption_advisory` with estimated budget and ETA deltas.
* **Frontend Deliverables:**
  * Surface a calm, dismissible advisory banner inside `RouteLiveTab.jsx` when thresholds trigger, with a one-tap **"Preview Plan B"** action that runs the existing Mid-Trip Re-Planner after explicit user confirmation.
* **Verification Gate:** Simulated or live high-rain/fog weather response surfaces the advisory banner and previews a valid bypass + budget delta without auto-mutating the user's itinerary.
* **Git Milestone:** `feat(v2.4): add proactive open-meteo disruption advisories and plan-b preview`

---

### Slice V2.5: Adaptive "Right Now" Execution View & Low-Power Survival Card (F24)
**Goal:** Eliminate mid-trip UI clutter on mobile phones and protect travelers during critical battery depletion.
* **Frontend Deliverables:**
  * Add an **"Active Trip / Right Now"** toggle in `App.jsx` / `WorkspaceNav.jsx` that collapses multi-pane planning controls into a single calm, one-handed card showing the current day's next stop, active corridor status, and immediate cab/border note.
  * Add an **Ultra-Low-Power Survival Card** mode (pure-black background, high-contrast ivory text, zero animations, zero map/WebGL mounting) displaying room code, stay address, and tap-to-dial `tel:` SOS numbers.
* **Verification Gate:** Toggle both modes on a 360px–430px mobile viewport; verify `highContrast` and `reduceMotion` compatibility, zero WebGL mounting in Survival Mode, and 44px+ tap targets.
* **Git Milestone:** `feat(v2.5): add adaptive right-now execution view and low-power survival card`

---

### Slice V2.6: Zero-Account Guest Room Links & One-Tap UPI Settlement (F26)
**Goal:** Remove group onboarding friction and close the Phase 6 post-trip settlement loop.
* **Backend Deliverables:**
  * Ensure room view, expense logging, and settlement endpoints accept guest display names scoped to a valid 6-character room code without requiring a Trail Pass login session.
* **Frontend Deliverables:**
  * Update `SharePreviewModal.jsx` and `CrewPackTab.jsx` to generate direct guest room links (`?room=CODE&guest=1`) that open directly into the shared trip without a login wall.
  * Upgrade `BudgetSplitTab.jsx` settlement rows with one-tap `upi://pay` deep links (using INR-canonical settlement amounts) and a clean copyable WhatsApp/text settlement summary.
* **Verification Gate:** Open a shared room link in a fresh incognito window -> view itinerary, log an expense, and generate a valid `upi://pay` settlement link with zero account creation prompts.
* **Git Milestone:** `feat(v2.6): enable zero-account guest room links and one-tap upi settlement`

---

## 4. Global Verification Checklist (Required After Every Slice)

1. **Zero Regressions:** Existing V1.5 flows (`Explore`, `Routes & Plan`, `Budget & Split`, `Crew & Pack`, `SOS`, `Fair Meet-Up`, `PDF Export`) continue working cleanly.
2. **Build & Health:** `npm run build` in `frontend/` passes with zero errors; FastAPI starts cleanly and `/api/health` returns `ok`.
3. **Hard Boundaries:** Zero paid APIs added, backend remains strictly INR-canonical, zero emojis anywhere in code/UI/docs, and palette/typography remain intact.
4. **Log Entry:** Append one concise row (under 15 words per cell, `HH:MM IST`, zero emojis) to `chronemics_vibe_code_1_0_log.md`.