# Pothik V2.6 — Adaptive Hill & Local Travel Companion

Pothik is an offline-first regional travel planner built for Northern West Bengal, the Dooars, and Sikkim (Siliguri, Darjeeling, Kurseong, Mirik, Kalimpong, Lataguri, Gangtok, Pelling, and high-altitude passes). It pairs deterministic Himalayan travel rules with live open-data routing, local-first room sync, zero-storage UPI settlement, and printable A4 Field Dossier PDFs.

**Team:** CHRONEMICS' | **Repository:** https://github.com/bratinbardhan/Pothik.git | **Version:** `2.6.0`

## Core V2 Capabilities (F22-F26)

- **F22 — Deterministic Regional Constraint Validator:** Evaluates `regional_constraints.json` via `constraint_validator.py` with zero LLM override. Checks WB-Sikkim Rangpo/Melli taxi-union handoffs, Inner Line / PAP permit lead times, Nathula closure days, seasonal IST dusk cutoffs, altitude acclimatization pacing, Dooars monsoon closures, and Bagdogra/NJP return transit buffers.
- **F23 — Local-First Offline Sync:** Runs SQLite in `WAL` mode with `busy_timeout`, idempotent `room_ops` batch ingestion (`POST /api/rooms/{room_code}/sync-ops`, bounded to `<= 100` ops), and `client_uuid` expense deduplication. On the client, Dexie v4 (`offlineStore.js`) and `syncEngine.js` queue offline room edits safely with WebSocket echo suppression and Safari/iOS resilience.
- **F24 — Proactive Disruption & Weather Trigger Engine:** Exposes `POST /api/routes/proactive-check` backed by read-only Open-Meteo lookups (4s timeout with calm fallback). Flags landslide/heavy-rain bypasses, fog/cloud Golden Window shifts, and dusk arrival slippage with deterministic INR deltas. Route changes always require explicit human confirmation before applying.
- **F25 — Bounded Offline Corridor Map Packs & Zero-Storage UPI Settlement QR:** Caches corridor tiles inside `pothik-corridor-tiles-v1` (`<= 160` tiles, zoom `10..12`, concurrency `4`) served Cache-First by the Service Worker. Settlement rows generate ephemeral client-only `upi://pay` SVGs (`upiQr.js` + `qrSvg.js`) in canonical INR (`2dp`) with zero VPA storage or outbound calls.
- **F26 — High-Trust Printable Field Dossier PDF:** Generates zero-network A4 briefs via ReportLab (`POST /api/dossier/export`, bounded to `<= 45` itinerary entries) containing route profiles, bypass corridors, constraint warnings, proactive advisories, room crew/checklist/INR settlement state, and static emergency helplines. Includes an offline `@media print` screen fallback for instant browser printing.

## Production Security & Deployment (Vercel + Render)

- **Backend (Render — FastAPI + SQLite WAL):**
  - Pure ASGI `SecurityHeadersMiddleware` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=(self)` across HTTP responses (including preflight `OPTIONS`, `422`, `429`, and PDFs) without affecting WebSockets.
  - **CORS (`ALLOWED_ORIGINS`):** Comma-separated allowlist merged with localhost dev (`5173`, `4173`), `https://pothik-planner.vercel.app`, and `https://*.vercel.app`. Wildcard `"*"` is explicitly rejected so `allow_origins=["*"]` is never paired with `allow_credentials=True`.
  - **Rate Limiting (`POTHIK_DISABLE_RATE_LIMIT`):** Thread-safe, memory-bounded (`2048` LRU buckets) per-IP sliding-window guard enforcing `30 req/min` on `POST /api/dossier/export` and `60 req/min` on `POST /api/rooms/{room_code}/sync-ops` and `POST /api/routes/proactive-check`, returning HTTP `429` with `Retry-After`. Set `POTHIK_DISABLE_RATE_LIMIT=1` only when intentionally bypassing locally.
  - **Readiness Probe (`GET /api/health`):** Runs `SELECT 1`, checks `PRAGMA journal_mode`, and reports `"version": "2.6.0"`, `"journal_mode": "wal"`, `seed_destinations`, SQLite `tables`, and all 5 V2 feature flags (`F22_constraints` through `F26_field_dossier_pdf`).
- **Frontend (Vercel — React + Vite + Tailwind):**
  - Configure `VITE_API_BASE_URL` to point to the Render FastAPI base URL.
  - Uses the canonical 60-30-10 editorial palette (`#FBF9F4` canvas, `#F1ECE1` parchment, `#132625` ink, `#3B5250` muted, `#1B5E3F` emerald, `#C97A1B` muga gold, `#B83227` vermilion).
- **Zero-VPA Privacy Guarantee:** UPI VPAs exist solely in transient React component state during QR preview and are never persisted to SQLite (`trip_rooms`, `room_members`, `expenses`, `room_ops`, `sos_events`), Dexie, localStorage, server logs, or exported PDFs.

## Local Development & Verification Commands

### Backend
```powershell
cd backend
uvicorn main:app --reload --port 8000
```

From the repository root, run the full offline pytest suite (including V2.6 release hardening):
```powershell
pytest backend/tests/ -v
```

### Frontend
```powershell
cd frontend
npm install
npm run dev
npm run build
```

## Project Documentation

- Engineering log: [chronemics_vibe_code_1_0_log.md](chronemics_vibe_code_1_0_log.md)
- Live readiness check: `GET /api/health`
