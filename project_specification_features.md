# Pothik — Adaptive Hill & Local Travel Companion (Project Specification)

**Team:** CHRONEMICS'
**Event:** Vibe Code 1.0 (Prompt-Based Engineering Competition)
**GitHub Repo:** https://github.com/bratinbardhan/Pothik.git
**Theme:** Smart Local Travel Planner (Project Theme 03)
**Core Challenge:** Develop a travel planner that suggests destinations, routes, itineraries, and estimated travel budgets.
**Regional Focus:** Northern West Bengal, Dooars, and Sikkim (Siliguri, Bagdogra, Mirik, Kurseong, Darjeeling, Kalimpong, Lava/Rishyap, Lataguri/Dooars, Gangtok, Pelling, Namchi).

---

## 1. Problem Context & Societal Gaps Solved
Generic travel apps fail in terrain-sensitive regional travel because they assume static itineraries, single-path highways, fixed traveler counts, and uninterrupted mobile networks. This platform addresses five specific regional gaps:
1. **Landslide & Terrain Volatility:** Primary corridors (NH-10, NH-110) face frequent monsoon slips, fog, and steep-grade restrictions requiring pre-vetted hill bypasses.
2. **Mid-Trip Group Chaos:** Real trips change midway—friends join or drop out, stays extend, or weather shifts—requiring live recalculation without rebuilding from scratch.
3. **Fragmented Logistics:** Travelers juggle 5+ apps for routing, stays, food, local cabs, weather, and expense splitting.
4. **Multi-Origin Coordination:** Friends living in different towns lack a road-time fair midpoint solver for hangouts or trip rally points.
5. **Local Micro-Logistics & Safety:** State taxi union boundaries (`WB` vs. `SK` plates), Sikkim permit rules (non-Aadhaar ID requirements), scarcity of verified clean washrooms, and dead-signal emergency risks.

---

## 2. 100% Free Technology Stack (Zero API Spend)
Aligned strictly with the competition brief (`Python`, `Maps API`, `LLM API`, `Web development`) without paid billing accounts:
* **Backend:** Python, FastAPI, Uvicorn, SQLite, FastAPI WebSockets (multi-phone sync & SOS), ReportLab (PDF Trip Pass generation).
* **Frontend:** React (Vite), Tailwind CSS, Lucide React (SVG icons only, zero emojis), Leaflet + `react-leaflet` (OpenStreetMap / OpenTopoMap tiles).
* **LLM API:** Google AI Studio — Gemini API Free Tier (structured JSON output) with deterministic Python fallback.
* **Geospatial & Routing:** OpenRouteService (ORS) Free Plan (road-snapped directions, waypoint forcing, elevation, Matrix API) + OSRM fallback.
* **POIs & Geocoding:** Photon / Nominatim (OSM) + Overpass API (`hospital`, `police`, `toilets`) backed by a verified local seed JSON.
* **Weather:** Open-Meteo API (free, no key required).
* **Multi-Phone Demo Access:** Local Wi-Fi LAN or Cloudflare Quick Tunnel (`cloudflared`) for HTTPS geolocation on mobile browsers.

---

## 3. UI/UX Design System
* **Palette:** Warm parchment canvas (`#FDFBF7`), Himalayan slate (`#2A4356`) for navigation/headings, Muga ochre (`#D48822`) for primary actions/active routes, forest emerald (`#2E6F40`) for safe/verified badges, muted crimson (`#C0392B`) strictly for landslide alerts and SOS.
* **Iconography:** Crisp `lucide-react` SVG icons only. No emojis anywhere in UI, copy, or documentation.
* **Layout:** Sticky top navigation mirroring the 3-step competition flow (`01 Explore`, `02 Routes & Plan`, `03 Budget & Split`), docked triggers for `Group Room`, `Fair Meet-Up`, and persistent `SOS`, with split-screen map + workspace on desktop and thumb-friendly tabs on mobile.

---

## 4. Complete Feature Catalog (F00–F20)

### Foundational Layer
* **F00. Grounded Geospatial & Road-Snapped Mapping Engine:** All coordinates, road polylines, distances, elevation gain, and driving ETAs come from real mapping APIs and verified geospatial records—never LLM guesses.

### Module 1: AI Intake & Discovery (Step 01)
* **F01. Layman "Vibe Prompt" Intake:** Plain-language input (e.g., *"somewhere nearby with my 2 friends for 3 days"*) parsed via structured LLM JSON into editable trip constraints.
* **F02. Budget-First 3+ Option Generator:** Accepts budget, solo/group headcount, and age profile (Youth/Students, Family with Kids, Seniors, Mixed) to output at least 3 distinct within-budget trips (local spots and out-of-station getaways) with age-appropriate pacing.
* **F03. Hyper-Local North Bengal & NE Hub Focus:** Deep curated coverage of 10 regional hubs with elevation, seasonality, rush profiles, and local transport rules.

### Module 2: Dynamic Group & Live Adaptation
* **F04. Friend Group Roster & Live Budget Engine:** Multi-phone synced trip room where adding or removing members instantly recalculates shared fixed costs (cab/rooms) vs. per-person variable costs (meals/tickets) and vehicle-tier thresholds.
* **F05. Mid-Trip Live Re-Planner:** Locks completed stops and dynamically regenerates remaining itinerary, routes, departure windows, and per-person budgets when headcount, destination, or stay duration changes mid-trip.
* **F06. Multi-Origin Road-Time "Fair Meet-Up" Solver:** Uses the ORS Distance/Duration Matrix API to compute balanced hangout spots (cafes/parks) or an optimal single Trip Rally Hub (e.g., Darjeeling More, Bagdogra, Siliguri Junction) for friends starting from different locations.
* **F07. Quick Expense Split & Settle Tracker:** In-trip ledger logging who paid what, outputting automatic settlement balances per member.

### Module 3: Resilient Hill Routing & En-Route Discovery (Step 02)
* **F08. Primary + 2 Vetted Alternate Hill Routes:** Every corridor provides 1 primary road-snapped route plus 2 verified hill-bypass backups (via intermediate waypoints) with extra time, terrain/clearance notes, and risk tags.
* **F09. One-Click "Landslide / Route Blocked" Reroute:** Toggles a closure on the primary route to switch active polylines, recalculate ETAs, and swap en-route stops to the backup corridor.
* **F10. En-Route "Spots Between Destinations":** Pins curated viewpoints, tea estates, bridges, monasteries, and snack stops along whichever corridor is active.

### Module 4: All-in-One Day & Multi-Day Logistics
* **F11. Unified Single-Day & Multi-Day View:** Combines route, sightseeing order, optimal travel hours, and expected crowd/rush levels (Low / Moderate / Peak).
* **F12. Budget & Diet-Matched Stays and Dining:** Filters hotels and eateries by budget and food preference (Veg, Non-Veg, Regional), showing average stay price, average meal price, and a **"Stay + Dine Combo"** badge where both exist together.
* **F13. Local Rider & Cab Directory:** Lists Shared Sumo stands, scheduled shared SUVs, reserved cabs, and bike rentals with indicative INR fare bands and contact references.
* **F14. State Taxi Union (`WB`/`SK`) Handoff Alerts:** Automatically flags West Bengal–Sikkim border crossings where local vehicle switches are mandatory.
* **F15. Buffer-Protected Return Alerts:** Adds hill-congestion safety margins for itineraries returning to NJP Railway Station or Bagdogra Airport.

### Module 5: Readiness, Safety & Offline Resilience (Step 03 & Persistent)
* **F16. Live Weather, Elevation & Packing Assistant:** Combines Open-Meteo forecasts with elevation gain to recommend clothing layers, rain/wind gear, motion-sickness/altitude items, and cash buffers for weak-UPI hill zones.
* **F17. Golden Window & Sikkim Permit/ID Compliance Card:** Advises on Kanchenjunga visibility windows and flags Sikkim Protected Area Permit lead times and non-Aadhaar ID requirements.
* **F18. Auto-Broadcast Group SOS, Emergency Directory & Washroom Locator:** One-tap SOS activates live browser GPS (`watchPosition`) and broadcasts an instant alert + live moving map pin to all members in the Trip Room via WebSockets. Includes regional emergency numbers (`112`, `100`, `102`, `1363`, local police control rooms, BRO/Calamity desk), WhatsApp/SMS fallback, and Overpass-powered nearby hospitals, police, and clean washrooms.
* **F19. One-Click PDF Trip Pass Export & Offline Cache:** Generates a clean, downloadable multi-page PDF via FastAPI `ReportLab` (itinerary, 3 routes, budget table, stays/food, packing list, SOS directory) and caches the active plan in `localStorage` for dead-signal stretches.

### Module 6: Judge & Prompt-Engineering Edge
* **F20. Explainable AI "Why This Plan?" Drawer:** Collapsible reasoning panel explaining how budget, headcount, age group, crowd rush, and terrain shaped the recommendations.
* **F21. Hot Picks & Nearby Travel Pulse:** Live SQLite-backed (`plan_selections`) regional ranking with origin-proximity and rush-window filters plus one-click Plan This Spot map/budget sync.