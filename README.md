# Pothik — Adaptive Hill & Local Travel Companion

Built by **Team CHRONEMICS'** for **Vibe Code 1.0** (Project Theme 03: Smart Local Travel Planner).

Pothik is a budget-first, terrain-resilient trip planner grounded in **North Bengal, Dooars, and Sikkim** (Siliguri, Bagdogra, NJP, Darjeeling, Kurseong, Mirik, Kalimpong, Lava/Rishyap, Lataguri/Dooars, Gangtok, and Pelling). Unlike generic single-path travel apps, Pothik handles landslide corridor detours, state taxi union handoffs (`WB` vs. `SK` plates), shared-vs-variable group cost splits, Fair Meet-Up road-time solving, multi-phone WebSocket room sync + Auto-SOS, Sikkim permit compliance, and offline ReportLab PDF exports on a 100% free technology stack.

---

## Core Capabilities (F00–F21 across 4 Tabs + Docked Utilities)

### 01 Explore (`ExploreTab.jsx` + `HotPicksStrip.jsx`)
- **Layman Vibe Prompt Intake (F01):** Parses natural-language requests (e.g., `"3 friends from Siliguri for 3 days under 12000"`) via Gemini API free tier (`<= 4.5s` timeout) with deterministic regional Python fallback (`planner_engine.py`).
- **Budget-First 3+ Option Generator (F02, F03):** Outputs within-budget regional trips tailored by headcount, days, origin, age profile (`Youth`, `Family`, `Seniors`, `Mixed`), and food preference (`All`, `Veg`, `Non-Veg`, `Local`).
- **Hot Picks & Nearby Travel Pulse (F21):** Ranks regional hubs in SQLite (`plan_selections`) combined with origin-proximity and rush-window scoring (`All`, `Nearby Quick`, `Weekend Hot`, `Calm Picks`) with one-click map and budget sync (`trending_engine.py`).

### 02 Routes & Plan (`RouteLiveTab.jsx` + `PothikMap.jsx`)
- **Primary + 2 Vetted Hill-Bypass Routes (F00, F08):** Generates 3 road-snapped corridor options per destination (e.g., **NH10** arterial via Sevoke/Rangpo, **Rohini Road** via Kurseong, **NH110** via Tindharia, **Pankhabari** steep hairpins, **Peshok Tea Ridge**, **Kalimpong-Pedong-Reshi**, and **Gorubathan-Lava** forest bypass) rendered as separate Leaflet `L.layerGroup` polylines.
- **One-Click Landslide / Roadblock Detour (F09):** Flags a blocked corridor in crimson, activates the open bypass in green, and updates ETAs, slope notes, and risk tags.
- **En-Route Stops, Unified Timeline & Stay+Dine Combos (F10, F11, F12, F13):** Plots corridor stops on Leaflet, displays day-by-day plans with best travel hours and Low/Moderate/Peak rush badges, filters stays/dining with `Stay + Dine Combo Only`, and lists Shared Sumo and reserved cab stands.
- **WB/SK Border Handoff & Return Buffer Advisories (F14, F15):** Flags mandatory West Bengal–Sikkim vehicle transfers and adds hill-descent safety buffers for NJP/Bagdogra returns.
- **Mid-Trip Live Re-Planner (F05):** Locks completed days and adapts remaining days for landslides, heavy fog/rain, fatigue/senior pace, or budget tightening (`route_engine.py`).

### 03 Budget & Split (`BudgetSplitTab.jsx`)
- **Shared Fixed vs. Per-Person Variable Engine (F04, F13):** Separates shared room and vehicle-tier transport costs (`Shared Sumo`, `Reserved Hatchback/Sedan`, `High-Clearance Hill SUV`, `Tempo Traveller`) from per-head meal and activity costs (`budget_engine.py`).
- **Expense Ledger & Settlement Tracker (F07):** Persists group expenses per room code in SQLite (`expenses`), syncs changes across room peers, and computes minimum peer-to-peer settlement transfers.

### 04 Crew & Pack (`CrewPackTab.jsx`)
- **Persistent Shared Trip Rooms & WebSocket Sync (F04):** Creates and joins SQLite-backed trip rooms (`trip_rooms` with codes like `GAN-4821`) and broadcasts roster, plan, expense, and checklist changes over `/ws/rooms/{room_code}`.
- **Live Weather, Golden Window & Sikkim Permits (F16, F17):** Fetches Open-Meteo mountain forecasts with elevation-aware packing tips, weak-UPI cash buffer guidance, Kanchenjunga visibility hours, and Sikkim PAP/RAP non-Aadhaar ID alerts (`logistics_pdf_engine.py`, `crew_engine.py`).
- **ReportLab PDF Trip Pass & Offline Cache (F19):** Streams a formatted PDF Trip Pass (`POST /api/export-pdf`) containing routes, itinerary, budget table, stays/food, weather, permits, checklist, and SOS numbers, paired with `.txt`/print export and `localStorage` offline caching.

### Persistent Docked Utilities & Explainable AI (`App.jsx`, `DockedUtilities.jsx`, `ExplainableDrawer.jsx`, `ErrorBoundary.jsx`)
- **Multi-Origin Fair Meet-Up Solver (F06):** Computes road-time midpoints for Hangout Cafes or Trip Rally Hubs via OSRM Table / Photon geocoding (`collab_safety_engine.py`) and plots friends + midpoint on Leaflet.
- **Auto-Broadcast Group SOS & Safety Essentials (F18):** Activates browser `watchPosition` GPS (with corridor fallback), broadcasts live alerts + pulsing crimson map pins to room peers, offers tap-to-dial `tel:` numbers, WhatsApp/SMS GPS sharing, and Overpass-powered nearby hospitals, police, and clean washrooms.
- **Why This Plan? Drawer (F20):** Collapsible explainable AI panel in the sticky navbar showing budget, headcount, corridor, and safety rationale.
- **Resilience:** Live `/api/health` readiness pill, one-click Quick Demo Presets, and React `ErrorBoundary` recovery card.

---

## Architecture & Tech Stack

| Layer | Technology | Role in Pothik |
|---|---|---|
| Backend API | Python, FastAPI (`0.115.6`), Uvicorn (`0.34.0`), Pydantic (`2.10.4`), WebSockets (`17.4`) | REST endpoints, WebSocket room/SOS hub, schema validation, CORS, lifespan DB bootstrap |
| Persistence | SQLite (`backend/pothik.db`) | Stores `trip_rooms`, `room_members`, `expenses`, `sos_events`, `plan_selections` |
| Seed Grounding | `backend/data/north_bengal_seed.json` | Verified regional hubs, corridors, stays/dining, transport, and emergency POIs |
| LLM & Weather | Gemini API Free Tier (`httpx 0.28.1`, `python-dotenv 1.0.1`), Open-Meteo | Optional natural-language vibe parsing and mountain forecasts with deterministic fallback |
| Routing & POIs | OSRM Directions & Table, Photon, Overpass API | <= 4s timeout road snapping, matrix ETAs, and safety POIs with regional fallbacks |
| Frontend UI | React (`19.3.1`), Vite (`8.4.0`), Tailwind CSS (`4.3.5`), Lucide React (`1.89.0`) | Responsive split-screen workspace with zero-emoji SVG iconography |
| Interactive Map | Leaflet (`1.9.4`), `react-leaflet` (`5.0.0`), OpenStreetMap Tiles | Custom `L.divIcon` hub pins, separate `L.layerGroup` corridors, en-route, meetup, and SOS layers |
| PDF Export | ReportLab (`4.2.5`) | Server-side PDF Trip Pass streaming (`POST /api/export-pdf`) |

---

## Backend API Reference (`backend/main.py` — 28 REST + 1 WebSocket)

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Verifies service status, seed destination count, and SQLite tables |
| `GET` | `/api/destinations` | Returns regional hubs from `north_bengal_seed.json` |
| `GET` | `/api/corridors` | Returns hill corridor definitions from the seed dataset |
| `GET` | `/api/stays-dining` | Returns stays and dining recommendations from the seed dataset |
| `GET` | `/api/transport` | Returns regional transport options from the seed dataset |
| `GET` | `/api/emergency-directory` | Returns regional emergency helpline numbers |
| `POST` | `/api/plan/vibe` | Parses a natural-language prompt and generates 3+ trip options |
| `POST` | `/api/plan/budget-options` | Generates 3+ trip options from explicit budget/group constraints |
| `POST` | `/api/budget/recalculate` | Recalculates shared fixed vs. per-person costs and vehicle tier |
| `POST` | `/api/expenses` | Adds an expense entry to a room ledger in SQLite |
| `GET` | `/api/expenses/{room_code}` | Lists all expenses recorded for a room code |
| `DELETE` | `/api/expenses/{expense_id}` | Deletes an expense entry by ID |
| `GET` | `/api/expenses/{room_code}/settlement` | Computes who owes whom across room members |
| `GET` | `/api/trending-picks` | Returns F21 Hot Picks ranked by SQLite selection counts and proximity |
| `POST` | `/api/trending-picks/record` | Records a destination selection into `plan_selections` |
| `POST` | `/api/routes/plan` | Computes primary + 2 alternate hill routes with optional blocked corridor |
| `GET` | `/api/routes/enroute` | Returns curated en-route food stops, stays, and local cab stands |
| `POST` | `/api/routes/replan` | Re-plans remaining trip days after landslide, fog, pace, or budget shift |
| `POST` | `/api/checklist/generate` | Generates season-, altitude-, and age-aware packing and permit items |
| `POST` | `/api/rooms/create` | Creates a persistent SQLite trip room and returns its room code |
| `GET` | `/api/rooms/{room_code}` | Fetches a saved trip room, members, and checklist state |
| `POST` | `/api/rooms/{room_code}/join` | Adds a crew member with origin town to an existing trip room |
| `PUT` | `/api/rooms/{room_code}/checklist` | Persists updated packing/permit checklist items for a room |
| `GET` | `/api/nearby-safety` | Queries Overpass API (with seed fallback) for nearby hospitals, police, washrooms |
| `POST` | `/api/meetup` | Computes fairest hangout cafe or trip rally hub across friend origins |
| `GET` | `/api/weather-pack` | Fetches Open-Meteo forecast, Golden Window, cash buffer, and packing tips |
| `POST` | `/api/itinerary/details` | Generates day plans, WB/SK border alert, NJP return buffer, and Stay+Dine combos |
| `POST` | `/api/export-pdf` | Streams a formatted multi-section ReportLab PDF Trip Pass |
| `WS` | `/ws/rooms/{room_code}` | Real-time room presence, state sync, `SOS_TRIGGERED`, and `SOS_RESOLVED` |

---

## Local Setup & Quick Start

### Prerequisites
- Python 3.10+ with a virtual environment at `D:\Pothik\.venv` (or `venv` / `backend\.venv`)
- Node.js 18+ and `npm`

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

Optional: copy `backend\.env.example` to `backend\.env` and set `GEMINI_API_KEY` if you want live Gemini vibe parsing (the deterministic parser runs automatically if no key is set).

### One-Click Startup (`start_pothik.ps1`)
From `D:\Pothik` in PowerShell:
```powershell
.\start_pothik.ps1
```
This opens two PowerShell windows:
- **Backend (FastAPI):** `http://127.0.0.1:8000` (API docs at `http://127.0.0.1:8000/docs`)
- **Frontend (Vite):** `http://localhost:5173`

### Manual Startup (Two Terminals)
Terminal 1 (Backend):
```powershell
cd D:\Pothik\backend
D:\Pothik\.venv\Scripts\python.exe -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```
Terminal 2 (Frontend):
```powershell
cd D:\Pothik\frontend
npm run dev
```

---

## 60-Second Judge Demo Walkthrough

1. **Verify Readiness (`0-10s`):** Check the `API Ready` and `Offline Cached` pills in the top header, inspect `01 Explore` F21 **Hot Picks** (`Calm Picks` / `Nearby Quick`), or test a natural-language prompt.
2. **Preset 1 — `Darjeeling 3-Friend Split` (`10-25s`):** Click the first preset below the header to open `03 Budget & Split` with Bratin (Siliguri), Rohan (Bagdogra), and Ananya (NJP), log an expense, then open **Fair Meet-Up** to plot the midpoint on Leaflet.
3. **Preset 2 — `Gangtok NH10 Detour` (`25-45s`):** Click the second preset to jump to `02 Routes & Plan`. Click **Simulate Block** on NH10 to switch map polylines to **Kalimpong - Pedong - Reshi**, toggle **Stay + Dine Combo Only**, lock Day 1, and run **Mid-Trip Live Re-Planner**.
4. **Preset 3 — `Sikkim Permit & Crew Pack` (`45-60s`):** Click the third preset for `04 Crew & Pack` showing live weather, Kanchenjunga Golden Window, Sikkim non-Aadhaar permit alerts, shared room sync, and **Download PDF Trip Pass (ReportLab)**. Finish by opening **Why This Plan?** and triggering **SOS** to show live GPS alert + safety POIs.
