# ADR-001: Local-First Offline Sync Architecture (Dexie v4 + SQLite WAL Idempotent Outbox)

## Status
Accepted (Target V3 Rebuild Baseline — Branch `v3-rebuild`)

## Date
2026-12-25

## Context
Pothik serves travelers crossing Northern West Bengal, Dooars, and Sikkim (Siliguri, Bagdogra, NJP, Darjeeling, Kurseong, Mirik, Kalimpong, Lava/Rishyap, Lataguri/Dooars, Gangtok, Pelling, Namchi, Lachung, Lachen, Nathula, and Sandakphu). Cellular connectivity drops unpredictably along NH-10, Teesta Gorge, Sevoke-Rangpo, Peshok ridge, and North Sikkim valleys.

In V2.6.0, `backend/db.py` introduced SQLite WAL mode, `room_ops`, and `expenses.client_uuid`, while the legacy frontend bolted IndexedDB hooks onto a monolithic `App.jsx`. For the Pothik V3 rebuild (`apps/web` + `apps/mobile` + modular `backend/`), every screen must boot in `0ms` from local storage when disconnected and reconcile edits deterministically on reconnect across browsers (including Safari/iOS) and Capacitor 9 native WebViews.

## Decision
Adopt a **local-first, repository-first sync architecture** backed by **Dexie v4 (`4.4.x`)** on the client and **SQLite WAL** with an idempotent operation ledger on the FastAPI backend:

1. **Client Local Store (`apps/web/src/sync/offlineStore.ts`):** Database `pothik_offline_v3` with 5 typed tables and automatic in-memory fallback when IndexedDB is unavailable.
2. **Bounded Idempotent Replay (`apps/web/src/sync/syncEngine.ts` -> `POST /api/rooms/{room_code}/sync-ops`):** Outbox queue of at most `100` operations per batch, reconciled against `room_ops` and `expenses.client_uuid` in SQLite WAL.
3. **Cross-Platform Triggers:** Explicit event-driven flushing without depending on the browser Background Sync API.
4. **Zero-VPA Boundary:** No UPI Virtual Payment Address (VPA) or `upi://` URI may ever enter `pothik_offline_v3`, `room_ops`, SQLite tables, or WebSocket frames (see `ADR-003-zero-vpa-privacy.md`).

## Architecture & Protocol Details

### 1. Dexie v4 Schema (`pothik_offline_v3`)
All feature modules read from local Dexie repositories first before issuing network requests (`AbortController` timeouts, offline error classification):

| Table | Primary Key / Indexes | Stored Domain Data | Privacy / Retention Notes |
| :--- | :--- | :--- | :--- |
| `tripState` | `key` (active slot) | Active origin, destination, corridor, budget, locked days, itinerary snapshot, constraint report (`F22`), cached proactive report (`F24`). | Pure trip state; zero VPAs. |
| `pendingOps` | `op_id` (`room_code`, `client_ts`, `op_type`, `status`) | Outbox queue supporting `MEMBER_JOIN`, `EXPENSE_ADD`, `EXPENSE_DELETE`, `CHECKLIST_TOGGLE`, `CHECKLIST_ADD`, `STOP_VOTE`, and `SOS_OFFLINE_PING`. | Quarantined `4xx` ops stay isolated; zero VPAs. |
| `cachedRooms` | `room_code` | Last-known crew roster, checklist map, stop votes (`F32`), and expense ledger snapshot per room. | Hydrates `/crew/:roomCode` offline in `0ms`. |
| `corridorPacks` | `pack_id` | Downloaded corridor bounding boxes, Slippy tile counts (`<= 160` tiles, zoom `10..12`, concurrency `4`), and shared-tile references for `pothik-corridor-tiles-v1`. | Protects shared junction tiles (e.g., Siliguri/Sevoke) on deletion. |
| `breadcrumbs` | `id` (auto / `ts`) | Opt-in rolling buffer of the last `50` on-device GPS coordinates (`lat`, `lng`, accuracy, elevation, timestamp). | Strictly local on-device unless the user explicitly triggers SOS (`F31`). |

> Note on V2.6.0-to-V3 Op-Type Lineage: Existing `backend/schemas.py` (`RoomSyncOp`) validates `EXPENSE_ADD`, `EXPENSE_DELETE`, `CHECKLIST_TOGGLE`, `MEMBER_JOIN`, and `SOS_OFFLINE_PING` with `max_length=100`. V3 Phase 5B extends `RoomSyncOp` to add `CHECKLIST_ADD` and `STOP_VOTE` (`F32`) while preserving backward compatibility with all existing V2.6 routes.

### 2. Private-Browsing & Restricted WebView Resilience
If IndexedDB throws during initialization or quota probing (e.g., Safari Private Mode or locked corporate/in-app WebViews), `offlineStore.ts` transparently swaps to a typed **in-memory fallback adapter** implementing the same 5-table repository interface. The app remains usable for the active session without throwing unhandled rejections, and surfaces a calm human notice (without jargon such as `IndexedDB` or `Dexie`) when offline persistence is unavailable.

### 3. SQLite WAL Reconciliation (`backend/db.py` & `POST /api/rooms/{room_code}/sync-ops`)
The backend connection factory enforces:
- `PRAGMA busy_timeout=5000;`
- `PRAGMA journal_mode=WAL;`
- `PRAGMA synchronous=NORMAL;`
- `PRAGMA foreign_keys=ON;`

Existing V2.6 tables preserved intact: `trip_rooms`, `room_members`, `expenses` (with partial unique index `idx_expenses_client_uuid` on `client_uuid WHERE client_uuid IS NOT NULL`), `room_ops` (`op_id PRIMARY KEY`, indexed by `idx_room_ops_room_applied`), `sos_events`, `plan_selections`, `users`, and `user_sessions`.

Every `POST /api/rooms/{room_code}/sync-ops` request:
1. Enforces `ops.length <= 100` (`RoomSyncOpsRequest`) and per-IP sliding-window rate limiting (`60 req / 60s` on `sync_ops`).
2. Checks `room_ops.op_id` before executing each op; previously applied `op_id` entries return `status: "duplicate"` without re-applying mutations.
3. Deduplicates `EXPENSE_ADD` writes via `expenses.client_uuid` so retries after dropped HTTP responses never double-charge a group ledger.
4. Returns `applied_op_ids`, `duplicate_op_ids`, `rejected_ops`, and the authoritative `room_state`.

### 4. Local Optimization & Sync Triggers
- **Local Add/Delete Cancellation:** Before transmitting a batch, if `pendingOps` contains both an unsynced `EXPENSE_ADD` and an unsynced `EXPENSE_DELETE` referencing the same `client_uuid`, both ops cancel out and are removed locally without touching the server.
- **Cross-Browser & Mobile Flush Triggers:** `syncEngine.ts` flushes strictly on:
  1. Browser `online` event.
  2. Document `visibilitychange` (returning to foreground).
  3. Capacitor `@capacitor/network` `networkStatusChange` listener (native Android/iOS).
  4. Manual **Sync Now** tap from the calm `OfflineSyncStrip` (hidden when online and synced).
- **Explicit Exclusion:** Do **not** rely on the browser Background Sync API (`SyncManager`), which lacks support on Safari/iOS.

### 5. WebSocket Echo Suppression
When `POST /api/rooms/{room_code}/sync-ops` applies one or more operations (`len(applied_op_ids) > 0`), the backend broadcasts `ROOM_STATE_SYNC` over `/ws/rooms/{room_code}` carrying the originating `client_id`. Clients compare `frame.client_id` against their own tab/device `client_id` and ignore self-originated frames to prevent echo loops and flicker.

## Failure Modes & Conflict Resolution

| Failure / Conflict Scenario | Deterministic Behavior |
| :--- | :--- |
| Duplicate retry after flaky NH-10 TCP drop | `room_ops.op_id` and `expenses.client_uuid` return `duplicate`; zero double inserts. |
| Two offline phones toggle different checklist items | Field-level merge by item ID/key inside `checklist_json`; neither phone overwrites the other's unrelated toggles. |
| Two offline phones vote on stops (`F32` `STOP_VOTE`) | Field-level merge keyed by `(stop_id, voter)` with `{ stop_id, label, voter, vote: "in" \| "skip" }`; tally bars recompute deterministically. |
| Unsynced expense added then deleted offline | Paired `EXPENSE_ADD` + `EXPENSE_DELETE` sharing `client_uuid` cancel locally; zero server round-trip. |
| Server rejects one malformed op (`4xx` validation error) | That op is quarantined (`status: "rejected"`) and surfaced gently for review; valid sibling ops in the same batch still apply cleanly. |
| Network timeout, DNS failure, or `5xx` outage | Entire unconfirmed batch stays queued in `pendingOps` and retries with exponential backoff (never discards user edits). |
| Safari Private Mode blocks IndexedDB | Automatic in-memory fallback adapter keeps active session functional without white-screening. |
| WebSocket reconnect storm or echoed broadcast | Originating `client_id` match suppresses self-echo; out-of-sync reads reconcile via `room_state` snapshot. |

## Alternatives Considered & Rejected
1. **Cloud-Only REST Architecture:** Rejected because Teesta Gorge, Sevoke-Rangpo, Lava, and North Sikkim experience sustained dead zones; every tap would stall or fail without local reads and an outbox queue.
2. **`localStorage`-Only Caching:** Rejected due to the ~`5 MB` storage ceiling, synchronous main-thread JSON serialization blocking 60fps mobile interactions, lack of indexed queries, and fragile concurrency across tabs.
3. **Heavy CRDT Suites (Yjs / Automerge):** Rejected because Pothik syncs structured trip records, INR ledgers, checklists, and discrete stop votes rather than collaborative rich-text documents. Full CRDT engines inflate bundle size (violating the `< 120 KB` gzipped initial JS budget) and add memory overhead on mid-range Android devices without outperforming `room_ops` + field-level merging.
4. **Browser Background Sync API:** Rejected because Safari/iOS WebKit does not support `SyncManager`.

## Verification Criteria
- `apps/web/src/sync/offlineStore.ts` defines `pothik_offline_v3` with all 5 typed tables (`tripState`, `pendingOps`, `cachedRooms`, `corridorPacks`, `breadcrumbs`) and an in-memory fallback adapter.
- Vitest verifies 5-op replay idempotency, local `EXPENSE_ADD` + `EXPENSE_DELETE` `client_uuid` cancellation, `4xx` op quarantine without blocking valid sibling ops, exponential backoff on network errors, and `client_id` WebSocket echo suppression.
- Backend `pytest` verifies SQLite `journal_mode=wal`, `room_ops` deduplication, `expenses.client_uuid` uniqueness, `<= 100` op batch limit, and field-level merges for checklists and `STOP_VOTE` (`F32`).
- `scripts/audit_invariants.py` exits `0`, confirming zero emojis and zero VPA columns or persistence sinks.
