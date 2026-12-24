---
name: pothik-offline-sync-upi
description: "Local-first Dexie IndexedDB outbox sync, SQLite WAL idempotency, WebSocket echo suppression, bounded offline corridor map tile caching, and privacy-first client-side UPI QR settlement rules for Pothik V2. Do not use for Gemini prompt parsing or 3D Three.js shader styling."
---

# Pothik Offline Sync, Dead-Zone Caching & UPI Settlement Rules

Apply when building or modifying `backend/db.py`, `backend/main.py`, `backend/budget_engine.py`, `backend/crew_engine.py`, `backend/trending_engine.py`, `frontend/public/sw.js`, `frontend/src/api.js`, `frontend/src/utils/offlineStore.js`, `frontend/src/utils/syncEngine.js`, `frontend/src/utils/offlineMapCache.js`, `frontend/src/utils/qrSvg.js`, `frontend/src/components/UpiSettleModal.jsx`, `frontend/src/components/PothikMap3D.jsx`, or `frontend/src/pages/AboutHelpPages.jsx`.

## 1. SQLite Concurrency & Explicit Migrations (`backend/db.py`)

- Enable `PRAGMA journal_mode=WAL;` and `PRAGMA busy_timeout=5000;` so concurrent multi-phone `sync-ops` requests do not throw `database is locked`.
- Run idempotent schema migrations using explicit `PRAGMA table_info(<table>)` inspections before `ALTER TABLE` statements.
- Never silently swallow migration failures (`except Exception: pass`) during startup; surface errors clearly in logs and automated `pytest` checks.
- Keep all SQLite monetary values strictly in **INR** (canonical backend invariant) and note the existing auth session table is named `user_sessions`.

## 2. Idempotent Outbox & Expense Identity

- Maintain a `room_ops` table keyed by `op_id TEXT PRIMARY KEY` (`op_id`, `room_code`, `op_type`, `client_id`, `client_ts`, `applied_at`).
- Add `client_uuid TEXT UNIQUE` to `expenses` so offline-created expenses have a stable identity before the server assigns an integer `id`.
- Support `EXPENSE_DELETE` by either `client_uuid` or server `id`. Before flushing queued ops, cancel matching unsynced `EXPENSE_ADD` + `EXPENSE_DELETE` pairs locally for the same `client_uuid` when possible.
- Endpoint `POST /api/rooms/{room_code}/sync-ops` accepts typed ordered operations (`EXPENSE_ADD`, `EXPENSE_DELETE`, `CHECKLIST_TOGGLE`, `MEMBER_JOIN`, `SOS_OFFLINE_PING`), skips already-applied `op_id` entries safely, and applies **field-level merges** (such as individual checklist item states) instead of blind full-room overwrites.

## 3. WebSocket Echo Suppression & Error Classification

- When HTTP `POST /api/rooms/{room_code}/sync-ops` broadcasts `ROOM_STATE_SYNC` (no sender WebSocket handle exists to pass to `exclude`), always include `client_id` and `applied_op_ids` in the payload.
- Receiving clients MUST compare `client_id` / `applied_op_ids` to ignore self-originated echoes and MUST NEVER trigger `syncEngine.enqueue()` from inside a WebSocket message handler (prevents infinite echo loops).
- Add an `AbortController` timeout in `frontend/src/api.js` and classify errors cleanly:
  - **Transient network / offline / timeout errors:** keep operation in `pendingOps` for backoff retry.
  - **HTTP 4xx / 5xx validation errors:** mark operation failed with an inspectable status instead of retrying forever.

## 4. Dexie v4 Store & Safari / iOS Resilience

- Use Dexie v4 (`pothik_offline_v2`) in `frontend/src/utils/offlineStore.js` with four stores:
  - `tripState` (`key`, `roomCode`, `payload`, `updatedAt`)
  - `pendingOps` (`opId`, `roomCode`, `opType`, `payload`, `clientTs`, `status`, `retryCount`)
  - `cachedRooms` (`roomCode`, `members`, `expenses`, `checklist`, `lastSyncedAt`)
  - `corridorPacks` (`corridorId`, `bbox`, `tileCount`, `bytes`, `cachedAt`)
- Never rely solely on the Service Worker Background Sync API (unsupported on iOS Safari). Trigger `flushPendingOps(roomCode)` on:
  - `window` `online` events
  - `document` `visibilitychange` (returning to foreground)
  - An explicit manual **"Sync Now"** button (`>= 44px` tap target)
- Wrap all Dexie read/write calls in `try/catch` graceful degradation for restricted private-browsing contexts.
- Render sync status calmly using `IBM Plex Mono` (`tabular-nums`), e.g., `"Offline - 3 changes queued locally"`, with zero emojis or developer jargon.

## 5. Bounded Offline Corridor Map Cache (`sw.js` & `PothikMap3D.jsx`)

- Dedicated named cache: **`pothik-corridor-tiles-v1`**. Keep `sw.js` activation cleanup strictly scoped to `pothik-shell-*` so app shell updates never wipe saved offline corridor maps.
- Inside `sw.js`, keep cross-origin bypass by default and allow-list **ONLY** exact OSM and OpenTopoMap XYZ tile origins into `pothik-corridor-tiles-v1`. Never intercept or cache OSRM, Photon, Overpass, Open-Meteo, `open.er-api.com`, or live backend `/api/` and `/ws/` traffic in the tile cache.
- Tile prefetch bounds in `frontend/src/utils/offlineMapCache.js`:
  - Zoom levels strictly **`z=10..13`** padded around the active route bounding box.
  - Hard cap **`<= 250` tiles per corridor**.
  - Throttled concurrency **`<= 3` simultaneous fetches** with `postMessage` progress (`tileFetched / tileTotal`).
  - Request `navigator.storage.persist()` best-effort when saving a corridor pack, and report actual quota telemetry + per-corridor delete controls inside `CrewPackTab.jsx` and `frontend/src/pages/AboutHelpPages.jsx`.
- Note opaque cross-origin tile responses inflate `navigator.storage.estimate()`; track tile counts and estimated byte budgets explicitly in `corridorPacks`.
- **3D Offline Fallback (`PothikMap3D.jsx`):** When `!navigator.onLine` or Terrarium/raster tiles fail offline, automatically switch to 2D Cached Mode with a calm editorial notice instead of stalling on a blank WebGL canvas.

## 6. UPI Settlement & Community Template Privacy Guardrails

- **Client-Side-Only UPI Construction:** Build `upi://pay?pa=...&pn=...&am=...&cu=INR&tn=...` links (rounded to 2 INR decimals) strictly in the browser inside `UpiSettleModal.jsx`. Display clear INR confirmation alongside any converted display currency from `PreferencesContext`.
- **SVG QR Rendering:** Render QR codes strictly offline via `frontend/src/utils/qrSvg.js` (`qrcode-svg` MIT wrapper) styled with `#132625` ink on `#FBF9F4` canvas. Zero external QR image API calls.
- **Zero VPA Persistence:** Receiver UPI IDs (`pa=...`) live strictly in ephemeral React component state for the modal session. NEVER transmit, store, log, or sync VPAs or bank details to FastAPI, SQLite, Dexie, `localStorage`, or WebSockets.
- **Template Sanitization (`corridor_templates`):** `POST /api/templates/publish` MUST strip member names, emails, phone numbers, room codes, and any VPA-shaped strings (`*@*`) before saving anonymized community trips. Provide a clear privacy preview before publishing.

## 7. Canonical Brand & Mobile Constraints

- Palette tokens ONLY: `#FBF9F4`, `#F1ECE1`, `#132625`, `#3B5250`, `#1B5E3F`, `#C97A1B`, `#B83227`.
- Typography: `Newsreader`, `Manrope`, `IBM Plex Mono` (`tabular-nums`).
- Mobile ergonomics: `360px-430px` tested, `>= 44px` tap targets, `pb-24 lg:pb-12` dock clearance, `highContrast` and `reduceMotion` compatibility, zero emojis.
