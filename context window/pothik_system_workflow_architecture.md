# Pothik — Adaptive Hill & Local Travel Companion | System Workflow & Architecture

**Team:** CHRONEMICS'
**Event:** Vibe Code 1.0 -> V1.5 Production -> V2 Research-Backed Evolution
**GitHub Repo:** https://github.com/bratinbardhan/Pothik.git
**Live Deployment:** https://pothik-planner.vercel.app

This document defines the end-to-end user journey, verified V1.5 backend/frontend architecture, neuro-symbolic grounding rules, and the V2 local-first sync protocol so any developer or AI coding agent can maintain strict architectural consistency.

---

## 1. Core User Flow (4 Workspace Tabs + Persistent Utilities + V2 Execution Mode)

```text
[Hero Landing & Live Location Bar]
  Origin GPS / Debounced Photon Search + INR Budget Slider + Travelers Stepper
        |
        v
[01 Explore (ExploreTab.jsx + HotPicksStrip.jsx)]
  Layman Vibe Prompt OR Structured Controls (Budget Cap, Count, Age, Diet)
        |
        v
  planner_engine.py (Gemini Free Tier JSON + Deterministic Python Fallback)
  -> Strict INR Budget-Ceiling 3-Tier Options + F21 Hot Picks Pulse
        |
        v
[02 Routes & Plan (RouteLiveTab.jsx + PothikMap.jsx + PothikMap3D.jsx)]
  Interactive 2D Street / 2D Topo (Leaflet) + Lazy 3D Terrain (MapLibre Terrarium DEM)
  - Primary Corridor + 2 Vetted Hill-Bypass Alternates (OSRM + Seed Fallbacks)
  - One-Click "Landslide / Route Blocked" Detour + En-Route Stops
  - Day-by-Day Plan (Best Hours, Rush Badges, Destination-Locked Stays + Dine)
  - Guided Mid-Trip Live Re-Planner (Lock Completed Days, Adapt Remaining)
  - [V2] Hard Constraint Validator Gate (Permits, Drive-Hour Caps, Acclimatization)
  - [V2] Proactive Open-Meteo Rain/Fog Threshold Re-Plan Prompts
        |
        v
[03 Budget & Split (BudgetSplitTab.jsx)]
  budget_engine.py (Strict INR-Canonical Backend; Frontend formatMoney() Display)
  - Shared Fixed Costs (Cab/Rooms) vs. Per-Person Variable Costs (Food/Tickets)
  - 3-Tier Adaptive Fitting + Honest Shortfall Recovery
  - SQLite Expense Ledger + Minimum Peer-to-Peer Settlement
  - [V2] Unlimited Offline Expense Logging + One-Tap UPI (upi://pay) Settlement
        |
        v
[04 Crew & Pack (CrewPackTab.jsx + WellnessCareSection.jsx)]
  - Persistent SQLite Trip Rooms (6-char code) + WebSocket Peer Presence
  - Open-Meteo Mountain Weather, Golden Window & Sikkim PAP/RAP Non-Aadhaar Alerts
  - Custom Vector-Watermarked ReportLab PDF Trip Pass (pdf_engine.py)
  - [V2] One-Tap Offline Trip Capsule (IndexedDB + PMTiles) & Adaptive "Right Now" Mode
```

### Persistent Utilities & Platform Shell
1. **Group Trip Room & Guest Access:** Create/join a 6-character room code so every friend's phone stays synced in real time (`[V2]` supports zero-account guest web links for viewing, voting, and splitting).
2. **Fair Meet-Up Solver (`DockedUtilities.jsx`):** Centroid-filtered OSRM Table solver ranking fair hangout cafes or a single Trip Rally Hub with per-friend ETAs.
3. **Persistent SOS & Wellness Care (`DockedUtilities.jsx`, `WellnessCareSection.jsx`):** One-tap SOS broadcasting live `watchPosition` GPS to room peers, regional emergency numbers, and 3-mirror Overpass nearby hospitals, police, and clean washrooms (`[V2]` adds pure-black `<10%` Battery Survival Card).
4. **Why This Plan? Drawer (`ExplainableDrawer.jsx`):** Collapsible reasoning panel explaining budget, headcount, corridor, and safety rationale.
5. **Accessibility & Preferences (`PreferencesContext`):** Top-bar display currency switcher (backend remains INR-canonical), elderly controls, `highContrast`, `reduceMotion`, and guarded voice narration.

---

## 2. Verified V1.5 Backend & Data Architecture

```text
Frontend (React + Vite + Tailwind + Leaflet + MapLibre + Three.js + PWA sw.js)
   |
   |-- REST (JSON) -------> FastAPI Backend (/backend/main.py)
   |                          |-- planner_engine.py        (Gemini + Deterministic Vibe/Cap Filter)
   |                          |-- budget_engine.py         (Strict INR Ceiling, 3-Tier Split, Ledger)
   |                          |-- route_engine.py          (3 Corridors, Landslide Bypass, Re-Planner)
   |                          |-- geo_live_engine.py       (TTL-Cached Photon, OSRM, 3-Mirror Overpass)
   |                          |-- crew_engine.py           (Trip Rooms, Packing, Sikkim Permits)
   |                          |-- collab_safety_engine.py  (Fair Meet-Up Centroid, SOS Logging)
   |                          |-- logistics_pdf_engine.py  (Open-Meteo Weather, Itinerary Logistics)
   |                          |-- pdf_engine.py            (Watermarked ReportLab PDF, Windows IST)
   |                          |-- trending_engine.py       (F21 Hot Picks & Proximity Pulse)
   |                          |-- auth_engine.py           (Trail Pass pbkdf2_hmac + SQLite Sessions)
   |                          |-- [V2] constraint_validator.py (Hard Permit/Drive-Hour/Border Gate)
   |
   |-- WebSocket ---------> /ws/rooms/{room_code}
                              |-- ROOM_STATE_SYNC          (Roster, Plan, Corridor, Expenses, Checklist)
                              |-- SOS_TRIGGERED            (Member Name, Live Lat/Lng, Accuracy)
                              |-- SOS_RESOLVED             (Clears Emergency State)
                              |
                              v
                            SQLite Database (/backend/pothik.db)
                              Tables: trip_rooms, room_members, expenses, sos_events,
                                      plan_selections, users, sessions
                            + /backend/data/north_bengal_seed.json (Verified Ground Truth)
```

### Strict Neuro-Symbolic Grounding Invariant
* **LLM Responsibility (Stochastic):** Natural-language intent extraction (`planner_engine.py`), plain-English phrasing, and "Why This Plan?" narrative explanations.
* **Deterministic / API Responsibility (System of Record):** All coordinates, road polylines, distances, driving ETAs, budget arithmetic (strictly INR), weather thresholds, permit cutoff legality, and emergency numbers MUST come from Python logic, verified mapping/weather APIs, or `north_bengal_seed.json`. Never allow an LLM to hallucinate math, geography, or compliance rules.

---

## 3. Multi-Phone Sync, SOS & V2 Local-First Reconciliation Protocol

### Current V1.5 Real-Time Sync
1. Host creates a Trip Room -> Backend generates a 6-character code (e.g., `GAN-4821`) and persists it in SQLite (`trip_rooms`).
2. Peers join via room code or shareable link; mutations broadcast `ROOM_STATE_SYNC` over `/ws/rooms/{room_code}` with ref-guarded snapshot checks to prevent feedback loops.
3. **SOS Trigger:** Distressed member taps **SOS** -> Browser runs `navigator.geolocation.watchPosition` (with corridor fallback) -> emits `SOS_TRIGGERED` -> all connected peers display a high-contrast alert banner, pulsing crimson map pin, and tap-to-dial / WhatsApp / SMS GPS fallback links.

### V2 Local-First Offline Upgrade (`F22`)
To survive NH10 and North Sikkim cellular dead zones without data loss or last-write-wins overwrites:
1. **IndexedDB Local Store:** Mirror active trip state, itinerary, packing checklist, and expense entries in IndexedDB (superseding brittle `localStorage`-only caching).
2. **Idempotent Operation Queue (Outbox):** Offline edits (adding an expense, toggling a checklist item, logging a corridor note) append timestamped, client-UUID-tagged operations to an IndexedDB outbox.
3. **Conflict-Safe Reconnect:** When `NetworkStatusBanner` detects restored connectivity, the client flushes queued operations idempotently to FastAPI/WebSockets so concurrent offline edits from multiple phones merge cleanly without clobbering peer changes.
4. **Offline Vector Map Capsule:** Pre-cache open regional vector tiles (PMTiles / MapLibre cache) alongside the encrypted/local itinerary bundle so maps remain pan-and-zoomable with zero signal.

---

## 4. Git & AI Agent Handoff Workflow
* **Reading Order for New Sessions:** Always read `AGENT_CONTEXT.md` first, followed by `project_specification_features.md`, `coding_phases_execution_plan.md`, and `.agents/skills/`.
* **Micro-Slice Discipline:** Execute one scoped V2 slice at a time (`V2.1` through `V2.6`), verify builds and tests, and commit cleanly before starting the next slice.
* **Mandatory Append-Only Logging:** Every completed coding prompt must append exactly one concise row (under 15 words per cell, `HH:MM IST`, zero emojis) to `chronemics_vibe_code_1_0_log.md`.