# Pothik — Adaptive Hill & Local Travel Companion | Project Specification (V3 Travel OS)

**Team:** CHRONEMICS'
**Release Lineage:** Vibe Code 1.0 -> V1.5 Production -> V2.6.0 Verified Baseline -> V3 Travel OS Rebuild
**GitHub Repo:** https://github.com/bratinbardhan/Pothik.git
**Live Web Deployment:** https://pothik-planner.vercel.app
**Mobile Distribution:** Embedded Native Android APK & iOS Shell (Capacitor 9)
**Theme:** Smart Local Travel Planner (Project Theme 03)
**Regional Focus:** Northern West Bengal, Dooars, and Sikkim (Siliguri, Bagdogra, NJP, Darjeeling, Kurseong, Mirik, Kalimpong, Lava/Rishyap, Lataguri/Dooars, Gangtok, Pelling, Namchi, Lachung, Lachen, Nathula, Sandakphu)

---

## 1. Problem Context & Structural Market Gaps Solved

Global travel platforms optimize for pre-trip booking commissions and assume uninterrupted 5G, static single-path highways, fixed traveler counts, and pure LLM prose. Grounded in regional Himalayan field realities and the 11-chapter travel ecosystem research (`Research Works/travel_ecosystem_research_context.md`), Pothik V3 solves six structural gaps:

1. **Discovery vs. Execution Gap & Terrain Volatility:** AI generates glossy itineraries that collapse mid-trip during NH-10/NH-110 monsoon landslides, dense Kurseong/Darjeeling fog, or steep-grade restrictions requiring vetted hill bypasses and human-confirmed Plan B replanning.
2. **Infrastructure Asymmetry & Dead-Zone Abandonment (Phase 5):** Cloud-only maps, chats, and expense trackers freeze in Teesta Valley, Sevoke–Rangpo, and North Sikkim cellular dead zones. Travelers need a local-first OS that boots, pans cached maps, verifies permits, logs expenses, and queues SOS pings with zero signal.
3. **LLM Hallucination on Mountain Physics:** Generic LLMs invent unrealistic 2-hour hill drives, ignore winter `17:00 IST` dusk cutoffs, miss Nathula Monday/Tuesday closures, and ignore Acute Mountain Sickness (AMS) elevation jumps. Every safety rule, ETA, and fare must be deterministically verified in Python before reaching the UI.
4. **Mid-Trip Group Chaos & Multi-Origin Coordination:** Real group trips shift constantly—friends join or drop out, stays extend, or weather turns—requiring live fixed-vs-variable per-head recalculation, offline stop voting, and a road-time Fair Meet-Up solver without rebuilding plans from scratch.
5. **Local Micro-Logistics, Compliance & Fare Opacity:** State taxi union boundaries (`WB` vs. `SK` handoffs at Rangpo/Melli), Sikkim ILP/RAP/PAP permit lead times and non-Aadhaar ID requirements, opaque shared/reserved cab quotes, weak-UPI cash stretches, and scarcity of mapped clean washrooms, fuel stations, and ATMs.
6. **Post-Trip Settlement Friction & Web-to-Phone Disconnect (Phase 6):** Incumbent expense splitters paywall daily entries or require account walls, while planning happens on desktop and execution (GPS SOS, offline maps, PDF passes, UPI payments) happens on phones in moving cabs.

---

## 2. 100% Free-Tier & Zero-Cost Technology Stack (V3 Pinned)

Strict zero-API-spend commitment across web, backend, and native mobile:

* **Backend (`backend/`):** Python 3.13, FastAPI (modular `APIRouter` structure), Uvicorn, Pydantic v2, SQLite in WAL mode (`backend/pothik.db`), FastAPI WebSockets (`/ws/rooms/{room_code}`), ReportLab (`field_dossier_engine.py`, `pdf_engine.py`), `SecurityHeadersMiddleware`, per-IP sliding-window rate guard, and hybrid CORS (`ALLOWED_ORIGINS`).
* **Frontend (`apps/web/`):** React 19, TypeScript (`strict: true`), Vite 8 (`8.4.x`), Tailwind CSS v4, React Router v7, Zustand, Motion for React v15 (`motion/react` `15.0.x` + `LazyMotion`), Vaul (velocity-aware 3-detent bottom sheets), Lucide React (`1.75px` stroke icons, zero emojis), Dexie v4 (`4.4.x` IndexedDB), `qrcode-svg`, `@floating-ui/dom`.
* **Embedded Native Mobile (`apps/mobile/`):** Capacitor 9 (`@capacitor/core` `9.2.x`, `@capacitor/android`, `@capacitor/ios`, `@capacitor/network`, `@capacitor/geolocation`, `@capacitor/filesystem`, `@capacitor/share`, `@capacitor/app-launcher`, `@capacitor/haptics`, `@capacitor/status-bar`, `@capacitor/app`, `@capacitor/assets`).
* **Interactive Maps & 3D Atmosphere:** Leaflet + `react-leaflet` (2D Street + 2D OpenTopoMap tiles with isolated `L.layerGroup` layers), MapLibre GL JS v6 (`6.23.x`, WebGL2 Terrarium DEM 3D terrain + dynamic `setSky` and horizon-fog lighting wrapped inside `FeatureErrorBoundary` with 1-tap 2D fallback), Three.js (disposed 3D ridge/summit visuals).
* **LLM, Live Geospatial & Weather:** Google AI Studio Gemini Free Tier (structured JSON vibe intake ONLY, with deterministic Python fallback), TTL-cached Photon geocoding (India/NER bias), OSRM Directions & Table APIs, 3-mirror Overpass API failover (90s cooldown), Open-Meteo (free, no key), verified local JSON ground truth (`north_bengal_seed.json`, `regional_constraints.json`, `syndicate_fares.json`, `permit_rules.json`, `hill_phrasebook.json`, `corridor_waypoints.json`).
* **PWA & Hosting:** Custom Service Worker (`sw.js` preserving `pothik-corridor-tiles-v1`), Web App Manifest (`manifest.webmanifest`), Vercel (Web + PWA), Render (FastAPI Backend), and GitHub Releases (Signed Android APK).

---

## 3. Flagship UI/UX, Motion & Accessibility Specification

### 3.1 Canonical 60-30-10 Non-Glare Editorial Palette
* **60% Primary Canvas:** Soft Sandalwood Cream `#FBF9F4` (Print ground: `#FFFFFF`)
* **30% Secondary Surface:** Warm Parchment `#F1ECE1` with `1px` hairline borders (`rgba(19, 38, 37, 0.12)`)
* **Primary Ink:** Deep Pine Slate `#132625` | **Muted Metadata Ink:** `#3B5250`
* **10% Semantic Accents (Strict Purpose Only):**
  * **Forest Emerald (`#1B5E3F`):** Verified safety seals, online/synced state, primary actions, dead-zone ready.
  * **Muga Silk Gold (`#C97A1B` / `#9A5B10`):** Weather/timing advisories, offline queued badges, permit lead-time notices.
  * **Himalayan Vermilion (`#B83227`):** Hard safety violations, landslide closures, dusk breaches, and SOS strictly.
* **Forbidden Legacy Hexes (NEVER USE):** `#FDFBF7`, `#2A4356`, `#D48822`, `#2E6F40`, `#C0392B`.

### 3.2 Typography, App Shell & Mobile Ergonomics
* **Typography:** `Newsreader` (editorial serif display headings), `Manrope` (high-legibility UI body in outdoor mountain glare), `IBM Plex Mono` with `font-variant-numeric: tabular-nums` (all INR figures, ETAs, coordinates, altitudes, timestamps).
* **5-Destination Travel OS Shell:** Replaces legacy monolithic tabs with five focused URL routes—**`/plan` (Trip Studio)**, **`/live` (Full-Bleed 2D/3D Map Cockpit)**, **`/crew/:roomCode` (Crew Hub)**, **`/permits` (Permit & Checkpost Desk)**, and **`/vault` (Offline Vault & Hill Utilities)**—anchored by a persistent **Trip Context Bar** (active corridor, days, travelers, Field Verification Seal, Offline Readiness Pill).
* **Responsive & Safe-Area Ergonomics:** `240px` left rail on desktop (`>= 1024px`); native-feeling bottom dock + draggable bottom sheets on mobile (`360px`–`430px`) with zero horizontal overflow (`overflow-x-clip`), `min-h-[44px]` touch targets, and `env(safe-area-inset-*)` notch/gesture-bar padding.

### 3.3 Motion Choreography & Atmospheric Visual Effects
* **Screen & Layout Transitions (`motion/react` + `LazyMotion`):** Directional `AnimatePresence mode="wait"` route glides (`8px`, `220ms`, editorial ease `[0.22, 1, 0.36, 1]`), shared-element `layoutId` tab and segmented-control pills, staggered editorial list reveals (`40ms` stagger, `240ms` cap), and spring-physics number rollups (`useSpring`) for INR totals, balances, feasibility scores, and ETA deltas.
* **SVG & Telemetry Motion:** Animated `pathLength` stroke-drawing on the Elevation & AMS Altitude Profile (`F30`) with interactive touch scrubber, animated radial progress ring on the 5/5 Dead-Zone Capsule (`F27`), and subtle animated topographic contour lines on empty states.
* **Tactile Mobile Gestures & Haptics (`vaul` + `@capacitor/haptics`):** Velocity-aware 3-detent snap bottom sheets (`25%` peek, `55%` mid, `90%` full) over the live map, swipe-to-check packing rows, pull-to-sync spring feedback, and native mobile haptics (`ImpactStyle.Light` on toggles, `NotificationType.Success` on sync/pack completion, `NotificationType.Warning` on dusk breach/SOS).
* **3D Atmospheric Map Effects (`maplibre-gl` v6):** Dynamic `setSky` and horizon-fog blending driven by time-of-day and weather (crisp dawn over Kanchenjunga, warm amber `17:00 IST` winter dusk, monsoon mist on landslide alerts), smooth `flyTo` pitch/bearing camera sweeps, and animated route-flow pulses separating Primary NH10 (dashed vermilion) from Proposed Bypass (solid emerald).
* **Micro-Interactions, Stability & Accessibility:** Warm parchment shimmer skeletons (`#F1ECE1` -> `#FBF9F4`), GPU-composited properties ONLY (`transform`, `opacity`, `clip-path`), **strict map-isolation rule** (never wrap Leaflet/MapLibre canvases in Motion `layout` containers), automatic static fallback under `prefers-reduced-motion: reduce` or **Battery-Saver Trail Mode**, and per-feature `FeatureErrorBoundary` with 1-tap 2D Map / Cache Recovery actions.
* **Zero Emojis & Calm Human Copy:** Strictly zero emojis across code, UI, PDFs, commits, and docs (`lucide-react` icons only). Never expose internal engineering jargon (`Dexie`, `IndexedDB`, `SQLite`, `WAL`, `op_id`, `client_uuid`, `CacheStorage`, `ReportLab`) in user-facing UI strings.
* **Preferences (`usePreferencesStore`):** Display currency switcher (SQLite & FastAPI remain strictly INR-canonical via `formatMoney()`), elderly accessibility scaling, `highContrast`, `reduceMotion`, guarded `speechSynthesis` narration, and Battery-Saver Trail Mode.

---

## 4. Complete Feature Catalog (`F00`–`F34`)

### Part A: Core Baseline Features (`F00`–`F21` — Built in V1.5, Rebuilt Modularly in V3)

#### Foundational & Platform Layer
* **F00. Grounded Geospatial, Live Geo & 2D/3D Mapping Engine:** All coordinates, polylines, distances, elevation gains, and ETAs come from live Photon/OSRM/Overpass APIs and verified seed records (`geo_live_engine.py`)—never LLM guesses. Supports 2D Street, 2D Topo, and lazy WebGL2 3D MapLibre terrain with Error Boundary 2D fallback.
* **Platform Shell Extensions:** Trail Pass authentication (`auth_engine.py`, stdlib `pbkdf2_hmac`, SQLite sessions), installable PWA (`sw.js`, `manifest.webmanifest`), deep-linkable URLs (`/plan?...`, `/crew/:roomCode`), editorial trust/legal/help pages, and resilient error/status boundaries.

#### Discovery & Planning (`/plan` — Trip Studio)
* **F01. Layman "Vibe Prompt" Intake:** Plain-language input parsed via Gemini free tier into editable trip constraints with deterministic Python fallback (`planner_engine.py`).
* **F02. Strict Budget-Ceiling 3-Tier Generator:** Enforces hard INR ceilings across 3 adaptive tiers with honest shortfall recovery, age-appropriate pacing (`Youth`, `Family`, `Seniors`, `Mixed`), and diet filtering.
* **F03. Hyper-Local North Bengal, Dooars & Sikkim Catalog:** Destination-locked stays, elevation profiles, seasonality, rush windows, and local transport rules across 10+ regional hubs.
* **F21. Hot Picks & Nearby Travel Pulse:** SQLite-backed (`plan_selections`) regional ranking with origin-proximity and rush-window scoring plus one-click Plan This Spot sync (`trending_engine.py`).

#### Group Coordination & Budgeting (`/crew/:roomCode` — Crew Hub + Utilities)
* **F04. Friend Group Roster & Live Budget Engine:** Multi-phone synced trip room separating shared fixed costs (cab/rooms) from per-person variable costs (meals/tickets) with automatic vehicle-tier thresholds (`budget_engine.py`).
* **F05. Guided Mid-Trip Live Re-Planner:** Locks confirmed days (`locked_days`) and regenerates remaining days, corridors, departure windows, and per-person budgets when headcount, weather, or pace shifts (`route_engine.py`).
* **F06. Multi-Origin Road-Time "Fair Meet-Up" Solver:** Centroid-filtered OSRM Table solver ranking fair hangout cafes or optimal Trip Rally Hubs with per-friend road travel times (`collab_safety_engine.py`).
* **F07. Quick Expense Split & Settle Tracker:** SQLite-persisted (`expenses`) group ledger synced over WebSockets and offline op-logs with greedy minimum peer-to-peer INR settlement math.

#### Resilient Hill Routing & En-Route Logistics (`/live` — Live Map Cockpit)
* **F08. Primary + 2 Vetted Alternate Hill Routes:** Road-snapped primary corridor plus 2 vetted hill-bypass backups per route (NH10, Rohini, NH110, Pankhabari, Peshok Tea Ridge, Kalimpong–Pedong–Reshi, Gorubathan–Lava) with extra time, slope/clearance notes, and risk tags.
* **F09. One-Click "Landslide / Route Blocked" Reroute:** Optimistically switches active polylines, recalculates ETAs, and swaps en-route stops when primary roads close.
* **F10. En-Route "Spots Between Destinations":** Pins viewpoints, tea estates, bridges, monasteries, and snack stops along whichever corridor is active.
* **F11. Unified Single-Day & Multi-Day Timeline:** Combines route, sightseeing order, optimal travel hours, lockable days, and Low/Moderate/Peak rush badges.
* **F12. Budget & Diet-Matched Stays and Dining:** Filters destination-locked stays and eateries by budget and diet (`Veg`, `Non-Veg`, `Regional`) with a `Stay + Dine Combo` badge.
* **F13. Local Rider & Cab Directory:** Lists Shared Sumo stands, scheduled SUVs, reserved cabs, and bike rentals with indicative INR fare bands (expanded in `F29`).
* **F14. State Taxi Union (`WB`/`SK`) Handoff Alerts:** Flags West Bengal–Sikkim border crossings (Rangpo, Melli) where local commercial vehicle handoffs are mandatory.
* **F15. Buffer-Protected Return Alerts:** Adds hill-congestion safety margins for itineraries returning to NJP Railway Station or Bagdogra Airport (IXB).

#### Readiness, Weather, Safety & Explainability (`/vault` & Global)
* **F16. Live Weather, Elevation & Packing Assistant:** Combines Open-Meteo mountain forecasts with elevation gain to recommend clothing layers, rain/wind gear, altitude items, and weak-UPI cash buffers.
* **F17. Golden Window & Sikkim Permit Summary:** Advises on Kanchenjunga visibility windows and flags Sikkim PAP/RAP lead times and non-Aadhaar ID requirements (expanded into full desk in `F28`).
* **F18. Auto-Broadcast Group SOS, Emergency Directory & Wellness Care:** One-tap SOS activates GPS, broadcasts live alerts + pulsing pins to room peers over WebSockets, lists static regional emergency helplines (`112`, `108`, `100`, `1363`, SDMA, Sikkim/WB Tourist Police, STNM Hospital, NH10 helpline), and maps Overpass hospitals, police, and clean washrooms.
* **F19. Branded Watermarked PDF Trip Pass (Legacy Compatibility):** Preserves existing V1.5 `POST /api/export-pdf` endpoint alongside the upgraded V2.5/V3 Field Dossier (`F26`).
* **F20. Explainable AI "Why This Plan?" Sheet:** Accessible inside `TactileBottomSheet`, explaining transparently how budget, headcount, age group, rush, and regional constraints shaped the plan.

---

### Part B: Verified V2.6 Production Capabilities (`F22`–`F26` — Built & Elevated in V3)

* **F22. Deterministic Neuro-Symbolic Regional Constraint Engine:**
  * Python rule validator (`constraint_validator.py` + `regional_constraints.json`) enforcing daily drive caps by traveler profile (`Youth`, `Family`, `Seniors`), seasonal IST dusk cutoffs (winter `17:00 IST`), WB–SK Rangpo/Melli handoffs, Sikkim permit lead times, Nathula Mon/Tue closures, rapid high-altitude ascent checks, Dooars monsoon closures, and NJP/IXB return buffers.
  * **V3 Upgrade:** Elevated into an animated **Live Feasibility Gauge** inside Trip Studio (`/plan`) that recalculates in real time as parameters change and offers 1-tap **"Apply Suggested Fix"**.
* **F23. Local-First Offline Sync Engine (SQLite WAL + Dexie v4):**
  * Backend SQLite WAL mode, `room_ops` idempotency ledger, `expenses.client_uuid` deduplication, field-level checklist merging, and `POST /api/rooms/{room_code}/sync-ops` (`<= 100` ops/batch).
  * Frontend Dexie v4 (`offlineStore.ts`) + Safari/iOS/Android-safe `syncEngine.ts` with local `EXPENSE_ADD`+`EXPENSE_DELETE` cancellation and WebSocket `client_id` echo suppression.
  * **V3 Upgrade:** Repository-first offline reads (`0ms` cold render across all screens) and tactile pull-to-sync feedback.
* **F24. Proactive Weather & Disruption Trigger Engine:**
  * Read-only `POST /api/routes/proactive-check` evaluating Open-Meteo rain/landslide, dense fog, and delay-induced winter dusk breaches with deterministic vehicle-scaled INR deltas.
  * **V3 Upgrade:** Integrated directly onto the **Live Map Cockpit** (`/live`) with side-by-side Primary (dashed vermilion) vs. Bypass (solid emerald) map geometry, atmospheric 3D mist/dusk lighting, and slide-up human-confirmation sheet (never auto-mutates).
* **F25. Bounded Offline Corridor Map Packs & Zero-Storage Client-Only UPI Settlement:**
  * **Map Packs:** Typed `corridorPackManager.ts` caching bounded Slippy Map tiles (`<= 160` tiles/pack, zoom `10..12`, concurrency `4`, `AbortSignal` cancel, shared-tile-safe removal) inside SW `pothik-corridor-tiles-v1`, upgraded in V3 with a visual bounding-box coverage preview on the 2D map.
  * **Zero-Storage UPI QR:** Client-only `upiQr.ts` + `UpiSettleSheet.tsx` generating offline SVG QRs on `#FFFFFF` plates (`224x224px`) and canonical `upi://pay?pa=...&pn=...&am=X.XX&cu=INR&tn=...` deep links (stripping `@` tokens from notes). VPA lives strictly in transient React `useState` and is never stored anywhere. Upgraded in V3 with native Capacitor `upi://` app launcher and haptic feedback.
* **F26. High-Trust Printable Field Dossier PDF:**
  * Offline-safe 5-section ReportLab A4 PDF (`POST /api/dossier/export`, `field_dossier_engine.py`, `xml_escape` + `Rs.` glyph + zero-emoji sanitization, zero VPA exposure): Trip Brief & Verification Seal, Regional Constraints, Corridors & Proactive Advisories, Day-by-Day Schedule & Crew Ledger, and Offline Emergency Protocol.
  * **V3 Upgrade:** In-app **Dossier Preview** inside Offline Vault (`/vault`) with Solo vs. Crew Ledger section toggles, native mobile save-to-Downloads via Capacitor Filesystem, and crisp A4 `@media print` screen fallback.

---

### Part C: Brand-New V3 Flagship Features (`F27`–`F34` — Active V3 Rebuild Scope)

* **F27. One-Tap "Dead-Zone Capsule" & 5/5 Trip Readiness Ring (`/vault`):**
  * Animated SVG 5-step readiness ring verifying: (1) Trip Plan & Constraints Cached, (2) Corridor Map Pack Saved, (3) Crew Room Snapshot Synced, (4) Field Dossier PDF Saved Locally, (5) Regional Emergency Contacts Verified.
  * One-tap **Prepare Trip for Offline** orchestrator executes all five before leaving Siliguri/NJP/Bagdogra, turning the global Trip Context Pill emerald (`100% Dead-Zone Ready`).
* **F28. Interactive Permit & Checkpost Desk (`/permits`):**
  * Dedicated regional compliance desk backed by `backend/data/permit_rules.json` and `GET /api/intelligence/permits`.
  * Supports `Indian National`, `Foreign National`, and `Child < 18` traveler filters; interactive document checklist (explicitly flagging where Aadhaar alone is not accepted for Nathula/North Sikkim permits); `24h–48h` submission lead-time countdown; Nathula Mon/Tue & Dooars monsoon closure calendar; and WB–SK Rangpo/Melli vehicle handoff protocol.
* **F29. Syndicate & Cab Fare Benchmark Engine (`/plan` & `/crew`):**
  * Deterministic fare engine (`backend/engines/fare_benchmark_engine.py` + `syndicate_fares.json`, `GET /api/intelligence/fares`) covering major North Bengal & Sikkim corridors.
  * Transparent side-by-side comparison of **Shared Tata Sumo/Bolero (per seat)** vs. **Reserved Hatchback** vs. **Reserved SUV**, seasonal peak multipliers, and Rangpo handoff splits—with 1-tap **"Apply to Trip Budget"**.
* **F30. Interactive SVG Elevation, Slope & AMS Acclimatization Guard (`/plan`):**
  * Deterministic altitude engine (`backend/engines/ams_engine.py`, `POST /api/intelligence/altitude-profile`) modeling Siliguri (`122m`) through Gangtok (`1,650m`), Lachung (`2,700m`), Yumthang (`3,564m`), and Gurudongmar (`5,430m`).
  * Renders an animated Motion `pathLength` SVG elevation curve with touch/pointer scrubber, flags unsafe `> 800m` single-day sleep-altitude jumps above `2,500m`, estimates night temperature drops (`-6.5 C` per `1,000m`), and offers 1-tap cold-weather/AMS gear additions to the Crew Checklist.
* **F31. On-Device GPS Breadcrumb Trail & Dead-Zone SOS Beacon (`/vault` & Global SOS):**
  * Opt-in local GPS recorder storing the last 50 coordinates strictly on-device in Dexie `breadcrumbs` (never transmitted unless SOS is triggered).
  * Computes Haversine distance offline to the nearest highway checkpost or hospital and formats a compact plain-text SOS payload (`Lat, Lng, Elevation, Battery %, Timestamp, Corridor, Note`) for `sms:`, WhatsApp, or queued `SOS_OFFLINE_PING`.
* **F32. Collaborative Offline Stop Voting & Zero-Account Guest Room Access (`/crew/:roomCode`):**
  * **Zero-Account Guest Links:** Invited crew members open `/crew/GTK-5501` directly to view itineraries, vote on stops, toggle packing items, and log expenses with a display name—zero Trail Pass login wall.
  * **Offline Stop Voting:** Extends `room_ops` with `STOP_VOTE` (`{ stop_id, label, voter, vote: "in" | "skip" }`) using field-level merge and animated tally bars inside Crew Hub.
* **F33. Offline Hill Utility Kit & Survival Modes (`/vault` & Global):**
  * **Regional Phrasebook:** Bundled `hill_phrasebook.json` (English -> Nepali / Bangla / Hindi phonetic phrases across Cab, Stay, Food, Road, Medical—100% offline).
  * **Sunrise & Golden-Window Calculator:** Pure TypeScript astronomical solar math (zero API calls, `+/- 2 min` accuracy) for Tiger Hill, Tashi Viewpoint, Sandakphu, and Pelling.
  * **Corridor Micro-Waypoints (`corridor_waypoints.json`):** Offline-bundled filterable list & map pins for last reliable ATMs, fuel stations, known cellular dead-zone pockets, and checkpost hours.
  * **Battery-Saver Trail Mode & One-Handed "Right Now" Survival View:** One-tap mode pausing 3D WebGL and motion choreography, collapsing planning clutter into the active day's next stop/corridor status, plus a pure-black `<10%` battery static SOS & stay-address card.
* **F34. Embedded Native Mobile App Shell (Capacitor 9):**
  * Wraps `apps/web/dist` into a signed Android APK and iOS project with `nativeBridge.ts` routing Filesystem PDF saves, Share Sheet invites, Geolocation breadcrumbs, native Network listener, Haptics, Hardware Back navigation, and Android 11+ `<queries>` `upi://` app launching seamlessly.

---

## 5. Non-Functional Requirements, Security & Performance Targets

* **Zero-Storage VPA Privacy:** Automated CI audit verifying zero VPA persistence in `localStorage`, `sessionStorage`, IndexedDB, SQLite, logs, or PDFs.
* **Backend Hardening:** `SecurityHeadersMiddleware` (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`), hybrid CORS (`ALLOWED_ORIGINS` supporting Vercel + Capacitor `https://localhost` / `capacitor://localhost`, never `*` + credentials), per-IP sliding-window rate limits, bounded payloads (`ops <= 100`, `itinerary <= 45`), `/api/health` reporting `"version": "3.0.0"` + `"journal_mode": "wal"`.
* **Performance Budgets:** Initial route JS `< 350 KB` minified (`< 120 KB` gzipped), lazy-loaded MapLibre v6 3D chunk, Lighthouse targets `Performance >= 90`, `Accessibility >= 95`, `Best Practices >= 95`, and `PWA Installable`.
* **Automated Test Pyramid:** `65+` offline backend `pytest` tests (isolated `tmp_path` SQLite), frontend `vitest` unit/component suite, Playwright `360px` mobile & offline E2E smoke tests, and `scripts/audit_invariants.py` running in GitHub Actions CI.

---

## 6. Explicit Out-of-Scope & Post-V3 (V4) Deferrals (DO NOT BUILD IN V3)

To preserve zero-cost operation, privacy, and crisp regional focus, Pothik V3 strictly rejects:
1. **No Global OTA / GDS Booking Engines:** No flight/train/hotel reservation checkouts or paid Sabre/Amadeus/Google Places/Mapbox APIs.
2. **No Server-Side Gmail OAuth Scanners:** Avoid `gmail.readonly` OAuth flows triggering annual CASA audits.
3. **No Paywalls, Artificial Caps or Mandatory Guest Logins:** Never cap daily expenses, never paywall offline capsules or Trip Pass PDFs, and never block guest room links behind signup walls.
4. **No Public Social Feeds or Unlabeled Sponsored Ads:** No follower graphs, spammy gamification, or commercial popups.
5. **No Unattended Autonomous AI Actions:** Every route change, budget adjustment, or payment requires explicit human confirmation.

*(Long-term V4 ecosystem ideas—RBI-compliant LSP Trip EMI, verified WB/SK driver onboarding portals, crowdsourced landslide/washroom telemetry, assisted permit claim packets, and on-device SLMs—remain explicitly deferred until after `v3.0.0` ships.)*