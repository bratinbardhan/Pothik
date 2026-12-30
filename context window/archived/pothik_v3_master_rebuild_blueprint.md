# Pothik V3 — Ground-Up Master Rebuild & Execution Blueprint
**Unified Local-First Web App + Embedded Native Mobile App (Android / iOS) for North Bengal, Dooars & Sikkim**

---

## 1. Executive Vision & Why V3 Exists

Pothik V2.6 proved every core deterministic engine on the backend (`F22`–`F26`, 50/50 passing tests), but bolting new capabilities onto the legacy monolithic frontend (`3,100+` line `App.jsx`, `2,200+` line `RouteLiveTab.jsx`) buried the intelligence behind dense legacy tabs and static cards.

**Pothik V3** is a ground-up rebuild of the frontend and mobile experience—paired with a cleanly modularized FastAPI backend—transforming Pothik from a tabbed web form into a **Full-Bleed, Motion-Crafted, Offline-First Travel OS** that runs seamlessly on **Vercel (Web + PWA)** and as an **Embedded Native Mobile App (Capacitor 9 Android APK / iOS)** from one unified TypeScript codebase.

### Core Architectural Pillars
1. **Local-First by Default:** Every screen reads from local IndexedDB/SQLite first (`0ms` cold render in hill dead zones) and syncs idempotent deltas silently on reconnect.
2. **Neuro-Symbolic Grounding:** Deterministic Python engines verify all regional physics, mountain drive caps, winter IST dusk cutoffs, WB–Sikkim Rangpo/Melli handoffs, permit lead times, AMS elevation jumps, and INR fare bands. No LLM hallucination is ever permitted on safety or cost math.
3. **Zero-Cost, Open-Source Stack:** Zero paid map keys, zero paid weather APIs, zero paid payment gateways. Powered by OpenStreetMap, OpenTopoMap, MapLibre GL, OSRM, Open-Meteo, SQLite WAL, Dexie v4, ReportLab, Motion v15, Vaul, and Capacitor 9.
4. **Absolute Zero-Storage VPA Privacy:** Receiver UPI IDs (VPAs) live strictly in transient React modal memory and are wiped immediately on close—never persisted to `localStorage`, `sessionStorage`, IndexedDB, SQLite, logs, or PDFs.
5. **Flagship Editorial Craft & 60–120fps Motion:** Full-bleed map cockpit, tactile gesture-driven bottom sheets, atmospheric 3D terrain lighting, GPU-only spring choreography, and zero-jank fallbacks for `prefers-reduced-motion` and Battery-Saver Trail Mode.

---

## 2. Target Repository & Monorepo Architecture

```text
Pothik/
├── apps/
│   ├── web/                              # Modular React 19 + Vite + TypeScript + Tailwind v4
│   │   ├── public/
│   │   │   ├── sw.js                     # Custom SW (App Shell + pothik-corridor-tiles-v1)
│   │   │   └── manifest.webmanifest      # Installable PWA manifest + share target
│   │   ├── src/
│   │   │   ├── design-system/            # Tokens, Typography, Motion primitives, Vaul BottomSheet, Cards
│   │   │   ├── features/
│   │   │   │   ├── trip-studio/          # F01-F21, F22 Live Feasibility Gauge, F29 Fares, F30 AMS
│   │   │   │   ├── live-cockpit/         # Full-bleed 2D/3D MapLibre + Sky/Fog + F24 + F25 Map Packs
│   │   │   │   ├── crew-hub/             # F23 Synced Rooms, F32 Stop Voting, Ledger, F25 UPI QR
│   │   │   │   ├── permit-desk/          # F28 ILP/RAP/PAP Workflows & Checkpost Calendar
│   │   │   │   ├── offline-vault/        # F27 5/5 Dead-Zone Capsule, F26 PDF Preview, F31 SOS Beacon
│   │   │   │   └── hill-utilities/       # F33 Phrasebook, Sunrise/Dusk Calc, Signal/ATM/Fuel Map, Trail Mode
│   │   │   ├── sync/                     # Dexie v4 offlineStore, syncEngine, Capacitor nativeBridge
│   │   │   ├── store/                    # Zustand global trip/room/connectivity/preferences stores
│   │   │   ├── api/                      # Typed API client (AbortController, offline classification)
│   │   │   └── routes/                   # React Router v7 (/plan, /live, /crew/:code, /permits, /vault)
│   └── mobile/                           # Capacitor 9 Native Android & iOS Project
│       ├── android/                      # Gradle project for signed Android APK / AAB
│       ├── ios/                          # Xcode project (optional macOS build)
│       └── capacitor.config.ts           # Native plugins, deep links, splash, status bar, safe areas
├── backend/                              # Modular FastAPI + SQLite WAL
│   ├── routers/                          # health.py, trips.py, routes.py, rooms.py, dossier.py, intelligence.py
│   ├── engines/                          # constraint_validator, proactive_engine, field_dossier_engine,
│   │                                     # budget_engine, crew_engine, fare_benchmark_engine, ams_engine
│   ├── middleware/                       # security_headers.py, rate_limit.py, cors.py, request_id.py
│   ├── data/                             # north_bengal_seed.json, regional_constraints.json,
│   │                                     # syndicate_fares.json, hill_phrasebook.json, permit_rules.json,
│   │                                     # corridor_waypoints.json (ATMs, fuel, dead-zone pockets, checkposts)
│   ├── schemas/                          # Modular Pydantic v2 schemas
│   └── tests/                            # Isolated pytest suite (tmp_path SQLite, 100% offline)
├── scripts/                              # audit_invariants.py (zero-emoji, zero-legacy-hex, zero-VPA)
├── .github/workflows/                    # CI/CD: pytest, tsc, vitest, playwright, vite build, audits
└── docs/                                 # ADRs, API contracts, MOBILE_RELEASE.md
```

---

## 3. Industry-Standard UI/UX, Motion & Visual Effects System

Every screen in Pothik V3 must obey these non-negotiable visual craft, motion choreography, and mobile ergonomics rules:

### 3.1 Canonical 60-30-10 Editorial Palette
* **60% Primary Canvas:** Soft Sandalwood Cream `#FBF9F4` (Print ground: `#FFFFFF`)
* **30% Secondary Surface:** Warm Parchment `#F1ECE1` with crisp `1px` hairlines (`rgba(19, 38, 37, 0.12)`)
* **Primary Ink:** Deep Pine Slate `#132625` (Body muted ink: `#3B5250`)
* **10% Semantic Accents (Strict Purpose Only):**
  * Forest Emerald `#1B5E3F`: Verified safety seals, online/synced status, primary CTA, dead-zone ready.
  * Muga Silk Gold `#C97A1B` / `#9A5B10`: Weather/timing advisories, offline queued badges, permit lead-time warnings.
  * Himalayan Vermilion `#B83227`: Hard safety violations, landslide alerts, dusk breaches, and SOS only.
* **Forbidden Legacy Hexes:** Never use `#FDFBF7`, `#2A4356`, `#D48822`, `#2E6F40`, or `#C0392B`.
* **Zero Emojis:** Use crisp `lucide-react` vector icons (`1.75px` stroke) exclusively across the entire UI, PDFs, and logs.

### 3.2 Typography & Micro-Hierarchy
* **Editorial Headings:** `Newsreader` (serif, optical sizing, calm regional authority).
* **Interface & Body Copy:** `Manrope` (clean geometric sans, high legibility in bright mountain glare).
* **Numeric / Telemetry / Currency:** `IBM Plex Mono` with `font-variant-numeric: tabular-nums` for all `INR` figures, ETAs, altitudes, coordinates, and timestamps.

### 3.3 Motion Choreography, Transitions & Atmospheric Effects
* **Page & Layout Transitions (`motion/react` + `LazyMotion`):**
  * Directional route transitions (`AnimatePresence mode="wait"`) with subtle `8px` vertical/horizontal glide (`220ms`, editorial ease `[0.22, 1, 0.36, 1]`).
  * Shared-element `layoutId` pills for active navigation tabs, segmented controls (Crew Hub), and expanding day cards.
  * Staggered editorial list reveals (`40ms` stagger, capped at `240ms` total so lists never feel sluggish).
  * Spring-physics number rollups (`useSpring`) whenever INR totals, split balances, feasibility scores, or ETA deltas recalculate.
* **SVG & Data Visualization Motion:**
  * Animated `pathLength` stroke-drawing on the Elevation & AMS Altitude Profile (`F30`) with interactive touch/pointer scrubbers.
  * Animated radial progress ring on the 5-step Dead-Zone Capsule Readiness Meter (`F27`).
  * Subtle animated topographic contour background lines on empty states and hero headers (paused automatically in reduced-motion or Trail Mode).
* **Tactile Mobile Gestures & Haptics (`vaul` + `@capacitor/haptics`):**
  * Velocity-aware 3-detent snap bottom sheets (`25%` peek, `55%` mid, `90%` full) over the live map.
  * Swipe-to-check packing rows and pull-to-sync spring feedback in Crew Hub.
  * Native mobile haptic pulses: `ImpactStyle.Light` on checklist/vote toggles, `NotificationType.Success` on sync/pack completion, `NotificationType.Warning` on dusk breach or SOS trigger.
* **3D Atmospheric Map Effects (`maplibre-gl`):**
  * Dynamic sky, horizon-fog blend, and atmospheric mist (`setSky` + `setTerrain`) synced to time-of-day and weather (crisp dawn over Kanchenjunga, warm amber `17:00 IST` winter dusk, monsoon fog haze during landslide alerts).
  * Smooth `flyTo` pitch/bearing camera sweeps when switching corridors or previewing a bypass.
  * Animated dashed route-flow pulses separating Primary NH10 (vermilion dashed) from Proposed Bypass (emerald solid).
* **Micro-Interactions, Skeletons & Accessibility:**
  * Warm parchment shimmer skeletons (`#F1ECE1` -> `#FBF9F4`) replacing plain spinners.
  * Strictly GPU-composited properties only (`transform`, `opacity`, `clip-path`).
  * **Map Isolation Rule:** Never wrap Leaflet or MapLibre containers in Framer Motion `layout` wrappers.
  * Automatic static fallback when `prefers-reduced-motion: reduce` or **Battery-Saver Trail Mode** is enabled.

### 3.4 Small-Detail Craft Checklist (What Separates Flagship Apps from Prototypes)
* **Safe-Area & Notch Ergonomics:** Full `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)` support for iPhone/Android gesture bars and display cutouts.
* **Resilient Error Boundaries:** Per-feature React Error Boundaries (`MapFallback`, `RoomFallback`) so a WebGL context loss or corrupt cache entry never white-screens the app—offering a 1-tap **Switch to 2D Map** or **Recover Local Cache** button.
* **Deep-Linkable URLs:** Shareable `/crew/GTK-5501` and `/plan?origin=Siliguri&dest=Gangtok&days=4` URLs that hydrate seamlessly on both web and native mobile app launch.
* **Regional Micro-Waypoints (`corridor_waypoints.json`):** Offline-bundled markers for last reliable ATMs (cash-only hill stretches), fuel/EV stations, mobile-signal dead-zone pockets (e.g., Teesta Gorge, Sevoke–Rangpo stretch), and checkpost operating hours.
* **Calm Human Copy:** Zero internal engineering jargon (`Dexie`, `IndexedDB`, `SQLite`, `WAL`, `op_id`, `client_uuid`, `CacheStorage`, `ReportLab`) anywhere in user-facing copy.

---

## 4. V1.5 / V2 -> V3 Visual & Feature Upgrade Matrix

| Feature ID | Capability | V1.5 / V2 State | V3 Rebuilt Flagship Experience |
| :--- | :--- | :--- | :--- |
| **`F01`–`F21`** | Core Planner, 2D/3D Maps, Fair Meetup, Crew, Budget | Monolithic tabs inside 3,100-line `App.jsx` | Modular 5-destination Travel OS with URL routing, Zustand stores, and spring transitions |
| **`F22`** | Regional Constraint Engine | Static strip + drawer buried in tabs | Live animated **Feasibility Gauge** in Trip Studio updating in real time + 1-tap auto-fix |
| **`F23`** | Local-First Offline Sync | Bolt-on sync strip + manual hooks | Repository-first offline architecture (`0ms` cold render), conflict-safe merge, pull-to-sync |
| **`F24`** | Proactive Disruption Engine | Text banner inside Route tab | Visual **Map Cockpit** overlay comparing Primary vs. Bypass polylines + atmospheric fog/rain + human confirm sheet |
| **`F25`** | Offline Map Packs & UPI QR | Basic pack card + modal | Visual map bounding-box pack preview + storage meter + native mobile `upi://` app launcher & haptic feedback |
| **`F26`** | Printable Field Dossier PDF | Direct blind download button | In-app **Dossier Preview**, Solo/Crew section toggles, native save-to-Downloads, crisp A4 print fallback |
| **`F27`** | **NEW: Dead-Zone Capsule** | Not present | Animated 5/5 Readiness Ring + 1-tap **Prepare Trip for Offline** orchestrator |
| **`F28`** | **NEW: Permit & Checkpost Desk** | Basic text warning only | Dedicated ILP/RAP/PAP workflow, Indian/Foreign/Child checklists, Nathula/Dooars closure calendar |
| **`F29`** | **NEW: Syndicate Fare Benchmark** | Generic budget estimate | Transparent Shared Sumo vs. Hatchback vs. SUV fare bands + Rangpo handoff split + 1-tap budget apply |
| **`F30`** | **NEW: Elevation & AMS Guard** | Static elevation strip | Animated SVG altitude curve, `>800m` AMS jump alerts, night temperature estimates, cold-gear sync |
| **`F31`** | **NEW: GPS Breadcrumb & SOS Beacon** | Static SOS button | On-device 50-point GPS trail, nearest checkpost/hospital distance offline, SMS/WhatsApp/Crew SOS payload |
| **`F32`** | **NEW: Collaborative Stop Voting** | Not present | Offline-first Crew Room stop proposals with `In`/`Skip` voting and animated tally bars |
| **`F33`** | **NEW: Offline Hill Utility Kit** | Not present | Bundled Nepali/Bangla/Hindi phrasebook, astronomical Sunrise/Dusk calculator, ATM/Fuel/Dead-zone markers, Battery-Saver Trail Mode |
| **`F34`** | **NEW: Native Mobile App Shell** | Web/PWA only | Capacitor 9 Android APK + iOS wrapper with native GPS, Filesystem PDF, Share Sheet, Network, Haptics, `upi://` intents |

---

## 5. Master 12-Phase, 36-Sub-Phase Execution Plan (Phases 0 to 11)

### PHASE 0 — Repository Hygiene, ADRs & Backend Modularization

#### Sub-Phase 0A: Branching, ADRs & Automated Invariant Guardrails
* **Goal:** Create `v3-rebuild` branch, Architecture Decision Records, and automated audit tooling.
* **Tasks:**
  1. Create `v3-rebuild` from `main` (`v2.6.0`).
  2. Author `docs/ADR-001-local-first-sync.md`, `docs/ADR-002-capacitor-hybrid.md`, `docs/ADR-003-zero-vpa-privacy.md`, and `docs/ADR-004-motion-performance-budget.md`.
  3. Create `scripts/audit_invariants.py` enforcing zero emojis, zero legacy hexes, and zero VPA persistence across `backend/` and `apps/web/`.
* **Skills:** Git workflow, Architecture documentation, Python scripting.
* **Packages/Repos:** Python 3.13 stdlib, Git.
* **Verification Gate:** `python scripts/audit_invariants.py` exits `0`.

#### Sub-Phase 0B: Backend Middleware & Router Extraction
* **Goal:** Refactor `backend/main.py` into clean FastAPI `routers/` and `middleware/` with zero regressions across all 42 routes.
* **Tasks:**
  1. Extract `SecurityHeadersMiddleware`, CORS resolver, and sliding-window rate limiter into `backend/middleware/`.
  2. Split routes into `backend/routers/health.py`, `trips.py`, `routes.py`, `rooms.py`, and `dossier.py`.
  3. Slim `backend/main.py` to a <120-line app assembler.
* **Skills:** FastAPI `APIRouter`, ASGI middleware, Python packaging.
* **Packages/Repos:** `fastapi`, `uvicorn`, `pydantic`, `pytest`.
* **Verification Gate:** All 50 existing V2 tests pass (`pytest backend/tests/ -v`) with 42 routes intact.

#### Sub-Phase 0C: Regional Intelligence & Micro-Waypoint Datasets
* **Goal:** Author verified, deterministic regional JSON datasets powering `F28`, `F29`, `F30`, and `F33`.
* **Tasks:**
  1. Create `backend/data/syndicate_fares.json` (Shared Sumo/Bolero, Hatchback, SUV, peak multipliers, Rangpo WB-to-SK handoff).
  2. Create `backend/data/permit_rules.json` (ILP/RAP/PAP rules for Tsomgo, Nathula, Lachen, Lachung, Gurudongmar, Sandakphu, Dooars).
  3. Create `backend/data/hill_phrasebook.json` (English -> Nepali / Bangla / Hindi phonetic field phrases).
  4. Create `backend/data/corridor_waypoints.json` (last reliable ATMs, fuel stations, known cellular dead-zone pockets, checkpost hours).
  5. Add schema & zero-emoji tests in `backend/tests/test_regional_datasets.py`.
* **Skills:** Regional domain modeling, JSON validation, Pytest.
* **Packages/Repos:** Python stdlib `json`, `pytest`.
* **Verification Gate:** Dataset validation tests pass; zero emojis anywhere.

---

### PHASE 1 — Frontend Monorepo Scaffold & Editorial Design System

#### Sub-Phase 1A: `apps/web` TypeScript + Vite 8 + Tailwind v4 Scaffold
* **Goal:** Initialize strictly typed frontend workspace with chunk budgets, fonts, and safe-area CSS.
* **Tasks:**
  1. Scaffold `apps/web` with Vite 8, React 19, TypeScript (`strict: true`), Tailwind CSS v4, React Router v7, and Zustand.
  2. Configure `Newsreader`, `Manrope`, `IBM Plex Mono`, canonical CSS tokens, and `env(safe-area-inset-*)` utilities in `src/design-system/tokens.css`.
  3. Configure `vite.config.ts` manual chunks isolating `maplibre-gl`, `leaflet`, `motion`, and `dexie`.
* **Skills:** Vite 8, TypeScript, Tailwind CSS v4, Code-splitting.
* **Packages/Repos:** `vite`, `react`, `typescript`, `tailwindcss`, `react-router-dom`, `zustand`, `lucide-react`, `clsx`, `tailwind-merge`.
* **Verification Gate:** `tsc --noEmit` and `npm run build` pass; initial shell chunk `< 120 KB` gzipped.

#### Sub-Phase 1B: Editorial UI Primitives, Skeletons & Error Boundaries
* **Goal:** Build flat editorial primitives and crash-proof boundaries before building screens.
* **Tasks:**
  1. Build `EditorialCard`, `SectionHeader`, `StatusBadge`, `MonoMetric` (`tabular-nums`), and `ActionButton` (`min-h-[44px]`).
  2. Build warm parchment `ShimmerSkeleton` (`#F1ECE1` -> `#FBF9F4`), `EmptyState` (with subtle topographic contour SVG), and `ErrorNotice`.
  3. Build `FeatureErrorBoundary` with 1-tap recovery actions (`Retry`, `Switch to 2D Map`, `Reset Local Cache`).
* **Skills:** Accessible React engineering, ARIA patterns, Error Boundaries.
* **Packages/Repos:** `lucide-react`, `clsx`, `tailwind-merge`.
* **Verification Gate:** Vitest component tests pass for all primitives; zero legacy hexes or emojis.

#### Sub-Phase 1C: Motion Choreography System & Tactile Bottom Sheets
* **Goal:** Establish the unified animation, gesture, and haptic foundation across the entire app.
* **Tasks:**
  1. Wrap app in `<LazyMotion features={domAnimation}>` and `<MotionConfig reducedMotion="user">`.
  2. Build `src/design-system/motion.ts`: editorial spring presets (`GENTLE_SPRING`, `SNAPPY_SPRING`, `EDITORIAL_EASE`), `PageTransition`, `StaggerList`, `AnimatedNumber` (`useSpring`), and `TopographicContourBg`.
  3. Build `TactileBottomSheet.tsx` powered by `vaul` (3 snap detents on mobile, clean side-drawer on desktop, backdrop + `Escape` dismiss).
  4. Build `haptics.ts` safe wrapper (invokes `@capacitor/haptics` on native mobile, no-op on web).
* **Skills:** Motion v15 (`motion/react`), Vaul gestures, GPU animation budgets.
* **Packages/Repos:** `motion`, `vaul`.
* **Verification Gate:** Vitest verifies reduced-motion fallback; 60fps verified with zero layout-thrashing properties.

---

### PHASE 2 — Typed API Layer, App Shell & Interactive Trip Studio (`F01`–`F22`)

#### Sub-Phase 2A: Typed API Client, Zustand Stores & Deep-Linkable URLs
* **Goal:** Build the typed network boundary and URL-synchronized global state.
* **Tasks:**
  1. Create `apps/web/src/api/client.ts` with `AbortController` timeouts, `isOffline` error classification, and full TypeScript interfaces matching `backend/schemas.py`.
  2. Create `useTripStore`, `useConnectivityStore`, `useRoomStore`, and `usePreferencesStore` (Trail Mode, reduced motion, display currency).
  3. Add URL query sync for `/plan?origin=...&dest=...&days=...` and `/crew/:roomCode`.
* **Skills:** TypeScript generics, Fetch API, Zustand, URL state management.
* **Packages/Repos:** `zustand`, `react-router-dom`.
* **Verification Gate:** `tsc --noEmit` and Vitest API timeout/offline tests pass.

#### Sub-Phase 2B: 5-Destination App Shell & Persistent Trip Context Bar
* **Goal:** Deliver the unmistakable V3 Travel OS navigation shell.
* **Tasks:**
  1. Build `AppShell.tsx`: Desktop left rail (`240px`) + Mobile bottom dock (**Plan**, **Live Map**, **Crew**, **Permits**, **Vault**) with shared-element `layoutId` active indicator.
  2. Build `TripContextBar.tsx` showing active corridor, days, travelers, animated **Field Verification Seal**, and **Offline Readiness Pill**.
  3. Wire lazy-loaded React Router v7 routes with `PageTransition`.
* **Skills:** React Router v7, Responsive shell architecture, Shared-element transitions.
* **Packages/Repos:** `react-router-dom`, `motion`.
* **Verification Gate:** Zero horizontal overflow at `360px`, `430px`, and `1440px`; all 5 routes code-split cleanly.

#### Sub-Phase 2C: Interactive Trip Studio & Live Feasibility Gauge (`F22`)
* **Goal:** Transform `F22` into a live, responsive planning studio.
* **Tasks:**
  1. Build `TripStudioPage.tsx`: Regional presets + live Photon geocoding search, INR budget slider with `AnimatedNumber`, departure hour selector, travel month, and traveler profile (`Youth` / `Family` / `Seniors`).
  2. Build `LiveFeasibilityGauge.tsx` wired to `POST /api/routes/plan` and `POST /api/budget/options`, animating smoothly between Verified, Advisory, and Alert states.
  3. Build `ExplainableRuleSheet.tsx` inside `TactileBottomSheet` with plain-English rule reasoning and 1-tap **"Apply Suggested Fix"**.
* **Skills:** Debounced orchestration, Interactive form UX, Deterministic state updates.
* **Packages/Repos:** Backend `/api/budget/options`, `/api/routes/plan`, `/api/itinerary/details`.
* **Verification Gate:** Changing `Youth` -> `Seniors` or winter departure to `15:30` updates gauge live and applies fixes cleanly.

#### Sub-Phase 2D: Day-by-Day Itinerary Timeline & Stop Locking
* **Goal:** Build a scannable, lockable day schedule with transparent INR cost breakdown.
* **Tasks:**
  1. Build `ItineraryTimeline.tsx` with staggered day reveals, morning/afternoon/evening blocks, transit ETAs, and per-day INR totals.
  2. Add 1-tap `locked_days` toggles with haptic tick to protect confirmed days during mid-trip replans.
  3. Add expandable INR cost breakdown drawer (Stay, Transport, Food, Permits/Entry).
* **Skills:** Timeline UI design, Motion staggered reveals.
* **Packages/Repos:** `motion`, `lucide-react`.
* **Verification Gate:** Locking Day 1 and triggering a replan preserves Day 1 stops intact.

---

### PHASE 3 — Regional Intelligence Engines: Fares (`F29`) & Elevation/AMS (`F30`)

#### Sub-Phase 3A: Backend Syndicate Fare & Altitude/AMS Engines
* **Goal:** Implement deterministic regional fare benchmarks and altitude acclimatization analysis.
* **Tasks:**
  1. Create `backend/engines/fare_benchmark_engine.py` reading `syndicate_fares.json` (Shared Sumo/Bolero, Hatchback, SUV, peak multipliers, Rangpo WB-to-SK handoff split).
  2. Create `backend/engines/ams_engine.py` computing day-by-day elevation curves, detecting unsafe `> 800m` sleep-altitude jumps above `2,500m`, and estimating night temperature drops (`-6.5 C` per `1,000m`).
  3. Expose `GET /api/intelligence/fares` and `POST /api/intelligence/altitude-profile` in `backend/routers/intelligence.py`.
  4. Write `backend/tests/test_intelligence_engines.py` (8+ offline tests).
* **Skills:** Python deterministic modeling, FastAPI routing, Pytest.
* **Packages/Repos:** Python stdlib, FastAPI, Pydantic v2.
* **Verification Gate:** `pytest` passes all 8+ new tests with zero network calls.

#### Sub-Phase 3B: Animated Fare Benchmark & Interactive SVG Altitude/AMS Chart
* **Goal:** Surface fare transparency and altitude safety with flagship visual polish.
* **Tasks:**
  1. Build `FareBenchmarkCard.tsx` with `AnimatedNumber` comparisons across Shared / Hatchback / SUV and 1-tap **"Apply to Trip Budget"**.
  2. Build `AltitudeAmsChart.tsx`: Responsive inline SVG elevation curve with Motion `pathLength` draw-on animation, touch/pointer scrubber showing elevation + night temperature, and emerald/muga/vermilion risk bands.
  3. Add 1-tap **"Add Cold-Weather / AMS Gear to Crew Checklist"** when elevation exceeds `3,000m`.
* **Skills:** Interactive SVG visualization, Motion SVG path drawing.
* **Packages/Repos:** `motion`, pure React inline SVG.
* **Verification Gate:** Siliguri -> Lachung -> Gurudongmar animates cleanly on `360px` phone and flags AMS jump accurately.

---

### PHASE 4 — Full-Bleed Live Map Cockpit & Atmospheric 3D Effects (`F24`, `F25`)

#### Sub-Phase 4A: Full-Screen 2D Leaflet & Lazy 3D MapLibre Cockpit
* **Goal:** Give maps the full viewport with crisp floating controls and zero layout thrashing.
* **Tasks:**
  1. Build `LiveCockpitPage.tsx` with full-bleed map canvas (`100dvh` minus nav), floating corridor pill, and 2D/3D toggle.
  2. Lazy-load `MapLibre3DCanvas.tsx` via `React.lazy` inside `FeatureErrorBoundary` (automatic 2D fallback on WebGL loss).
  3. Pair with `TactileBottomSheet` (3 snap detents) without ever resizing or remounting the map DOM node.
* **Skills:** Leaflet, MapLibre GL JS, WebGL lazy loading, Gesture sheets.
* **Packages/Repos:** `leaflet`, `maplibre-gl`, `vaul`.
* **Verification Gate:** Zero map flicker on sheet drag; 3D chunk loads strictly on demand.

#### Sub-Phase 4B: Atmospheric 3D Sky/Fog Lighting & Smooth Camera Sweeps
* **Goal:** Make the 3D Himalayan terrain feel alive and informative.
* **Tasks:**
  1. Configure MapLibre `setSky` and horizon-fog blending driven by time-of-day and weather state (crisp dawn over Kanchenjunga, warm amber `17:00 IST` winter dusk, monsoon mist on heavy rain).
  2. Wire smooth `flyTo` pitch/bearing camera sweeps when switching corridors or selecting viewpoints.
  3. Disable sky/fog/terrain animations automatically when **Battery-Saver Trail Mode** or `prefers-reduced-motion` is active.
* **Skills:** MapLibre GL 3D Terrain & Sky API, Camera choreography.
* **Packages/Repos:** `maplibre-gl`.
* **Verification Gate:** Switching weather/time states updates 3D atmosphere smoothly at 60fps; Trail Mode cleanly switches to lightweight 2D.

#### Sub-Phase 4C: Visual Proactive Weather & Human-Confirmed Bypass Overlay (`F24`)
* **Goal:** Turn proactive landslide/fog/dusk advisories into visual map comparisons with strict human confirmation.
* **Tasks:**
  1. Wire `POST /api/routes/proactive-check` with deduped corridor keys and offline snapshot caching.
  2. Render compact emerald pill when clear; expand editorial advisory card inside `TactileBottomSheet` on triggers.
  3. On **Preview Bypass**, draw both **Primary Corridor (dashed vermilion)** and **Proposed Bypass (solid emerald)** on the map with animated route-flow pulse, `+Xm` buffer, and `+INR` delta.
  4. Apply route change ONLY after explicit **Confirm & Apply** click.
* **Skills:** GeoJSON polyline overlays, Human-in-the-Loop UX.
* **Packages/Repos:** Backend `/api/routes/proactive-check`, `/api/routes/replan`.
* **Verification Gate:** Heavy-rain NH10 simulation previews Kalimpong/Lava bypass visually on map and never auto-mutates.

#### Sub-Phase 4D: Visual Offline Corridor Map Packs & Service Worker (`F25`)
* **Goal:** Upgrade offline map packs with visual bounding-box coverage and persistent SW tile caching.
* **Tasks:**
  1. Build typed `apps/web/src/sync/corridorPackManager.ts` (`pothik-corridor-tiles-v1`, `MAX_TILES_PER_PACK = 160`, zoom `10..12`, concurrency `4`, `AbortSignal` cancel, shared-tile-safe deletion).
  2. Draw the pack's bounding-box rectangle on the 2D map during preview so travelers see exact offline coverage.
  3. Configure `apps/web/public/sw.js` with `PRESERVED_CACHES` whitelist and `GET`-only Cache-First tile serving for OpenStreetMap and OpenTopoMap hosts.
* **Skills:** Service Workers, Cache Storage API, Slippy Map `z/x/y` math.
* **Packages/Repos:** Browser Cache API, Dexie v4.
* **Verification Gate:** Download Siliguri–Darjeeling pack, go offline in DevTools, reload, and pan/zoom cached tiles cleanly.

---

### PHASE 5 — Local-First Sync Engine, Crew Hub & Zero-Storage UPI (`F23`, `F25`, `F32`)

#### Sub-Phase 5A: Typed Dexie v4 Store & Idempotent Sync Engine (`F23`)
* **Goal:** Build a strictly typed, Safari/iOS/Android-safe offline sync engine.
* **Tasks:**
  1. Build `apps/web/src/sync/offlineStore.ts` (`pothik_offline_v3` Dexie DB with `tripState`, `pendingOps`, `cachedRooms`, `corridorPacks`, `breadcrumbs` tables and in-memory fallback).
  2. Build `apps/web/src/sync/syncEngine.ts` handling `online`, `visibilitychange`, Capacitor `Network`, manual **Sync Now**, local `EXPENSE_ADD`+`EXPENSE_DELETE` cancellation, `4xx` vs network-error separation, and WS `client_id` echo suppression.
  3. Build `OfflineSyncStrip.tsx` (hidden when online & synced; calm parchment/Muga strip with mono queue count + `Sync Now` when offline/pending).
* **Skills:** Dexie v4, IndexedDB, Idempotent sync queues, WebSockets.
* **Packages/Repos:** `dexie` (`^4.4.7`), backend `POST /api/rooms/{room_code}/sync-ops`.
* **Verification Gate:** Vitest verifies 5-op replay idempotency, add+delete cancellation, and zero-echo WS handling.

#### Sub-Phase 5B: Crew Hub, Collaborative Stop Voting (`F32`) & Offline Ledger
* **Goal:** Deliver a unified offline-first group workspace replacing WhatsApp planning threads.
* **Tasks:**
  1. **Backend:** Extend `room_ops` with `STOP_VOTE` op type (`{ stop_id, label, voter, vote: "in" | "skip" }`) using field-level merge + pytest coverage.
  2. **Frontend:** Build `CrewHubPage.tsx` with `layoutId` segmented tabs:
     * **Roster & Invite:** Room code, deep-link invite URL, local offline join QR.
     * **Checklist:** Swipe-to-check field-merged permit/packing checklist working 100% offline.
     * **Stop Voting (`F32`):** Propose stops/cafes/detours and vote `In`/`Skip` offline with animated tally bars.
     * **Expense Ledger & Splits:** Optimistic INR add/delete (`client_uuid`), `Saved locally` pills, and animated balance settlement bars.
* **Skills:** Optimistic UI updates, Field-level conflict merging, Mobile gesture UX.
* **Packages/Repos:** `dexie`, `motion`, `qrcode-svg`.
* **Verification Gate:** Two offline clients edit checklist, vote on stops, and log expenses; reconnect merges all changes cleanly.

#### Sub-Phase 5C: Zero-Storage Client-Only UPI Settlement QR & Deep-Link (`F25`)
* **Goal:** Enable instant, private peer-to-peer INR settlements with zero VPA storage.
* **Tasks:**
  1. Build `apps/web/src/utils/upiQr.ts`: Strict VPA validation, canonical `upi://pay?pa=...&pn=...&am=X.XX&cu=INR&tn=...` builder (strips `@` from notes), and offline SVG data-URI generation.
  2. Build `UpiSettleSheet.tsx` inside `TactileBottomSheet`: Transient `useState` VPA input (`autoComplete="off"`, wiped on close/transfer switch), `#FFFFFF` QR quiet-zone plate (`224x224px`), **Open UPI App** deep-link, and **Copy UPI Link** with haptic confirmation.
  3. Add automated privacy test ensuring zero `localStorage`, `sessionStorage`, `indexedDB`, or remote QR URLs exist in UPI files.
* **Skills:** NPCI UPI URI spec, Privacy-by-Design, Client-side SVG rendering.
* **Packages/Repos:** `qrcode-svg`, `vaul`.
* **Verification Gate:** Vitest verifies `upi://pay` output, 2-decimal `INR` amount, VPA-stripped note, offline SVG, and zero-storage audit.

---

### PHASE 6 — Permit Desk, Offline Vault & Printable Dossier (`F26`, `F27`, `F28`)

#### Sub-Phase 6A: Interactive Permit & Checkpost Desk (`F28`)
* **Goal:** Provide a region-accurate permit workflow for Sikkim and protected North Bengal corridors.
* **Tasks:**
  1. **Backend:** Expose `GET /api/intelligence/permits?destination=...&nationality=...&travel_month=...` backed by `permit_rules.json` + pytest coverage.
  2. **Frontend:** Build `PermitDeskPage.tsx` with traveler-type selector (`Indian National` / `Foreign National` / `Child < 18`), interactive document checklist (flagging Aadhaar-alone restrictions for Nathula/North Sikkim), submission lead-time countdown (`24h–48h`), Nathula Mon/Tue & Dooars monsoon closure calendar, and Rangpo/Melli vehicle handoff guide.
* **Skills:** Conditional form UX, Regional compliance modeling.
* **Packages/Repos:** `backend/data/permit_rules.json`.
* **Verification Gate:** Selecting `Nathula` on Monday or `Foreign National` dynamically updates eligibility and document requirements.

#### Sub-Phase 6B: One-Tap "Dead-Zone Capsule" Readiness Ring (`F27`)
* **Goal:** Give travelers a single pre-departure verification hub before leaving Siliguri/NJP/Bagdogra.
* **Tasks:**
  1. Build `OfflineVaultPage.tsx` with an animated SVG **5/5 Dead-Zone Capsule Readiness Ring**:
     1. Trip Plan & Constraints Cached
     2. Corridor Map Pack Saved
     3. Crew Room Snapshot Synced
     4. Field Dossier PDF Downloaded
     5. Regional Emergency Contacts Ready
  2. Wire one-tap **Prepare Trip for Offline** orchestrator executing all 5 steps with live step-by-step progress, turning the global Trip Context Pill emerald (`100% Dead-Zone Ready`).
* **Skills:** Multi-step async orchestration, Animated SVG progress rings.
* **Packages/Repos:** `offlineStore.ts`, `corridorPackManager.ts`, `syncEngine.ts`, `motion`.
* **Verification Gate:** Tapping **Prepare Trip for Offline** brings readiness to `5/5` and survives full Airplane Mode reload.

#### Sub-Phase 6C: Live Field Dossier Preview, Export & Print Fallback (`F26`)
* **Goal:** Make the A4 Field Dossier PDF effortless to customize, preview, download, and print offline.
* **Tasks:**
  1. Build `DossierPreviewCard.tsx` inside `OfflineVaultPage.tsx` with section toggles (Crew Ledger on/off for solo vs. group trips).
  2. Wire `POST /api/dossier/export` -> Blob download on web / native Filesystem save on Capacitor mobile.
  3. Verify `@media print` A4 stylesheet provides a crisp offline **Print Screen** fallback when disconnected.
* **Skills:** Binary Blob handling, Print CSS (`@media print`), ReportLab integration.
* **Packages/Repos:** Existing backend `POST /api/dossier/export`.
* **Verification Gate:** Online export downloads valid A4 PDF (`%PDF-`); offline mode exposes clean A4 **Print Screen** fallback.

---

### PHASE 7 — Dead-Zone Safety Beacon & Offline Hill Utilities (`F31`, `F33`)

#### Sub-Phase 7A: GPS Breadcrumb Trail & Offline SOS Beacon (`F31`)
* **Goal:** Equip travelers with a privacy-first local GPS trail and instant dead-zone SOS dispatch.
* **Tasks:**
  1. Build opt-in local GPS breadcrumb recorder storing the last 50 coordinates in Dexie `breadcrumbs` table (strictly on-device unless user triggers SOS).
  2. Display nearest regional highway checkpost/hospital distance offline alongside the static emergency directory (`112`, `108`, SDMA, Sikkim/WB Tourist Police, STNM Hospital, NH10 helpline).
  3. Build 1-tap SOS payload builder generating a compact plain-text message (`Lat, Lng, Elevation, Timestamp, Corridor, Note`) for `sms:` / WhatsApp / queued `SOS_OFFLINE_PING` with warning haptic pulse.
* **Skills:** Geolocation API, Haversine distance math, Emergency UX.
* **Packages/Repos:** Dexie v4, Browser Geolocation / Capacitor Geolocation.
* **Verification Gate:** In Airplane Mode, SOS generates accurate coordinate text and queues `SOS_OFFLINE_PING` cleanly.

#### Sub-Phase 7B: Offline Phrasebook, Sunrise/Dusk Calculator & Micro-Waypoints (`F33`)
* **Goal:** Deliver high-utility, zero-internet mountain companion tools.
* **Tasks:**
  1. **Offline Phrasebook:** Bundle `hill_phrasebook.json` into `apps/web` with instant category filter (Cab, Stay, Food, Road, Medical) and English -> Nepali / Bangla / Hindi phonetic cards.
  2. **Sunrise & Golden-Window Calculator:** Pure TypeScript astronomical solar math (zero API calls) computing exact dawn, sunrise, golden hour, and dusk cutoffs for Tiger Hill, Tashi Viewpoint, Sandakphu, and Pelling.
  3. **Corridor Micro-Waypoints:** Offline-bundled filterable list/overlay of last reliable ATMs, fuel stations, and cellular dead-zone pockets from `corridor_waypoints.json`.
  4. **Battery-Saver Trail Mode:** 1-tap toggle pausing 3D WebGL, disabling motion choreography, and switching to high-contrast cached 2D tiles.
* **Skills:** Solar position math, Offline search UX, High-contrast accessibility.
* **Packages/Repos:** Pure TypeScript (zero external APIs).
* **Verification Gate:** Vitest verifies solar math accuracy within `+/- 2 mins` for Darjeeling/Gangtok; Phrasebook, Waypoints, and Trail Mode work 100% offline.

---

### PHASE 8 — Embedded Native Mobile App Packaging (`F34`)

#### Sub-Phase 8A: Capacitor 9 Project Setup & Native Bridge
* **Goal:** Wrap `apps/web/dist` into a native Android (and iOS) app shell with clean browser fallbacks.
* **Tasks:**
  1. Initialize Capacitor 9 in `apps/mobile` (`capacitor.config.ts` pointing `webDir` to `../web/dist`).
  2. Install official plugins: `@capacitor/network`, `@capacitor/geolocation`, `@capacitor/filesystem`, `@capacitor/share`, `@capacitor/app-launcher`, `@capacitor/haptics`, `@capacitor/status-bar`, `@capacitor/app`.
  3. Build `apps/web/src/sync/nativeBridge.ts` routing PDF saves, UPI deep-links, network events, haptics, and GPS through native plugins when `Capacitor.isNativePlatform()` is true, and browser APIs on web.
* **Skills:** Capacitor 9, Android Studio / Gradle, Hybrid bridge architecture.
* **Packages/Repos:** `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, official Capacitor plugins.
* **Verification Gate:** `npx cap sync android` succeeds cleanly; debug APK installs and boots on Android emulator/device.

#### Sub-Phase 8B: Android Manifest, Adaptive Icons, Splash & Hardware Back Nav
* **Goal:** Polish the native mobile shell to flagship app quality.
* **Tasks:**
  1. Generate adaptive Android icons and `#FBF9F4` Sandalwood splash screen via `@capacitor/assets`.
  2. Add `<queries><intent><action android:name="android.intent.action.VIEW" /><data android:scheme="upi" /></intent></queries>` in `AndroidManifest.xml` so Android 11+ resolves installed UPI apps reliably.
  3. Wire `@capacitor/app` hardware back button listener to close open `TactileBottomSheet` / `ModalDialog` before popping route history.
* **Skills:** Android Manifest configuration, Mobile UX polish.
* **Packages/Repos:** `@capacitor/assets`, `@capacitor/app`.
* **Verification Gate:** Hardware back button closes sheets cleanly; UPI button launches GPay/PhonePe/Paytm; Field Dossier PDF saves to phone Downloads.

#### Sub-Phase 8C: Signed APK Build & Release Distribution
* **Goal:** Establish a repeatable signed Android APK build workflow for direct distribution.
* **Tasks:**
  1. Configure Gradle release signing via environment variables (never committing keystores to Git).
  2. Document `gradlew assembleRelease` steps in `docs/MOBILE_RELEASE.md`.
  3. Smoke-test the release APK against the live Render API and in full Airplane Mode.
* **Skills:** Android Gradle signing, Release engineering.
* **Packages/Repos:** JDK 17+, Android SDK / Gradle.
* **Verification Gate:** Signed release APK installs cleanly on a physical Android phone and passes offline Airplane Mode verification.

---

### PHASE 9 — Full Automated Test Pyramid & CI/CD Pipeline

#### Sub-Phase 9A: Backend & Frontend Unit Test Expansion
* **Goal:** Lock every deterministic engine and offline utility behind fast automated tests.
* **Tasks:**
  1. Expand backend `pytest` suite to `65+` offline tests (`F22`–`F32`, security headers, CORS, rate limits, WAL mode, zero-VPA DB audit).
  2. Expand frontend `vitest` suite covering `offlineStore`, `syncEngine`, `upiQr`, `corridorPackManager`, solar calculator, and `FeatureErrorBoundary`.
* **Skills:** Pytest, Vitest, Testing Library.
* **Packages/Repos:** `pytest`, `vitest`, `@testing-library/react`.
* **Verification Gate:** All backend and frontend unit suites pass 100% offline.

#### Sub-Phase 9B: Playwright Mobile & Offline E2E Smoke Suite
* **Goal:** Automate real browser verification at `360px` mobile viewports and offline network states.
* **Tasks:**
  1. Add Playwright tests verifying `360px` zero-overflow across all 5 routes, human-confirmed bypass preview, offline expense logging + reload persistence, and UPI modal zero-storage check.
* **Skills:** Playwright E2E automation, Network emulation.
* **Packages/Repos:** `@playwright/test`.
* **Verification Gate:** Playwright suite passes headlessly against production Vite preview.

#### Sub-Phase 9C: GitHub Actions CI/CD Workflow
* **Goal:** Enforce automated quality gates on every commit and pull request.
* **Tasks:**
  1. Create `.github/workflows/ci.yml` running `pytest`, `tsc --noEmit`, `vitest run`, `vite build`, and `scripts/audit_invariants.py`.
* **Skills:** GitHub Actions CI/CD.
* **Packages/Repos:** GitHub Actions.
* **Verification Gate:** CI pipeline passes green on `v3-rebuild`.

---

### PHASE 10 — Performance Budgets, Lighthouse & Security Hardening

#### Sub-Phase 10A: Bundle Splitting & 3G Mountain Network Performance
* **Goal:** Ensure fast cold boot on weak hill cellular connections.
* **Tasks:**
  1. Audit Vite chunks: enforce initial route JS `< 350 KB` minified (`< 120 KB` gzipped) and lazy-loaded 3D MapLibre chunk.
  2. Run Lighthouse audit targeting Performance `>= 90`, Accessibility `>= 95`, Best Practices `>= 95`, and PWA Installable.
* **Skills:** Web performance engineering, Lighthouse auditing.
* **Packages/Repos:** Chrome DevTools Lighthouse, Vite Rollup analyzer.
* **Verification Gate:** Performance, Accessibility, and PWA targets met.

#### Sub-Phase 10B: Hybrid CORS, Security Headers & `/api/health` v3.0.0
* **Goal:** Harden Render backend for both Vercel Web and Capacitor Native origins.
* **Tasks:**
  1. Update Render `ALLOWED_ORIGINS` to include production Vercel URL plus Capacitor origins (`https://localhost`, `capacitor://localhost`).
  2. Bump `/api/health` to `"version": "3.0.0"` with full feature flags (`F22`–`F34`) and WAL verification.
* **Skills:** Hybrid CORS security, FastAPI hardening.
* **Packages/Repos:** FastAPI, Render environment config.
* **Verification Gate:** `/api/health` returns `3.0.0`, `wal`, and all 4 security headers; preflight passes for Vercel and Capacitor origins.

---

### PHASE 11 — Production Cutover & `v3.0.0` Release

#### Sub-Phase 11A: Vercel & Render Production Configuration
* **Goal:** Align deployment configs cleanly with the new `apps/web` + modular `backend/` layout.
* **Tasks:**
  1. Configure `vercel.json` with SPA rewrites (`/plan`, `/live`, `/crew/*`, `/permits`, `/vault`) and `apps/web` build root.
  2. Verify `render.yaml` / Render start command (`uvicorn main:app --host 0.0.0.0 --port $PORT`).
* **Skills:** Vercel & Render DevOps.
* **Packages/Repos:** Vercel, Render.
* **Verification Gate:** Preview deployments on Vercel and Render pass live `/api/health` and SPA reload checks.

#### Sub-Phase 11B: `v3.0.0` Merge, Tag & GitHub Release (APK + Web)
* **Goal:** Ship Pothik V3 cleanly to production.
* **Tasks:**
  1. Merge `v3-rebuild` into `main`, tag `v3.0.0`, and push `origin main --tags`.
  2. Publish GitHub Release `v3.0.0` with the signed Android APK attached and release notes.
  3. Execute final live smoke test on desktop web, mobile web, and physical Android APK (online + Airplane Mode).
* **Skills:** Release management, Production QA.
* **Packages/Repos:** Git, GitHub Releases.
* **Verification Gate:** Live Vercel URL serves V3 Travel OS cleanly; Render `/api/health` reports `3.0.0` + `wal`; Android APK operates smoothly online and offline.

---

## 6. Master Skills & Tooling Matrix

| Domain | Core Skills Required | Tools / Packages (100% Zero-Cost) |
| :--- | :--- | :--- |
| **Backend & Regional Intelligence** | Python 3.13, FastAPI `APIRouter`, Pydantic v2, SQLite WAL, ReportLab PDF, Deterministic Rule Engines | `fastapi`, `uvicorn`, `pydantic`, `reportlab`, `pytest`, `httpx` |
| **Frontend & Motion Craft** | React 19, TypeScript (strict), Vite 8, React Router v7, Zustand, Tailwind CSS v4, Motion v15, Vaul | `react`, `typescript`, `vite`, `tailwindcss`, `zustand`, `motion`, `vaul`, `lucide-react` |
| **Offline-First & Sync** | IndexedDB, Dexie v4, Service Workers, Cache Storage API, Idempotent Op-Logs, WebSockets | `dexie`, Custom `sw.js`, `qrcode-svg` |
| **Geospatial & 3D Atmosphere** | Slippy Map `z/x/y` tile math, GeoJSON polylines, 2D Leaflet, 3D MapLibre GL Sky/Fog/Terrain | `leaflet`, `maplibre-gl`, OpenStreetMap, OpenTopoMap, OSRM, Photon |
| **Embedded Mobile App** | Capacitor 9, Android Gradle, Native Permissions, Deep-Linking (`upi://`), Haptics, Hardware Back Nav | `@capacitor/core`, `@capacitor/android`, `@capacitor/network`, `@capacitor/filesystem`, `@capacitor/geolocation`, `@capacitor/share`, `@capacitor/app-launcher`, `@capacitor/haptics` |
| **QA, Security & DevOps** | Pytest, Vitest, Playwright, Lighthouse, CORS/Security Headers, Rate Limiting, GitHub Actions | `pytest`, `vitest`, `@playwright/test`, Vercel, Render, GitHub Actions |

---

## 7. Industry-Standard Definition of Done (Every Sub-Phase)

No sub-phase is marked complete until all 6 checks pass:
1. **Type & Build Clean:** `tsc --noEmit` and `npm run build` succeed with zero errors.
2. **Automated Tests Green:** Full `pytest backend/tests/ -v` and `vitest run` pass 100% offline.
3. **Design, Motion & Copy Audit:** Zero emojis, zero legacy hexes, zero developer telemetry strings in UI, canonical typography, `44px+` touch targets, and GPU-only animations with reduced-motion fallback.
4. **Privacy Audit:** Zero UPI VPA storage in browser storage, IndexedDB, SQLite, API logs, or PDFs.
5. **Mobile Viewport & Map Check:** Verified at `360px`–`430px` width with zero horizontal overflow, safe-area inset compliance, and zero map container layout thrashing.
6. **Clean Git Checkpoint:** Scoped commit pushed to `v3-rebuild` with a concise engineering log entry.