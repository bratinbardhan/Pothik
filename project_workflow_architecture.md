# Pothik — Adaptive Hill & Local Travel Companion | System Workflow & Architecture

**Team:** CHRONEMICS' | **Event:** Vibe Code 1.0 | **GitHub Repo:** https://github.com/bratinbardhan/Pothik.git

This document defines the end-to-end user journey, technical data flow, multi-device sync protocol, and Git/agent handoff workflow so any developer or AI coding agent can maintain architectural consistency.

---

## 1. Core Competition User Flow (3 Primary Steps + 3 Persistent Utilities)

```text
[Step 01: Explore Destination Options]
  Layman Prompt ("3 days near Siliguri with 2 friends under 6000")
  OR Structured Controls (Budget, Solo/Group Count, Age Group, Food Pref)
        |
        v
  FastAPI + Gemini Free Tier (JSON Schema) -> 3+ Curated Options
  (Local Day Trip | Balanced Hill Escape | Scenic Offbeat)
        |
        v
[Step 02: Suggest Routes & Itineraries]
  Interactive Leaflet Map + OpenRouteService (ORS)
  - Primary Route + 2 Vetted Hill-Bypass Alternates (Real Polylines)
  - One-Click "Landslide / Route Blocked" Switch
  - En-Route Stops along Active Corridor
  - Day-by-Day Plan (Best Time, Rush Level, Stays + Dine Combos, Cab Bands)
  - Mid-Trip Live Re-Planner (Add/Remove People, Swap Place, Change Days)
  - Weather/Packing Card + Permit/WB-SK Handoff Alerts
        |
        v
[Step 03: Estimate Travel Budget & Export]
  Deterministic Python Budget Engine
  - Shared Fixed Costs (Cab/Rooms) vs. Variable Costs (Food/Tickets)
  - Live Per-Person Cost & Vehicle-Tier Thresholds
  - In-Trip Expense Split & Settle Ledger
  - One-Click PDF Trip Pass Download (ReportLab) + Offline Cache
```

### Persistent Docked Utilities (Accessible from Any Step)
1. **Group Trip Room:** Create/join a 6-character room code (or QR link) so every friend's phone stays synced in real time.
2. **Fair Meet-Up Solver:** Enter multiple friend starting locations -> ORS Matrix API computes fair hangout cafes or a single Trip Rally Hub with per-person ETAs.
3. **Persistent SOS & Essentials Drawer:** One-tap SOS broadcasting live GPS to all room members + regional emergency numbers + nearby hospitals, police, and clean washrooms.

---

## 2. Backend & Data Architecture

```text
Frontend (React + Vite + Tailwind + Leaflet)
   |
   |-- REST (JSON) -------> FastAPI Backend (/backend)
   |                          |-- /api/explore        (Gemini LLM + Seed Fallback)
   |                          |-- /api/routes         (ORS Directions + Waypoint Bypasses)
   |                          |-- /api/replan         (Mid-Trip Adaptive Engine)
   |                          |-- /api/meetup         (ORS Matrix API Fairness Math)
   |                          |-- /api/budget         (Deterministic Split & Vehicle Tiers)
   |                          |-- /api/weather-pack   (Open-Meteo + Elevation Rules)
   |                          |-- /api/nearby-safety  (Overpass API + Local Seed Fallback)
   |                          |-- /api/export-pdf     (ReportLab PDF Stream)
   |
   |-- WebSocket ---------> /ws/rooms/{room_code}
                              |-- ROOM_STATE_SYNC     (Roster, Active Plan, Route, Expenses)
                              |-- SOS_TRIGGERED       (Member Name, Live Lat/Lng, Accuracy)
                              |-- SOS_RESOLVED        (Clears Emergency State)
                              |
                              v
                            SQLite Database (rooms, members, trips, expenses, sos_events)
                            + /backend/data/north_bengal_seed.json (Verified Ground Truth)
```

### Strict Grounding Rule (Zero Hallucinations)
* **LLM Responsibility:** Natural-language intent extraction, itinerary sequencing, age/diet personalization, and "Why This Plan?" explanations.
* **Deterministic / API Responsibility:** All coordinates, road polylines, distances, driving ETAs, budget arithmetic, weather values, and emergency numbers must come strictly from Python math, mapping/weather APIs, or `north_bengal_seed.json`.

---

## 3. Multi-Phone Group Sync & Automatic SOS Protocol
1. Host clicks **Create Group Room** -> Backend generates room code (e.g., `NBG-409`) and persists state in SQLite.
2. Friends open the web app on their phones (via LAN IP or `cloudflared` HTTPS tunnel), enter their name and origin, and join `NBG-409`.
3. Any state mutation (adding/removing a friend, toggling a landslide bypass, mid-trip replanning, logging an expense) broadcasts `ROOM_STATE_SYNC` to all connected sockets.
4. **SOS Trigger:**
   * Distressed member taps **SOS** -> Browser starts `navigator.geolocation.watchPosition`.
   * Client emits `SOS_TRIGGERED` with live coordinates every few seconds.
   * All other phones immediately display a high-contrast emergency banner, play an alert tone, plot a pulsing live marker on Leaflet, and offer a one-tap route/Maps link to reach the member.
   * Fallback buttons provide direct `tel:` emergency dialing and pre-filled WhatsApp/SMS GPS sharing.

---

## 4. Git & AI Agent Handoff Workflow
* **Branching & Commits:** Commit and push to GitHub after every verified coding phase using clear messages (e.g., `feat(phase-1): scaffold fastapi, seed dataset, and leaflet shell`).
* **Context Handoff:** Whenever switching AI agents or starting a new session, attach `project_specification_features.md`, `project_workflow_architecture.md`, `coding_phases_execution_plan.md`, `future_roadmap_post_hackathon_features.md`, and `chronemics_vibe_code_1_0_log.md`.
* **Mandatory Logging:** Every prompt executed by a coding agent must append exactly 1 concise row (under 15 words per cell, IST timestamp, zero emojis) to `chronemics_vibe_code_1_0_log.md`.