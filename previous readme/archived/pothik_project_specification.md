# Pothik — Adaptive Hill & Local Travel Companion (Project Specification)

**Team:** CHRONEMICS'
**Event:** Vibe Code 1.0 -> V1.5 Production -> V2 Research-Backed Evolution
**GitHub Repo:** https://github.com/bratinbardhan/Pothik.git
**Live Deployment:** https://pothik-planner.vercel.app
**Theme:** Smart Local Travel Planner (Project Theme 03)
**Regional Focus:** Northern West Bengal, Dooars, and Sikkim (Siliguri, Bagdogra, NJP, Darjeeling, Kurseong, Mirik, Kalimpong, Lava/Rishyap, Lataguri/Dooars, Gangtok, Pelling, Namchi).

---

## 1. Problem Context & Societal Gaps Solved

Global and regional travel apps fail in terrain-sensitive, high-friction regions because they assume uninterrupted 5G, static single-path highways, fixed traveler counts, and pure LLM prose. Grounded in both regional field realities and `Research Works/travel_ecosystem_research_context.md`, Pothik solves six structural gaps:

1. **Landslide & Terrain Volatility:** Primary hill corridors (NH-10, NH-110) face monsoon slips, fog, and steep-grade restrictions requiring pre-vetted hill bypasses.
2. **Mid-Trip Group Chaos & Dropout Math:** Real trips change midway—friends join or drop out, stays extend, or weather shifts—requiring live per-head cost recalculation without rebuilding from scratch.
3. **Phase 5 Abandonment (Dead-Zone Execution & Crisis):** Mainstream apps abandon travelers in cellular dead zones, leaving them without offline maps, local-script emergency cards, or cascading disruption Plan B routing.
4. **Multi-Origin Coordination:** Friends starting from different towns lack a road-time fair midpoint solver for hangouts or trip rally points.
5. **Local Micro-Logistics & Compliance:** State taxi union boundaries (`WB` vs. `SK` plates), Sikkim Protected Area Permit (PAP/RAP) cutoffs and non-Aadhaar ID rules, weak-UPI cash buffers, and scarcity of verified clean washrooms.
6. **Phase 6 Friction (Post-Trip Settlement):** Group expense tracking is routinely paywalled or capped in incumbent apps, causing post-trip settlement friction.

---

## 2. 100% Free Technology Stack (Zero API Spend)

Aligned strictly with zero-cost, free-tier infrastructure:

* **Backend:** Python, FastAPI, Uvicorn, Pydantic, SQLite (`backend/pothik.db`), FastAPI WebSockets (`/ws/rooms/{room_code}`), ReportLab (`pdf_engine.py` / `logistics_pdf_engine.py`).
* **Frontend:** React (Vite), Tailwind CSS, Lucide React (SVG icons only, zero emojis), Framer Motion, `@floating-ui/dom`.
* **Interactive Maps & 3D:** Leaflet + `react-leaflet` (2D Street + 2D OpenTopoMap tiles with isolated `L.layerGroup` layers), MapLibre GL (lazy 3D Terrarium DEM terrain in `PothikMap3D.jsx`), Three.js (disposed 3D ridge & holographic summit views).
* **LLM API:** Google AI Studio — Gemini API Free Tier (structured JSON intent parsing) with deterministic Python fallback.
* **Geospatial, Routing & POIs:** Live TTL-cached Photon geocoding (India/NER bias), OSRM Directions & Table APIs, and 3-mirror Overpass API failover (90s cooldown) backed by `backend/data/north_bengal_seed.json`.
* **Weather:** Open-Meteo API (free, no key required).
* **PWA & Hosting:** Zero-dependency Service Worker (`sw.js`), Web App Manifest (`site.webmanifest`), Vercel SPA hosting (`vercel.json`) + Render backend.

---

## 3. UI/UX Design System & Accessibility

* **60-30-10 Non-Glare Editorial Palette:** Warm parchment canvas (`#FDFBF7`), Himalayan slate (`#2A4356`) for navigation and headings, Muga ochre/gold (`#D48822`) for primary actions and active accents, forest emerald (`#2E6F40`) for safe/verified badges, muted crimson (`#C0392B`) strictly for landslide alerts and SOS.
* **Typography:** `Newsreader` (editorial display), `Manrope` (UI body), and `IBM Plex Mono` (`tabular-nums` for coordinates, budgets, and ETAs).
* **Iconography:** Crisp `lucide-react` and custom fine-line SVG icons only. Strictly zero emojis anywhere in UI, copy, code, or documentation.
* **Accessibility & Preferences (`PreferencesContext`):** Top-bar display currency switcher (while keeping SQLite and FastAPI strictly INR-canonical via `formatMoney()`), elderly accessibility controls, `highContrast`, `reduceMotion`, guarded `speechSynthesis` narration, and 44px mobile touch targets.

---

## 4. Verified V1.5 Feature Catalog (F00–F21 — BUILT)

### Foundational & Platform Layer
* **F00. Grounded Geospatial, Live Geo & 2D/3D Mapping Engine [BUILT]:** All coordinates, road polylines, distances, elevation gain, and ETAs come from live Photon/OSRM/Overpass APIs and verified seed records (`geo_live_engine.py`)—never LLM guesses. Supports 2D Street, 2D Topo, and lazy 3D MapLibre terrain (`PothikMap.jsx`, `PothikMap3D.jsx`).
* **Platform Extensions [BUILT]:** Trail Pass authentication (`auth_engine.py`, stdlib `pbkdf2_hmac`, SQLite sessions), installable PWA (`sw.js`, `site.webmanifest`), editorial trust/legal/help pages (`EditorialPageShell.jsx`, `LegalPages.jsx`, `AboutHelpPages.jsx`), and full-bleed status/error boundaries (`StatusPages.jsx`, `AppErrorBoundary.jsx`).

### Module 1: AI Intake & Discovery (01 Explore)
* **F01. Layman "Vibe Prompt" Intake [BUILT]:** Plain-language input parsed via Gemini free tier into editable trip constraints with deterministic Python fallback (`planner_engine.py`).
* **F02. Strict Budget-Ceiling 3+ Option Generator [BUILT]:** Enforces hard INR ceilings across 3 adaptive tiers with honest shortfall recovery, age-appropriate pacing (Youth, Family, Seniors, Mixed), and diet filtering.
* **F03. Hyper-Local North Bengal, Dooars & Sikkim Focus [BUILT]:** Destination-locked stays, elevation profiles, seasonality, rush windows, and local transport rules across 10+ regional hubs.
* **F21. Hot Picks & Nearby Travel Pulse [BUILT]:** SQLite-backed (`plan_selections`) regional ranking with origin-proximity and rush-window filters plus one-click Plan This Spot sync (`trending_engine.py`, `HotPicksStrip.jsx`).

### Module 2: Dynamic Group & Live Adaptation (03 Budget & Split + Docked)
* **F04. Friend Group Roster & Live Budget Engine [BUILT]:** Multi-phone synced trip room separating shared fixed costs (cab/rooms) from per-person variable costs (meals/tickets) and automatic vehicle-tier thresholds (`budget_engine.py`).
* **F05. Guided Mid-Trip Live Re-Planner [BUILT]:** Locks completed legs and regenerates remaining days, routes, departure windows, and per-person budgets when headcount, destination, weather, or duration shifts (`route_engine.py`).
* **F06. Multi-Origin Road-Time "Fair Meet-Up" Solver [BUILT]:** Centroid-filtered OSRM Table solver ranking fair hangout cafes or optimal Trip Rally Hubs with per-friend travel times (`collab_safety_engine.py`).
* **F07. Quick Expense Split & Settle Tracker [BUILT]:** SQLite-persisted (`expenses`) group ledger synced over WebSockets with minimum peer-to-peer settlement math.

### Module 3: Resilient Hill Routing & En-Route Discovery (02 Routes & Plan)
* **F08. Primary + 2 Vetted Alternate Hill Routes [BUILT]:** Road-snapped primary route plus 2 verified hill-bypass backups per corridor with extra time, slope/clearance notes, and risk tags.
* **F09. One-Click "Landslide / Route Blocked" Reroute [BUILT]:** Optimistically toggles a closure on the primary corridor to switch active polylines, recalculate ETAs, and swap en-route stops.
* **F10. En-Route "Spots Between Destinations" [BUILT]:** Pins viewpoints, tea estates, bridges, monasteries, and snack stops along whichever corridor is active.

### Module 4: All-in-One Day & Multi-Day Logistics
* **F11. Unified Single-Day & Multi-Day View [BUILT]:** Combines route, sightseeing order, optimal travel hours, and Low/Moderate/Peak rush badges.
* **F12. Budget & Diet-Matched Stays and Dining [BUILT]:** Filters destination-locked stays and eateries by budget and diet (Veg, Non-Veg, Regional) with a "Stay + Dine Combo" badge.
* **F13. Local Rider & Cab Directory [BUILT]:** Lists Shared Sumo stands, scheduled SUVs, reserved cabs, and bike rentals with indicative INR fare bands.
* **F14. State Taxi Union (`WB`/`SK`) Handoff Alerts [BUILT]:** Flags West Bengal–Sikkim border crossings where local vehicle switches are mandatory.
* **F15. Buffer-Protected Return Alerts [BUILT]:** Adds hill-congestion safety margins for itineraries returning to NJP Railway Station or Bagdogra Airport.

### Module 5: Readiness, Safety & Offline Resilience (04 Crew & Pack + Persistent)
* **F16. Live Weather, Elevation & Packing Assistant [BUILT]:** Combines Open-Meteo forecasts with elevation gain to recommend clothing layers, rain/wind gear, altitude items, and weak-UPI cash buffers.
* **F17. Golden Window & Sikkim Permit/ID Compliance Card [BUILT]:** Advises on Kanchenjunga visibility windows and flags Sikkim PAP/RAP lead times and non-Aadhaar ID requirements.
* **F18. Auto-Broadcast Group SOS, Emergency Directory & Wellness Care [BUILT]:** One-tap SOS activates browser `watchPosition` GPS, broadcasts live alerts + pulsing pins to room peers via WebSockets, lists regional emergency numbers (`112`, `100`, `102`, `1363`, BRO/Calamity), and maps Overpass-powered hospitals, police, and clean washrooms (`WellnessCareSection.jsx`).
* **F19. Custom Watermarked PDF Trip Pass & Offline Cache [BUILT]:** Streams a vector-watermarked ReportLab PDF (`pdf_engine.py`, `xml_escape` safe, Windows IST) paired with `.txt`/print export and `localStorage` offline caching.
* **F20. Explainable AI "Why This Plan?" Drawer [BUILT]:** Collapsible reasoning panel explaining how budget, headcount, age group, rush, and terrain shaped the active plan (`ExplainableDrawer.jsx`).

---

## 5. V2 Research-Backed Upgrades (F22–F26 — PLANNED)

Derived directly from `Research Works/travel_ecosystem_research_context.md` to close Phase 5 (In-Destination Execution & Crisis) and Phase 6 (Post-Trip Settlement) gaps without leaving the zero-cost stack:

* **F22. Local-First Offline Trip Capsule & Conflict-Safe Sync:**
  * Migrate active trip state, expenses, and checklists from `localStorage` to an **IndexedDB** local-first store with an idempotent operation queue (replacing last-write-wins WebSocket overwrites on reconnect).
  * Add a **One-Tap Offline Trip Capsule** download bundling active itinerary data, emergency numbers, and regional offline vector map extracts (open PMTiles / MapLibre cache) for NH10 and North Sikkim cellular dead zones.
* **F23. Hard Neuro-Symbolic Constraint Validator:**
  * Deterministic Python validation gate running before any itinerary or replan is returned to the UI.
  * Verifies Sikkim checkpost/permit cutoff hours (Rangpo, Nathula, North Sikkim), daily hill driving-hour caps, elevation-acclimatization buffers, and mandatory `WB`/`SK` taxi handoff timing, attaching clear freshness and compliance badges.
* **F24. Adaptive "Right Now" Execution View & Ultra-Low-Power Survival Card:**
  * Modal separation during active travel: collapse multi-pane planning controls into a calm, one-handed **"Right Now"** execution stream showing the next stop, active corridor status, and immediate logistics.
  * **<10% Battery Survival Mode:** Pure-black static screen displaying active room code, stay address, driver/border handoff note, and tap-to-dial SOS numbers with zero animations or map rendering.
* **F25. Proactive Weather & Disruption Re-Planner:**
  * Upgrade manual landslide/disruption toggles with proactive Open-Meteo precipitation, wind, and fog threshold checks that surface one-tap cascading "Plan B" re-planning prompts (auto-updating remaining days, corridor bypasses, and budget deltas).
* **F26. Frictionless Post-Trip Closure & Zero-Account Guest Access:**
  * **Zero-Account Guest Web Links:** Allow invited crew members to view trips, vote on options, and log expenses via a room link without mandatory Trail Pass signup.
  * **Unlimited Offline Expense Logging & One-Tap UPI Settlement:** Generate standard `upi://pay` deep links and clean shareable settlement summaries directly from the Expense Ledger.

---

## 6. Explicit Out-of-Scope & Anti-Bloat Rules (DO NOT BUILD)

To prevent scope creep, paid-API lock-in, and incumbent churn triggers identified in the research study, Pothik strictly rejects:

1. **No Global OTA / GDS Booking Engines:** Do not build flight, train, or hotel reservation checkouts or integrate paid Sabre/Amadeus/Google Places APIs.
2. **No Server-Side Gmail OAuth Scanners:** Avoid `gmail.readonly` OAuth flows that trigger annual CASA security audits.
3. **No Artificial Usage Caps or Paywalled Offline Access:** Never cap daily expense entries, never cap AI vibe prompts behind paywalls, and never paywall offline access to a user's own Trip Pass.
4. **No Mandatory Login to View or Split:** Guest room links must always allow viewing itineraries and splitting bills without forced account creation.
5. **No Public Social Feeds or Unlabeled Sponsored Ads:** No follower graphs, gamified badges, or commercial upsell popups.
6. **No Autonomous Unattended AI Actions:** Any itinerary change, corridor switch, or settlement action requires explicit human confirmation.