---
name: pothik-neuro-symbolic-rules
description: "Deterministic neuro-symbolic constraint validation, Northern West Bengal, Dooars, and Sikkim regional rulesets, Open-Meteo proactive disruption triggers, and canonical Field Verification Strip presentation rules for Pothik V2. Do not use for IndexedDB sync, UPI QR rendering, or paid/LLM-authoritative math."
---

# Pothik Neuro-Symbolic Constraint Rules & Regional Verification

Apply when building or modifying `backend/data/regional_constraints.json`, `backend/constraint_validator.py`, `backend/planner_engine.py`, `backend/route_engine.py`, `backend/logistics_pdf_engine.py`, `backend/schemas.py`, `frontend/src/components/SemanticBadges.jsx`, `frontend/src/components/RouteLiveTab.jsx`, or `frontend/src/components/ExplainableDrawer.jsx`.

## 1. Strict Neuro-Symbolic Separation Invariant

- **LLM Responsibility (Stochastic Only):** Gemini free tier extracts structured natural-language user intent (origin, destination, days, travelers, vibe, diet, budget phrasing) and optional plain-English phrasing.
- **Python Responsibility (System of Record):** Deterministic Python (`backend/constraint_validator.py` backed by `backend/data/regional_constraints.json` and `backend/data/north_bengal_seed.json`) plus verified live open APIs (OSRM, Photon, Overpass, Open-Meteo) own every coordinate, distance, driving ETA, budget calculation (strictly INR), checkpost/permit legality check, acclimatization check, and disruption trigger.
- **Human-in-the-Loop Gate:** Proactive triggers (`POST /api/routes/proactive-check`) and constraint auto-adjustments only preview changes and INR deltas. Never auto-mutate an active itinerary, corridor selection, or locked completed day without explicit user confirmation.
- **Zero-Cost & Zero-Emoji Invariant:** No paid compliance/weather/map APIs, no emojis in warnings or badges, and no developer telemetry strings in user-facing copy.

## 2. Verified Regional Ruleset Domains (North Bengal, Dooars & Sikkim)

Encode these domains as structured, versioned JSON data in `backend/data/regional_constraints.json` so every validation check cites explicit rules rather than hardcoded prose:

1. **Border Checkposts & Taxi-Union Handoffs (`WB` / `SK`):**
   - Track operational hours for **Rangpo** and **Melli** checkposts (West Bengal to Sikkim crossings).
   - Enforce a mandatory **+45 minute** buffer (`time_buffer_mins: 45`) whenever crossing `WB` <-> `SK` to account for vehicle handoff (`WB` plate to `SK` local taxi) and permit/ID verification queues.
   - Flag late departures that arrive at checkposts near or after closing windows.

2. **Sikkim Protected Area Permits (PAP / RAP) & ID Compliance:**
   - Apply to Tsomgo Lake, Nathula Pass, Lachung, Lachen, Yumthang, Gurudongmar, Zuluk, and other restricted East/North Sikkim zones.
   - Enforce a **24-hour minimum lead-time rule** before departure for permit processing.
   - Flag **Nathula Pass Monday and Tuesday closures** deterministically from travel dates/day-of-week.
   - Require **non-Aadhaar government photo IDs** (Voter ID, Passport, or Driving License) plus passport-size photographs; warn explicitly that Aadhaar alone is rejected for Sikkim border/protected-area permits.

3. **Dooars Forest Safari Shifts:**
   - Validate arrival and activity timing against morning and afternoon safari entry windows for **Gorumara** and **Jaldapara** (Lataguri / Dooars belt).
   - Prevent impossible same-day plain-to-safari bookings that miss gate cutoffs.

4. **Age-Calibrated Daily Hill Driving Caps & Dusk Cutoffs:**
   - Enforce daily mountain road-driving caps by `age_group`:
     - `Youth`: **7.0 hours** max (warn above daylight safety target of **6.5 hours**)
     - `Family`: **5.5 hours** max
     - `Seniors`: **4.5 hours** max
   - Target daylight hill transit **<= 6.5 hours** across all profiles.
   - Evaluate estimated arrival hour against seasonal sunset/dusk cutoffs (earlier in winter months across Eastern Himalayan valleys). Flag post-dusk hill transit with concrete morning departure remediation (e.g., shift departure to `06:30 IST`).

5. **High-Altitude Acclimatization Step Validation:**
   - Track destination elevations in meters (plains `< 500m`, mid-hills `500m-2200m`, high-altitude `> 2500m`).
   - Flag direct same-day ascents jumping straight into extreme altitude without an intermediate rest night — e.g., **Gangtok (~1,650m) -> Lachen (~2,750m) acclimatization night before Gurudongmar (~5,430m)** — and recommend inserting a buffer night.

6. **Proactive Open-Meteo & Delay Trigger Thresholds (`POST /api/routes/proactive-check`):**
   - **Monsoon / Landslide Risk:** Rainfall **`> 12 mm/hr`** or WMO thunderstorm / heavy-rain codes -> recommend `landslide` disruption mode with vetted bypass corridor.
   - **Visibility / Cloud Window:** Heavy cloud cover or low visibility thresholds -> recommend `weather_fog` indoor/cultural swap or Golden Window timing adjustment.
   - **Corridor Delay Slippage:** Actual or projected delay **`> 45 mins`** -> raise post-dusk hill driving warning and pace/arrival advisory.
   - Compute every proposed swap's **per-person INR budget delta** deterministically via `budget_engine.py` (never LLM estimates).

## 3. Typed Output Contract (`ConstraintValidationReport`)

Every validation endpoint (`/api/plan/vibe`, `/api/plan/budget-options`, `/api/routes/plan`, `/api/itinerary/details`, `/api/routes/replan`) attaches a backward-compatible `constraint_report` object:

- `status`: `"verified" | "advisory" | "violation"`
- `checks_passed`: array of concise verified rule badges
- `warnings`: array of objects containing:
  - `code` (stable uppercase token, e.g., `PERMIT_LEAD_TIME_SHORT`)
  - `severity` (`"advisory" | "violation"`)
  - `title` (concise plain-language heading)
  - `reason` (exact deterministic numbers/hours/elevations)
  - `remediation` (concrete next step)
  - `time_buffer_mins` (integer minutes, `0` if none)
- `auto_adjustments`: array of concrete, previewable suggestions (departure shift, acclimatization night, checkpost buffer).

Keep all existing API response keys intact for backward compatibility with `frontend/src/api.js`.

## 4. UI Presentation Contract (Field Verification Strip)

- Render a flat, calm editorial **Field Verification Strip** in `RouteLiveTab.jsx` and mirror the full rule breakdown inside `ExplainableDrawer.jsx` ("Why This Plan?").
- Use ONLY the canonical 60-30-10 palette tokens:
  - Verified (`status === "verified"`): Darjeeling First-Flush **`#1B5E3F`**
  - Advisory (`status === "advisory"`): Burnished Muga Gold **`#C97A1B`**
  - Hard Violation (`status === "violation"`): Vermilion **`#B83227`**
  - Surface / Ink: `#FBF9F4`, `#F1ECE1`, `#132625`, `#3B5250`
- Use `Newsreader` for titles, `Manrope` for explanation copy, and `IBM Plex Mono` (`tabular-nums`) for hours, elevations, buffers, and INR deltas.
- Enforce `>= 44px` mobile touch targets at `360px-430px` widths, zero emojis, zero `border-l-4` rounded-card clichés, and full compatibility with `highContrast` and `reduceMotion`.
