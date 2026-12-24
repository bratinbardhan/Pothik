# Pothik — Adaptive Hill & Local Travel Companion

Built by **Team CHRONEMICS'** (Vibe Code 1.0 -> V1.5 Production -> V2 Research-Backed Evolution).
**Live Deployment:** https://pothik-planner.vercel.app
**Repository:** https://github.com/bratinbardhan/Pothik.git

Pothik is a budget-first, terrain-resilient group travel companion grounded in **Northern West Bengal, Dooars, and Sikkim** (Siliguri, Bagdogra, NJP, Darjeeling, Kurseong, Mirik, Kalimpong, Lava/Rishyap, Lataguri/Dooars, Gangtok, Pelling, and Namchi). Unlike generic global travel apps that break in cellular dead zones or hallucinate hill logistics, Pothik combines a deterministic Python routing, budget, and compliance engine with live open geospatial data on a 100% zero-cost technology stack.

---

## Verified V1.5 Capabilities (Built through Log #82)

### 01 Explore (`ExploreTab.jsx`, `HotPicksStrip.jsx`, `LiveLocationBar.jsx`)
* **Layman Vibe Prompt Intake (F01):** Parses natural-language trip requests via Gemini API free tier with automatic deterministic Python fallback (`planner_engine.py`).
* **Strict INR Budget-Ceiling 3-Tier Generator (F02, F03):** Enforces hard INR ceilings across 3 adaptive tiers with honest shortfall recovery, age-appropriate pacing (`Youth`, `Family`, `Seniors`, `Mixed`), and diet filtering.
* **Hot Picks & Nearby Travel Pulse (F21):** SQLite-backed (`plan_selections`) regional ranking with origin-proximity and rush-window scoring plus one-click Plan This Spot sync (`trending_engine.py`).

### 02 Routes & Plan (`RouteLiveTab.jsx`, `PothikMap.jsx`, `PothikMap3D.jsx`)
* **2D Street, 2D Topo & Lazy 3D Terrain Maps (F00):** Interactive Leaflet maps with isolated `L.layerGroup` layers paired with lazy MapLibre Terrarium DEM 3D Himalayan terrain.
* **Primary + 2 Vetted Hill-Bypass Corridors (F08, F09):** Live OSRM road-snapped routing (with regional hill polyline fallbacks) covering NH10, Rohini Road, NH110, Pankhabari, Peshok Tea Ridge, Kalimpong-Pedong-Reshi, and Gorubathan-Lava, with one-click landslide block detours.
* **En-Route Stops, Unified Timeline & Destination-Locked Stays (F10–F15):** Plots active-corridor stops, day-by-day plans with rush badges, `Stay + Dine Combo` filters, Shared Sumo/cab fare bands, `WB`/`SK` border handoff alerts, and NJP/Bagdogra return buffers.
* **Guided Mid-Trip Live Re-Planner (F05):** Locks completed legs and adapts remaining days, corridors, and per-person budgets when weather, headcount, or pace changes (`route_engine.py`).

### 03 Budget & Split (`BudgetSplitTab.jsx`)
* **Shared Fixed vs. Per-Person Variable Engine (F04):** Separates shared vehicle/room costs from per-head meals and activities with automatic vehicle-tier thresholds (`budget_engine.py`).
* **INR-Canonical Backend + Display Currency Switcher:** All SQLite storage and FastAPI math remain strictly in INR while `PreferencesContext` (`formatMoney()`) supports live display conversion.
* **SQLite Expense Ledger & Settlement (F07):** Persists group expenses per room code (`expenses`), syncs over WebSockets, and computes minimum peer-to-peer settlement transfers.

### 04 Crew & Pack (`CrewPackTab.jsx`, `WellnessCareSection.jsx`)
* **Persistent Trip Rooms & WebSocket Sync (F04):** Creates and joins SQLite-backed trip rooms (`trip_rooms`) broadcasting roster, plan, expense, and checklist changes over `/ws/rooms/{room_code}`.
* **Live Weather, Golden Window & Sikkim Permits (F16, F17):** Open-Meteo mountain forecasts, elevation-aware packing, weak-UPI cash buffer guidance, Kanchenjunga visibility windows, and Sikkim PAP/RAP non-Aadhaar ID alerts (`crew_engine.py`, `logistics_pdf_engine.py`).
* **Custom Vector-Watermarked PDF Trip Pass (F19):** Streams a formatted ReportLab PDF (`pdf_engine.py`, `xml_escape` safe, Windows IST) paired with `.txt`/print export and offline caching.

### Persistent Utilities, Accessibility & Platform Shell
* **Fair Meet-Up Solver (F06):** Centroid-filtered OSRM Table solver ranking fair hangout cafes or optimal Trip Rally Hubs (`collab_safety_engine.py`).
* **Auto-Broadcast Group SOS & Wellness Care (F18):** One-tap browser `watchPosition` GPS SOS broadcasting live alerts + pulsing pins to room peers, regional helplines (`112`, `100`, `102`, `1363`, BRO), and 3-mirror Overpass nearby hospitals, police, and clean washrooms.
* **Explainable AI "Why This Plan?" Drawer (F20):** Collapsible rationale panel explaining budget, headcount, corridor, and safety decisions.
* **Trail Pass Auth, PWA & Editorial Trust Pages:** Stdlib `pbkdf2_hmac` authentication (`auth_engine.py`), installable Service Worker (`sw.js`), `highContrast`/`reduceMotion`/voice narration controls, and full editorial legal/help/status pages.

---

## Planned V2 Research-Backed Upgrades (`F22`–`F26`)

Guided by `Research Works/travel_ecosystem_research_context.md`, V2 focuses strictly on **Phase 5 (In-Destination Execution & Crisis)** and **Phase 6 (Post-Trip Settlement)** via 6 incremental micro-slices (`V2.1`–`V2.6` in `coding_phases_execution_plan.md`):
1. **F22 — Local-First Offline Trip Capsule:** IndexedDB store + idempotent offline sync queue + one-tap regional offline bundle for NH10 and North Sikkim dead zones.
2. **F23 — Hard Neuro-Symbolic Constraint Validator:** Deterministic Python verification of Sikkim permit cutoffs, daily hill drive-hour caps, and acclimatization buffers.
3. **F24 — Adaptive "Right Now" View & Low-Power Survival Card:** One-handed in-trip execution card plus a pure-black (<10% battery) static SOS and stay-address screen.
4. **F25 — Proactive Weather & Disruption Re-Planner:** Open-Meteo rain/fog threshold advisories with one-tap cascading Plan B previews.
5. **F26 — Zero-Account Guest Room Links & One-Tap UPI Settlement:** No-login guest room viewing/splitting and standard `upi://pay` settlement deep links.

---

## Architecture & Zero-Cost Tech Stack

| Layer | Technology | Role in Pothik |
| :--- | :--- | :--- |
| **Backend API** | Python, FastAPI, Uvicorn, Pydantic, WebSockets | REST APIs, real-time room/SOS hub, schema validation, CORS |
| **Persistence** | SQLite (`backend/pothik.db`) + `north_bengal_seed.json` | `trip_rooms`, `room_members`, `expenses`, `sos_events`, `plan_selections`, `users`, `sessions` |
| **Live Geo & Weather** | Photon, OSRM, 3-Mirror Overpass, Open-Meteo | TTL-cached geocoding, hill routing, safety POIs, mountain forecasts (<= 4s timeouts + fallbacks) |
| **LLM & PDF** | Gemini API Free Tier (`httpx`), ReportLab | Optional vibe parsing (deterministic fallback) and watermarked PDF Trip Pass streaming |
| **Frontend UI** | React, Vite, Tailwind CSS, Lucide React, Framer Motion, `@floating-ui/dom` | 60-30-10 editorial palette (`#FDFBF7`, `#2A4356`, `#D48822`, `#2E6F40`, `#C0392B`), zero emojis |
| **Maps & 3D** | Leaflet, `react-leaflet`, MapLibre GL, Three.js | 2D Street/Topo corridors, lazy 3D Terrarium DEM terrain, disposed 3D ridge visuals |
| **PWA & Hosting** | `sw.js`, `site.webmanifest`, Vercel + Render | Installable offline-ready PWA with SPA rewrites and live OG metadata |

---

## Local Setup & Quick Start

### Prerequisites
* Python 3.10+ with a virtual environment at `D:\Pothik\.venv`
* Node.js 18+ and `npm`

### First-Time Dependency Setup (PowerShell)
```powershell
# Backend virtual environment
cd D:\Pothik
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt

# Frontend packages
cd D:\Pothik\frontend
npm install
```

Optional: copy `backend\.env.example` to `backend\.env` and set `GEMINI_API_KEY` for live Gemini vibe parsing (the deterministic Python parser runs automatically if no key is set).

### One-Click Startup (`start_pothik.ps1`)
From `D:\Pothik` in PowerShell:
```powershell
.\start_pothik.ps1
```
* **Backend (FastAPI):** `http://127.0.0.1:8000` (Swagger docs at `http://127.0.0.1:8000/docs`)
* **Frontend (Vite):** `http://localhost:5173`

---

## Reading Order for AI Coding Agents

Before modifying any code in this repository, read the core documentation in this exact order:
1. `AGENT_CONTEXT.md` (Master guardrails, verified V1.5 baseline, hard boundaries)
2. `project_specification_features.md` (F00–F21 built specs, F22–F26 V2 specs, out-of-scope rules)
3. `project_workflow_architecture.md` (System data flow, neuro-symbolic invariant, offline sync protocol)
4. `coding_phases_execution_plan.md` (Phase 0/1 read-only gates and V2.1–V2.6 micro-slices)
5. `.agents/skills/` (Local brand, geo, mobile motion, SEO, and 3D craft skills)
6. `Research Works/travel_ecosystem_research_context.md` (Macro research context — read during Phase 1)
7. `chronemics_vibe_code_1_0_log.md` (Append-only engineering log — add 1 row per completed prompt)