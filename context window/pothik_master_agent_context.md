# Pothik — Master AI Agent Context & Permanent Guardrails

**Project:** Pothik — Adaptive Hill & Local Travel Companion
**Team:** CHRONEMICS'
**Repository:** https://github.com/bratinbardhan/Pothik.git
**Live Deployment:** https://pothik-planner.vercel.app
**Primary Region:** Northern West Bengal, Dooars, and Sikkim (Siliguri, Bagdogra, NJP, Darjeeling, Kurseong, Mirik, Kalimpong, Lava/Rishyap, Lataguri/Dooars, Gangtok, Pelling, Namchi)

---

## 1. Purpose of This File

Read this file first before inspecting or editing any code in `D:\Pothik`. It reconciles Pothik's real V1.5 production codebase (completed through Log #82 in `chronemics_vibe_code_1_0_log.md`) with the strategic V2 architecture defined in `Research Works/travel_ecosystem_research_context.md`.

---

## 2. Verified V1.5 Baseline (Already Built — Do Not Rebuild or Break)

### Backend (`backend/` — FastAPI + SQLite + WebSockets + ReportLab)
* **Core App & DB:** `main.py`, `db.py` (`trip_rooms`, `room_members`, `expenses`, `sos_events`, `plan_selections`, `users`, `sessions`), `schemas.py`, `data/north_bengal_seed.json`.
* **Engines:**
  * `planner_engine.py`: Gemini free-tier vibe parser with deterministic Python fallback and strict budget-ceiling destination filtering.
  * `budget_engine.py`: Shared fixed vs. variable per-person cost splits, 3-tier fitting, strict INR cap enforcement, and honest shortfall calculation.
  * `route_engine.py`: Primary + 2 vetted hill-bypass corridors, landslide block toggling, en-route stops, and guided mid-trip re-planner.
  * `geo_live_engine.py`: TTL-cached live Photon geocoding (India/NER bias), OSRM routing/table, and 3-mirror Overpass failover (90s cooldown).
  * `crew_engine.py`: Persistent SQLite trip rooms, season/altitude/age packing lists, and Sikkim PAP/RAP non-Aadhaar permit rules.
  * `collab_safety_engine.py`: WebSocket room sync (`/ws/rooms/{room_code}`), centroid Fair Meet-Up solver, and live GPS SOS event logging.
  * `logistics_pdf_engine.py` & `pdf_engine.py`: Open-Meteo mountain weather, Golden Window visibility, custom vector-watermarked ReportLab Trip Pass PDF (`xml_escape` safe, Windows IST).
  * `trending_engine.py`: F21 Hot Picks & Nearby Travel Pulse backed by SQLite `plan_selections`.
  * `auth_engine.py`: Trail Pass authentication using stdlib `pbkdf2_hmac` and `secrets` session tokens.

### Frontend (`frontend/src/` — React + Vite + Tailwind + Leaflet + MapLibre + Three.js)
* **Workspace Tabs:** `ExploreTab.jsx` + `HotPicksStrip.jsx`, `RouteLiveTab.jsx`, `BudgetSplitTab.jsx`, `CrewPackTab.jsx` + `WellnessCareSection.jsx`.
* **Maps & 3D:** `PothikMap.jsx` (2D Street + 2D Topo + corridor/SOS/meetup `L.layerGroup` isolation), `PothikMap3D.jsx` (lazy MapLibre Terrarium DEM), `HimalayanTerrain3D.jsx`, `HolographicSummit3D.jsx`.
* **Shell, Utilities & Trust:** `HeroLanding.jsx`, `LiveLocationBar.jsx`, `WorkspaceNav.jsx`, `DockedUtilities.jsx` (SOS, Fair Meet-Up), `AuthModal.jsx`, `ExplainableDrawer.jsx`, `MountainFooter.jsx` (`HeritagePanoramaSvg.jsx`), `PothikLogoMark.jsx`, `PothikLinkPreview.jsx` (`@floating-ui/dom`), `SharePreviewModal.jsx`, `EditorialPageShell.jsx`, `LegalPages.jsx`, `AboutHelpPages.jsx`, `StatusPages.jsx`, `AppErrorBoundary.jsx`, `NetworkStatusBanner.jsx`.
* **Preferences & PWA:** `PreferencesContext` (currency switcher keeping backend INR-canonical, elderly accessibility, `highContrast`, `reduceMotion`, guarded voice narration), `sw.js`, `site.webmanifest`, `vercel.json`.

### Workspace Skills (`.agents/skills/`)
Always respect the local skill files already installed in `.agents/skills/`:
* `pothik-brand-heritage`
* `pothik-realtime-geo`
* `pothik-mobile-motion-craft`
* `pothik-web-standards-seo`
* `pothik-3d-holo-craft`

---

## 3. V2 Strategic Goal (Bridging Pothik with the Ecosystem Research)

The `Research Works/travel_ecosystem_research_context.md` study proves that standalone pre-trip AI chatbots fail due to hallucination, offline breakage, and low retention. Pothik's V2 goal is to dominate **Phase 5 (In-Destination Execution & Crisis)** and **Phase 6 (Post-Trip Settlement)** for high-friction Himalayan and North Bengal travel through five targeted upgrades:
1. **F22 — Local-First Offline Trip Capsule:** IndexedDB outbox + conflict-safe sync queue (replacing last-write-wins WebSocket overwrites) and offline regional vector tiles (PMTiles/MapLibre) for NH10 and North Sikkim dead zones.
2. **F23 — Hard Neuro-Symbolic Constraint Validator:** Deterministic Python verification of Rangpo/Nathula permit cutoffs, daily hill drive-hour caps, elevation-acclimatization buffers, and WB/SK border taxi handoffs before rendering any plan.
3. **F24 — Adaptive "Right Now" Mode & Low-Power Survival Card:** One-handed in-trip execution view plus a pure-black (<10% battery) static SOS, driver-address, and emergency helpline card.
4. **F25 — Proactive Mid-Trip Weather & Disruption Re-Planner:** Open-Meteo rain/fog/landslide threshold triggers that proactively offer downstream itinerary, stay, and budget-delta recalculations.
5. **F26 — Frictionless Post-Trip Closure & Zero-Account Guest Access:** Zero-account guest web links for group viewing/voting, unlimited offline expense logging, and one-tap UPI settlement links.

---

## 4. Non-Negotiable Hard Boundaries

1. **Zero-Cost Stack Only:** Never introduce paid APIs, paid map tiles, GDS/flight connectors, or paid SaaS services. Stay strictly within free-tier APIs (Gemini free tier, OSRM, Photon, Overpass, Open-Meteo, open OSM/Terrarium/PMTiles).
2. **Neuro-Symbolic Invariant:** Never allow an LLM to be the system of record for coordinates, distances, ETAs, weather, permit legality, or budget arithmetic. All math and ground truth remain deterministic in Python.
3. **INR-Canonical Backend:** SQLite and all FastAPI calculations stay strictly in INR. Frontend `formatMoney()` handles display currency conversion.
4. **Design System & Typography:** Preserve the 60-30-10 non-glare editorial palette (`#FDFBF7` canvas, `#2A4356` slate, `#D48822` Muga ochre/gold, `#2E6F40` forest emerald, `#C0392B` crimson for SOS/alerts) and typography (`Newsreader`, `Manrope`, `IBM Plex Mono` with `tabular-nums`).
5. **Zero Emojis:** Strictly zero emojis in code, UI strings, comments, commit messages, and Markdown documentation. Use `lucide-react` or custom inline SVGs only.
6. **Strict Regional Scope (Explicitly Out of Scope):** Do NOT build global flight/hotel booking engines, server-side Gmail OAuth parsers, public social feeds, daily usage caps, paywalled offline access, or unattended AI payment checkout.
7. **Append-Only Logging:** After every executed coding prompt, append exactly one concise row (under 15 words per cell, `HH:MM IST`, zero emojis) to `chronemics_vibe_code_1_0_log.md`.

---

## 5. Gated Onboarding Workflow for Antigravity

* **Phase 0 (Read-Only):** Read this file, the root specs, and `.agents/skills/`. Inspect `backend/` and `frontend/src/`. Confirm understanding. No edits.
* **Phase 1 (Read-Only):** Read `Research Works/travel_ecosystem_research_context.md`. Map the research to Pothik's V2 goals and confirm out-of-scope rejections. No edits.
* **Phase 2+ (Micro-Slice Execution):** Execute one V2 slice at a time (`V2.1` through `V2.6` in `coding_phases_execution_plan.md`), verifying tests/builds before advancing.