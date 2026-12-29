# Pothik — Master AI Agent Context & Permanent Guardrails (V3 Travel OS)

**Project:** Pothik — Adaptive Hill & Local Travel Companion
**Team:** CHRONEMICS'
**Repository:** https://github.com/bratinbardhan/Pothik.git
**Live Deployment:** https://pothik-planner.vercel.app
**Current Production Baseline:** `main` tagged `v2.6.0` (Log #97, 50/50 backend tests, 42 routes)
**Active Rebuild Branch:** `v3-rebuild`
**Primary Region:** Northern West Bengal, Dooars, and Sikkim (Siliguri, Bagdogra, NJP, Darjeeling, Kurseong, Mirik, Kalimpong, Lava/Rishyap, Lataguri/Dooars, Gangtok, Pelling, Namchi, Lachung, Lachen, Nathula, Sandakphu)

---

## 1. Purpose of This File

Read this file FIRST before inspecting, planning, or editing any code in `D:\Pothik`.
It establishes Pothik's verified `v2.6.0` baseline, defines the target **Pothik V3** unified architecture (Modular React 19 + TypeScript Web App + Capacitor 9 Native Mobile App + Modular FastAPI Backend), and enforces permanent non-negotiable engineering, visual, motion, and privacy guardrails.

Authoritative companion documents in `context window/`:
1. `pothik_master_agent_context.md` (this file — constitution & guardrails)
2. `pothik_project_specification.md` (complete `F00`–`F34` feature catalog & out-of-scope rules)
3. `pothik_system_workflow_architecture.md` (Travel OS flows, local-first sync, 3D cockpit, Capacitor bridge)
4. `pothik_technical_readme.md` (monorepo layout, pinned versions, setup, APK build & test commands)
5. `pothik_v3_master_rebuild_blueprint.md` (12-Phase, 36-Sub-Phase execution roadmap)

*(Ignore any files moved to `context window/archive/`, including legacy V2 execution plans.)*

---

## 2. Verified V2.6.0 Production Baseline (Reuse Engines — Rebuild Monolith UI)

### 2.1 Backend Assets to Preserve & Modularize (`backend/`)
All V1.5–V2.6 backend capabilities are tested and passing (50/50 pytest, 42 routes, SQLite WAL mode). During V3 Phase 0B, split `backend/main.py` into clean FastAPI `routers/` and `middleware/` WITHOUT breaking any existing contract:
* **Core & Hardening:** `db.py` (SQLite WAL mode: `trip_rooms`, `room_members`, `expenses` with `client_uuid`, `room_ops` idempotency ledger, `sos_events`, `plan_selections`, `users`, `sessions`), `schemas.py` (bounded `ops <= 100`, `itinerary <= 45`), `SecurityHeadersMiddleware`, CORS resolver (`ALLOWED_ORIGINS`, never `*` + credentials), per-IP sliding-window rate limiter (`POTHIK_DISABLE_RATE_LIMIT`), `/api/health` readiness endpoint.
* **Verified Deterministic Engines:**
  * `constraint_validator.py` + `data/regional_constraints.json` (`F22`: WB–SK Rangpo/Melli handoffs, permit lead times, Nathula Mon/Tue closure, seasonal IST dusk cutoffs, AMS ascent, Dooars monsoon, NJP/IXB return buffers).
  * `proactive_engine.py` (`F24`: `POST /api/routes/proactive-check`, landslide/fog/dusk triggers, deterministic INR deltas, read-only human-in-the-loop).
  * `field_dossier_engine.py` (`F26`: `POST /api/dossier/export`, offline A4 ReportLab 5-section PDF, XML/emoji/`Rs.` glyph safety, zero VPA exposure).
  * `planner_engine.py`, `budget_engine.py`, `route_engine.py`, `geo_live_engine.py` (TTL-cached Photon, OSRM, 3-mirror Overpass), `crew_engine.py`, `collab_safety_engine.py`, `logistics_pdf_engine.py`, `pdf_engine.py`, `trending_engine.py`, `auth_engine.py`, `data/north_bengal_seed.json`.

### 2.2 Why the Legacy Frontend (`frontend/`) Is Being Rebuilt into `apps/web` + `apps/mobile`
The V2.6 frontend proved offline sync (`offlineStore.js`, `syncEngine.js`), bounded map packs (`corridorPackManager.js`, `sw.js`), and zero-storage UPI QR (`upiQr.js`, `UpiSettleModal.jsx`), but remained trapped inside a monolithic single-page shell (`3,100+` line `App.jsx`, `2,200+` line `RouteLiveTab.jsx`, `1,600+` line `BudgetSplitTab.jsx`).

**Pothik V3** replaces that monolith with:
* **`apps/web`**: Modular React 19 + Vite 8 (`8.4.x`) + TypeScript (`strict: true`) + Tailwind CSS v4 + React Router v7 + Zustand + Motion v15 (`motion/react`) + Vaul + Dexie v4 + Leaflet + MapLibre GL JS v6 (`6.23.x`).
* **`apps/mobile`**: Embedded Native Android & iOS shell powered by **Capacitor 9 (`@capacitor/core` `9.2.x`)**, sharing 100% of `apps/web/dist` while unlocking native GPS, Filesystem PDF saves, Share Sheet, Network status, Haptics, Hardware Back navigation, and native `upi://` app launching.
* **5-Destination Travel OS Shell:** `/plan` (Trip Studio), `/live` (Full-Bleed 2D/3D Map Cockpit), `/crew/:roomCode` (Crew Hub, Ledger, Voting, UPI), `/permits` (Permit & Checkpost Desk), and `/vault` (Dead-Zone Capsule, Field Dossier Preview, Offline SOS & Hill Utilities).

### 2.3 Workspace Skills (`.agents/skills/`)
Always read and follow applicable workspace skills before writing code:
* `pothik-brand-heritage`
* `pothik-realtime-geo`
* `pothik-mobile-motion-craft`
* `pothik-web-standards-seo`
* `pothik-3d-holo-craft`
* `pothik-neuro-symbolic-rules` (if present in workspace)
* `pothik-offline-sync-upi` (if present in workspace)

---

## 3. Canonical V3 Feature Scope (`F00`–`F34`)

* **`F00`–`F21` (Rebuilt Core):** Grounded 2D/3D geo, vibe planner, strict INR budget ceiling, Hot Picks, 3-corridor hill routing, landslide detours, mid-trip replanner, Fair Meet-Up, group roster/ledger, stays/dining, SOS, wellness care, Trail Pass auth, Explainable AI.
* **`F22` (Upgraded):** Deterministic Regional Constraint Validator -> elevated into live **Feasibility Gauge** inside Trip Studio.
* **`F23` (Upgraded):** Local-First Offline Sync (SQLite WAL + `room_ops` + Dexie v4) -> repository-first offline reads (`0ms` cold render) + pull-to-sync.
* **`F24` (Upgraded):** Proactive Disruption & Weather Trigger Engine -> visual Primary vs. Bypass map overlay + atmospheric 3D lighting + human-confirmed bottom sheet.
* **`F25` (Upgraded):** Bounded Offline Corridor Map Packs (`pothik-corridor-tiles-v1`, `<= 160` tiles) with visual bounding-box preview + Zero-Storage Client-Only UPI QR & native `upi://` launcher.
* **`F26` (Upgraded):** High-Trust Printable Field Dossier PDF with in-app section toggles/preview, native save-to-Downloads, and A4 `@media print` screen fallback.
* **`F27` (New):** One-Tap "Dead-Zone Capsule" 5/5 Readiness Ring (`Offline Vault`).
* **`F28` (New):** Interactive Permit & Checkpost Desk (ILP/RAP/PAP checklists, Nathula/Dooars closure calendar, Rangpo/Melli handoff guide).
* **`F29` (New):** Syndicate & Cab Fare Benchmark Engine (Shared Sumo/Bolero vs. Hatchback vs. SUV + Rangpo handoff split).
* **`F30` (New):** Interactive SVG Elevation, Slope & AMS Acclimatization Guard (`> 800m` jump alerts, night temp estimates).
* **`F31` (New):** On-Device 50-Point GPS Breadcrumb Trail & Dead-Zone SOS Payload Beacon (`sms:` / WhatsApp / queued `SOS_OFFLINE_PING`).
* **`F32` (New):** Collaborative Offline Group Stop Voting (`STOP_VOTE` op type with field-level merge).
* **`F33` (New):** Offline Hill Utility Kit (Nepali/Bangla/Hindi phonetic phrasebook, pure-math Sunrise/Golden-Window calculator, ATM/fuel/dead-zone waypoints, Battery-Saver Trail Mode & One-Handed "Right Now" Survival View).
* **`F34` (New):** Embedded Native Mobile App Packaging via Capacitor 9 (Android APK + iOS wrapper).

---

## 4. Non-Negotiable Hard Boundaries

1. **Zero-Cost Stack Only:** Never add paid map keys (Mapbox/Google Maps), paid weather APIs, paid payment gateways, or GDS/OTA connectors. Use OpenStreetMap, OpenTopoMap, MapLibre GL JS v6, OSRM, Photon, Overpass, Open-Meteo, Gemini Free Tier, SQLite WAL, Dexie v4, ReportLab, Motion v15, Vaul, and Capacitor 9.
2. **Neuro-Symbolic Invariant:** LLMs handle natural-language intake and narrative phrasing ONLY. Coordinates, road distances, ETAs, fares, weather triggers, permit legality, AMS thresholds, and INR budget math MUST remain deterministic in Python or pure TypeScript.
3. **Human-in-the-Loop Safety:** Never auto-apply a bypass, corridor switch, itinerary mutation, or payment without an explicit preview and user confirmation click.
4. **Absolute Zero-Storage VPA Privacy:** Receiver UPI IDs (VPAs) MUST live strictly in transient React modal `useState` and clear immediately on close or transfer switch. NEVER write any VPA to `localStorage`, `sessionStorage`, IndexedDB, SQLite, URL params, API payloads, WebSockets, logs, or PDFs.
5. **INR-Canonical Backend:** SQLite, FastAPI math, and `upi://pay` (`cu=INR`, 2-decimal `am`) stay strictly in INR. Frontend display currency conversion is visual-only.
6. **Canonical 60-30-10 Editorial Palette ONLY:**
   * Canvas `#FBF9F4` (Print `#FFFFFF`) | Parchment `#F1ECE1` | Ink `#132625` | Muted `#3B5250`
   * Forest Emerald `#1B5E3F` (verified/synced/ready) | Muga Silk Gold `#C97A1B` / `#9A5B10` (advisory/queued) | Himalayan Vermilion `#B83227` (hard alerts/landslide/SOS ONLY)
   * **FORBIDDEN LEGACY HEXES (NEVER USE):** `#FDFBF7`, `#2A4356`, `#D48822`, `#2E6F40`, `#C0392B`.
7. **Typography & Ergonomics:** `Newsreader` headings, `Manrope` body, `IBM Plex Mono` (`tabular-nums`) for all numbers/currency/coordinates/timestamps; `min-h-[44px]` touch targets; `360px`–`430px` zero horizontal overflow; `env(safe-area-inset-*)` notch/gesture-bar safety.
8. **Motion & Map Performance Guardrails:**
   * Animate GPU-composited properties only (`transform`, `opacity`, `clip-path`, SVG `pathLength`).
   * NEVER wrap Leaflet or MapLibre GL containers in Motion `layout` wrappers.
   * Respect `prefers-reduced-motion: reduce` and **Battery-Saver Trail Mode** (pausing 3D WebGL and atmospheric effects cleanly).
   * MapLibre GL v6 requires WebGL2: always mount `MapLibre3DCanvas` inside `FeatureErrorBoundary` with automatic 1-tap fallback to 2D Leaflet.
9. **Zero Emojis & Calm Human Copy:** Strictly ZERO emojis in code, UI, PDFs, comments, commits, or Markdown docs (`lucide-react` icons only). Never display internal dev telemetry (`Dexie`, `IndexedDB`, `SQLite`, `WAL`, `op_id`, `client_uuid`, `CacheStorage`, `ReportLab`) in user-facing UI strings.
10. **Strict Out-of-Scope Rejection:** Do NOT build global flight/hotel booking checkouts, Gmail OAuth parsers, paywalled offline access, daily expense caps, mandatory login walls on guest room links, or public social feeds.

---

## 5. Sub-Phase Execution & Verification Protocol

* **Strict Sub-Phase Isolation:** Execute ONLY the single assigned sub-phase (`0A` through `11B`) from `pothik_v3_master_rebuild_blueprint.md` and touch ONLY files inside that sub-phase's allowlist.
* **Manual Verification Discipline:** When instructed in execution prompts, do NOT run blocking shell commands inside agent terminals; rely on the user's PowerShell verification gate (`pytest`, `tsc --noEmit`, `vitest run`, `npm run build`, `scripts/audit_invariants.py`).
* **Append-Only Engineering Log:** After every completed sub-phase, append exactly one concise row (under 15 words per cell, `HH:MM IST`, zero emojis) to `chronemics_vibe_code_1_0_log.md`.