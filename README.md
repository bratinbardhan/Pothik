# Pothik — Adaptive Hill & Local Travel Companion

Built by **Team CHRONEMICS'** for **Vibe Code 1.0** (Project Theme 03: Smart Local Travel Planner).

Pothik is a budget-first, terrain-resilient trip planner grounded in **North Bengal, Dooars, and Sikkim** (Siliguri, Bagdogra, NJP, Darjeeling, Kurseong, Mirik, Kalimpong, Lava, Lataguri/Dooars, Gangtok, Pelling, and regional alpine hubs). Unlike generic single-path travel apps, Pothik handles landslide corridor detours, state taxi union handoffs (`WB` vs. `SK` plates), shared-vs-variable group cost splits, Sikkim permit compliance, and offline recovery on a 100% free technology stack.

---

## Core Capabilities (4-Tab Workspace)

### 01 Explore (`ExploreTab.jsx` + `HotPicksStrip.jsx`)
- **Layman Vibe Prompt Intake (F01):** Parses natural-language requests (e.g., `"3 friends from Siliguri for 3 days under 12000"`) via Gemini API free tier with a deterministic regional Python fallback (`planner_engine.py`).
- **Budget-First 3+ Option Generator (F02, F03):** Produces within-budget regional trips tailored by headcount, days, origin, age profile (`Youth`, `Family`, `Seniors`, `Mixed`), and food preference.
- **Hot Picks & Nearby Travel Pulse (F21):** Ranks regional hubs in SQLite (`plan_selections`) combined with origin-proximity and rush-window scoring, with one-click map and budget sync (`trending_engine.py`).

### 02 Routes & Plan (`RouteLiveTab.jsx` + `PothikMap.jsx`)
- **Primary + 2 Vetted Hill-Bypass Routes (F08):** Generates 3 corridor options per destination (e.g., **NH10** arterial via Sevoke/Rangpo, **Rohini Road** via Kurseong, **NH110** via Tindharia, **Pankhabari** steep hairpins, **Peshok Tea Ridge**, **Kalimpong-Pedong-Reshi**, and **Gorubathan-Lava** forest bypass) rendered as color-coded Leaflet `L.layerGroup` polylines.
- **One-Click Landslide / Roadblock Detour (F09):** Flags a blocked corridor and switches active map routes, ETAs, slope/clearance notes, and risk tags.
- **En-Route Stops, Stays & WB/SK Alerts (F10, F12, F14):** Surfaces viewpoints, tea estates, monasteries, stays/dining, and West Bengal / Sikkim taxi union handoff warnings.
- **Mid-Trip Live Re-Planner (F05):** Recalculates remaining-day logistics when disrupted by landslides, heavy fog/rain, fatigue/senior pace, or budget tightening (`route_engine.py`).

### 03 Budget & Split (`BudgetSplitTab.jsx`)
- **Shared Fixed vs. Per-Person Variable Engine (F04, F13):** Separates shared stay and vehicle-tier transport costs (`Shared Sumo`, `Reserved Hatchback/Sedan`, `High-Clearance Hill SUV`, `Tempo Traveller`) from per-head meal and activity costs (`budget_engine.py`).
- **Expense Ledger & Settlement Tracker (F07):** Persists group expenses per room code in SQLite (`expenses`) and computes minimum peer-to-peer settlement balances.

### 04 Crew & Pack (`CrewPackTab.jsx`)
- **Persistent Shared Trip Rooms (F04):** Creates and joins SQLite-backed trip rooms (`trip_rooms` with generated codes such as `GAN-1234`), syncing destination, crew roster, trip days, and checklist progress across tabs (`crew_engine.py`).
- **Smart Packing & Sikkim Permit Compliance (F16, F17):** Generates altitude-, season-, and age-aware packing lists and flags Sikkim PAP/RAP permit lead times plus non-Aadhaar ID requirements (Voter ID, Passport, or Driving License).
- **Offline Brief Export (F19):** Downloads a plain-text offline trip brief and opens a print-ready summary view for low-signal hill stretches.

### Demo Resilience & Map Workspace (`App.jsx` + `ErrorBoundary.jsx`)
- **Live Backend Health Pill:** Polls `GET /api/health` on mount and displays `API Ready` (with seed hub count) or `API Offline` in the sticky header.
- **Workspace ErrorBoundary:** Isolates runtime UI errors inside a styled recovery card with a one-click `Reset View` button.
- **Quick Demo Presets Strip:** One-click scenario buttons directly below the header to jump straight into key workflows during live demos.

---

## Architecture & Tech Stack

| Layer | Technology | Role in Pothik |
|---|---|---|
| Backend API | Python, FastAPI (`0.115.6`), Uvicorn (`0.34.0`), Pydantic (`2.10.4`) | REST endpoints, schema validation, CORS, lifespan DB bootstrap |
| Persistence | SQLite (`backend/pothik.db`) | Stores `trip_rooms`, `room_members`, `expenses`, `sos_events`, `plan_selections` |
| Seed Grounding | `backend/data/north_bengal_seed.json` | Offline-safe regional hubs, corridors, stays/dining, transport, and emergency POIs |
| LLM & HTTP | Gemini API Free Tier (`httpx 0.28.1`, `python-dotenv 1.0.1`) | Optional natural-language vibe parsing with deterministic Python fallback |
| Routing | OSRM Public API + Regional Hill Polyline Fallback | 4s timeout road snapping falling back to curated corridor waypoints |
| Frontend UI | React (`19.3.1`), Vite (`8.4.0`), Tailwind CSS (`4.3.5`), Lucide React (`1.89.0`) | Responsive split-screen workspace with zero-emoji SVG iconography |
| Interactive Map | Leaflet (`1.9.4`), `react-leaflet` (`5.0.0`), OpenStreetMap Tiles | Custom `L.divIcon` hub markers and active/open/blocked corridor polylines |
| PDF Support | ReportLab (`4.2.5`) | Installed backend dependency for PDF Trip Pass generation |

---

## Backend API Reference (`backend/main.py`)

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Verifies service status, seed destination count, and SQLite tables |
| `GET` | `/api/destinations` | Returns regional hubs from `north_bengal_seed.json` |
| `GET` | `/api/corridors` | Returns hill corridor definitions from the seed dataset |
| `GET` | `/api/stays-dining` | Returns stays and dining recommendations from the seed dataset |
| `GET` | `/api/transport` | Returns regional transport options from the seed dataset |
| `GET` | `/api/emergency-directory` | Returns regional emergency numbers and essential POIs |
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
| `GET` | `/api/routes/enroute` | Returns curated en-route viewpoints, stops, and stays for a destination |
| `POST` | `/api/routes/replan` | Re-plans remaining trip days after a landslide, fog, pace, or budget shift |
| `POST` | `/api/checklist/generate` | Generates season-, altitude-, and age-aware packing and permit items |
| `POST` | `/api/rooms/create` | Creates a persistent SQLite trip room and returns its room code |
| `GET` | `/api/rooms/{room_code}` | Fetches a saved trip room, members, and checklist state |
| `POST` | `/api/rooms/{room_code}/join` | Adds a crew member with origin town to an existing trip room |
| `PUT` | `/api/rooms/{room_code}/checklist` | Persists updated packing/permit checklist items for a room |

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

1. **Verify Readiness (`0-10s`):** Check the `API Ready` pill in the top header and glance at the `01 Explore` F21 **Hot Picks** strip or enter a prompt like `"Darjeeling for 3 friends, 3 days, 12000"`.
2. **Preset 1 — `Darjeeling 3-Friend Split` (`10-25s`):** Click the first preset button below the header. Pothik jumps to `03 Budget & Split` with Bratin (Siliguri), Rohan (Bagdogra), and Ananya (NJP) over 3 days, showing fixed stay/cab splits vs. variable meals and live SQLite expense settlement.
3. **Preset 2 — `Gangtok NH10 Detour` (`25-45s`):** Click the second preset button. Pothik switches to `02 Routes & Plan` focused on Gangtok. Click **Mark Blocked / Detour** on NH10 to watch the map switch to the **Kalimpong - Pedong - Reshi** bypass polyline and inspect the mid-trip re-planner.
4. **Preset 3 — `Sikkim Permit & Crew Pack` (`45-60s`):** Click the third preset button. Pothik opens `04 Crew & Pack` with Sikkim non-Aadhaar permit reminders, altitude-aware packing checkboxes, persistent room code sync, and offline brief export.
